import Anthropic from "@anthropic-ai/sdk";
import { db } from "./db";
import { CATEGORIAS_GASTO } from "./fiscal";

// ─────────────────────────────────────────────────────────────
// Cómo funciona (en sencillo):
// le damos a Claude una "plantilla" (herramienta) con los huecos que
// queremos rellenar, y le obligamos a usarla. Así siempre devuelve
// datos con la misma forma, en vez de texto libre que habría que adivinar.
// ─────────────────────────────────────────────────────────────

// ─────────────────────────────────────────────────────────────
// Proveedor de IA intercambiable. Se elige en el archivo .env:
//   AI_PROVIDER="gemini"  → Google Gemini (tiene nivel gratuito)
//   AI_PROVIDER="claude"  → Claude de Anthropic (de pago por uso)
// El resto de la app no cambia: las dos devuelven los mismos campos.
// ─────────────────────────────────────────────────────────────
const PROVEEDOR = (process.env.AI_PROVIDER || "gemini").toLowerCase();
const MODELO =
  PROVEEDOR === "claude"
    ? process.env.ANTHROPIC_MODEL || "claude-sonnet-5-5"
    : process.env.GEMINI_MODEL || "gemini-flash-lite-latest";

function clienteClaude() {
  if (!process.env.ANTHROPIC_API_KEY) {
    throw new Error("Falta ANTHROPIC_API_KEY en el archivo .env. Añádela y reinicia la app.");
  }
  return new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
}

// Entrada neutra: un texto y, opcionalmente, un archivo (foto o PDF del ticket).
type Entrada = { texto: string; archivo?: { base64: string; mediaType: string } };
type Respuesta = { datos: Record<string, any>; tokensEntrada: number; tokensSalida: number };

async function llamarClaude(system: string, tool: Anthropic.Tool, entrada: Entrada): Promise<Respuesta> {
  const content: any[] = [];
  if (entrada.archivo) {
    content.push(
      entrada.archivo.mediaType === "application/pdf"
        ? { type: "document", source: { type: "base64", media_type: "application/pdf", data: entrada.archivo.base64 } }
        : { type: "image", source: { type: "base64", media_type: entrada.archivo.mediaType, data: entrada.archivo.base64 } }
    );
  }
  content.push({ type: "text", text: entrada.texto });
  const resp = await clienteClaude().messages.create({
    model: MODELO,
    max_tokens: 2000,
    system,
    tools: [tool],
    tool_choice: { type: "tool", name: tool.name },
    messages: [{ role: "user", content }],
  });
  const bloque = resp.content.find((b) => b.type === "tool_use") as Anthropic.ToolUseBlock | undefined;
  if (!bloque) throw new Error("La IA no devolvió datos estructurados.");
  return {
    datos: bloque.input as Record<string, any>,
    tokensEntrada: resp.usage?.input_tokens ?? 0,
    tokensSalida: resp.usage?.output_tokens ?? 0,
  };
}

// Gemini usa el mismo concepto ("function calling") con otro formato:
// convertimos la plantilla al esquema que espera Google (tipos en mayúsculas).
function esquemaGemini(s: any): any {
  if (Array.isArray(s)) return s.map(esquemaGemini);
  if (!s || typeof s !== "object") return s;
  const out: any = {};
  for (const [k, v] of Object.entries(s)) {
    if (k === "type" && typeof v === "string") out.type = v.toUpperCase();
    else if (k === "properties") out.properties = Object.fromEntries(Object.entries(v as any).map(([pk, pv]) => [pk, esquemaGemini(pv)]));
    else if (k === "items") out.items = esquemaGemini(v);
    else out[k] = v;
  }
  return out;
}

// Modelos de Gemini en orden de preferencia. Si el primero está saturado (error 503)
// o se alcanza su límite (429), se reintenta y después se pasa al siguiente.
const MODELOS_GEMINI = Array.from(new Set([MODELO, process.env.GEMINI_MODEL_RESPALDO || "gemini-flash-latest"]));
const esperar = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function llamarGemini(system: string, tool: Anthropic.Tool, entrada: Entrada): Promise<Respuesta & { modeloUsado: string }> {
  const clave = process.env.GEMINI_API_KEY;
  if (!clave) throw new Error("Falta GEMINI_API_KEY en el archivo .env. Consíguela gratis en https://aistudio.google.com/apikey y reinicia la app.");
  const parts: any[] = [];
  if (entrada.archivo) parts.push({ inlineData: { mimeType: entrada.archivo.mediaType, data: entrada.archivo.base64 } });
  parts.push({ text: entrada.texto });
  const cuerpo = JSON.stringify({
    systemInstruction: { parts: [{ text: system }] },
    contents: [{ role: "user", parts }],
    tools: [{ functionDeclarations: [{ name: tool.name, description: tool.description, parameters: esquemaGemini(tool.input_schema) }] }],
    toolConfig: { functionCallingConfig: { mode: "ANY", allowedFunctionNames: [tool.name] } },
    generationConfig: { temperature: 0.2 },
  });

  let ultimoError = "";
  for (const modelo of MODELOS_GEMINI) {
    for (let intento = 1; intento <= 3; intento++) {
      console.log(`[IA] Llamando a Gemini (${modelo}), intento ${intento}…`);
      let resp: Response;
      try {
        resp = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${modelo}:generateContent`, {
          method: "POST",
          signal: AbortSignal.timeout(40_000), // si no responde en 40 s, se prueba el siguiente modelo
          headers: { "Content-Type": "application/json", "x-goog-api-key": clave },
          body: cuerpo,
        });
      } catch (e: any) {
        // Sin respuesta o sin conexión: no insistimos con este modelo y pasamos al siguiente.
        ultimoError = e?.name === "TimeoutError" ? `${modelo} no respondió en 40 s` : `sin conexión (${e?.cause?.code || e?.message || e})`;
        console.error(`[IA] ${ultimoError}`);
        break;
      }
      const json: any = await resp.json().catch(() => ({}));
      console.log(`[IA] Gemini (${modelo}) respondió con estado ${resp.status}`);

      if (resp.ok) {
        const llamada = json?.candidates?.[0]?.content?.parts?.find((p: any) => p.functionCall)?.functionCall;
        if (!llamada) throw new Error("La IA no devolvió datos estructurados.");
        return {
          datos: llamada.args ?? {},
          tokensEntrada: json?.usageMetadata?.promptTokenCount ?? 0,
          tokensSalida: json?.usageMetadata?.candidatesTokenCount ?? 0,
          modeloUsado: modelo,
        };
      }

      ultimoError = json?.error?.message || `HTTP ${resp.status}`;
      const saturado = resp.status === 503 || resp.status === 500;
      if (resp.status === 429) break; // límite agotado en este modelo: probar el siguiente
      if (!saturado) throw new Error(`Error de Gemini: ${ultimoError}`);
      if (intento < 3) await esperar(2000 * intento); // espera 2 s y luego 4 s antes de reintentar
    }
  }
  throw new Error(`Ningún modelo de Gemini ha podido responder ahora mismo (saturado, sin cupo gratuito o sin conexión). Espera un par de minutos y vuelve a intentarlo. (${ultimoError})`);
}

// Versiones de los prompts. Para iterar en el TFM, añade una versión nueva
// (gasto-v2...) y cambia VERSION_ACTIVA: el registro de IA guarda cuál se usó.
const PROMPTS_GASTO: Record<string, string> = {
  "gasto-v1": `Eres un asistente contable para autónomos en España.
Recibirás la imagen o el PDF de un ticket o factura de gasto.
Extrae los datos con la herramienta registrar_gasto.
Reglas:
- Si un dato no aparece, deja el campo vacío o en 0; no inventes.
- La base imponible es el importe sin IVA. Si solo aparece el total, calcula la base con el tipo de IVA visible.
- Fechas en formato AAAA-MM-DD.
- Elige la categoría más adecuada de la lista.
- "deducible" es false si parece un gasto personal (ropa, ocio, supermercado sin relación con la actividad).
- En "confianza" indica de 0 a 1 lo seguro que estás de la lectura global.`,
  // v2: añade el tipo de justificante y el porcentaje de IVA deducible (arts. 96 y 97 de la Ley del IVA).
  "gasto-v2": `Eres un asistente contable para autónomos en España.
Recibirás la imagen o el PDF de un ticket o factura de gasto.
Extrae los datos con la herramienta registrar_gasto.
Reglas:
- Si un dato no aparece, deja el campo vacío o en 0; no inventes.
- La base imponible es el importe sin IVA. Si solo aparece el total, calcula la base con el tipo de IVA visible.
- Fechas en formato AAAA-MM-DD.
- Elige la categoría más adecuada de la lista.
- "deducible" es false si parece un gasto personal (ropa, ocio, supermercado sin relación con la actividad).
- "justificante": FACTURA si en el documento aparecen el nombre y el NIF del comprador (el cliente que paga); TICKET si es un ticket o una factura simplificada sin esos datos.
- "pctIvaDeducible": 100 en general; 0 si el justificante es TICKET, o si son comidas, bebidas o atenciones a clientes; 50 si es combustible, peaje, parking o mantenimiento de un turismo.
- En "confianza" indica de 0 a 1 lo seguro que estás de la lectura global.`,
};

const PROMPTS_PRESUPUESTO: Record<string, string> = {
  "presupuesto-v1": `Eres un asistente que prepara presupuestos para un profesional freelance en España.
Recibirás el mensaje de un cliente (por ejemplo, un email) y el catálogo y tarifa del freelance.
Propón un presupuesto con la herramienta crear_presupuesto.
Reglas:
- Divide el trabajo en partidas claras, entendibles por el cliente.
- Usa los precios del catálogo cuando encajen; si no, estima horas por la tarifa por hora.
- Las cantidades son unidades u horas; los precios, sin IVA.
- En "supuestos" anota lo que has dado por hecho y lo que habría que confirmar con el cliente.
- No inventes datos del cliente que no aparezcan en el mensaje.`,
};

export const VERSION_GASTO = "gasto-v2";
export const VERSION_PRESUPUESTO = "presupuesto-v1";

const herramientaGasto: Anthropic.Tool = {
  name: "registrar_gasto",
  description: "Registra los datos extraídos de un ticket o factura de gasto.",
  input_schema: {
    type: "object",
    properties: {
      proveedor: { type: "string" },
      nifProveedor: { type: "string" },
      fecha: { type: "string", description: "AAAA-MM-DD" },
      concepto: { type: "string", description: "Descripción breve de lo comprado" },
      categoria: { type: "string", enum: CATEGORIAS_GASTO },
      base: { type: "number" },
      ivaPct: { type: "number", description: "Tipo de IVA: 21, 10, 4 o 0" },
      cuotaIva: { type: "number" },
      total: { type: "number" },
      deducible: { type: "boolean" },
      justificante: { type: "string", enum: ["FACTURA", "TICKET"], description: "FACTURA si aparecen el nombre y NIF del comprador; TICKET si no" },
      pctIvaDeducible: { type: "number", description: "100, 50 o 0" },
      confianza: { type: "number" },
    },
    required: ["proveedor", "fecha", "categoria", "base", "ivaPct", "cuotaIva", "total", "deducible", "justificante", "pctIvaDeducible", "confianza"],
  },
};

const herramientaPresupuesto: Anthropic.Tool = {
  name: "crear_presupuesto",
  description: "Crea una propuesta de presupuesto con partidas.",
  input_schema: {
    type: "object",
    properties: {
      titulo: { type: "string" },
      nombreCliente: { type: "string", description: "Nombre del cliente si aparece en el mensaje" },
      emailCliente: { type: "string" },
      lineas: {
        type: "array",
        items: {
          type: "object",
          properties: {
            concepto: { type: "string" },
            cantidad: { type: "number" },
            precio: { type: "number" },
          },
          required: ["concepto", "cantidad", "precio"],
        },
      },
      plazoDias: { type: "number", description: "Días estimados de trabajo" },
      supuestos: { type: "string" },
    },
    required: ["titulo", "lineas", "supuestos"],
  },
};

async function ejecutar(opts: {
  tipo: "GASTO" | "PRESUPUESTO";
  version: string;
  system: string;
  tool: Anthropic.Tool;
  entrada: Entrada;
  resumenEntrada: string;
  usuarioId: number;
}) {
  const inicio = Date.now();
  const modelo = `${PROVEEDOR}/${MODELO}`;
  try {
    const r = PROVEEDOR === "claude"
      ? await llamarClaude(opts.system, opts.tool, opts.entrada)
      : await llamarGemini(opts.system, opts.tool, opts.entrada);
    const run = await db.aiRun.create({
      data: {
        usuarioId: opts.usuarioId,
        tipo: opts.tipo,
        versionPrompt: opts.version,
        modelo: "modeloUsado" in r ? `gemini/${(r as any).modeloUsado}` : modelo,
        entrada: opts.resumenEntrada,
        salida: JSON.stringify(r.datos),
        duracionMs: Date.now() - inicio,
        tokensEntrada: r.tokensEntrada,
        tokensSalida: r.tokensSalida,
      },
    });
    return { runId: run.id, datos: r.datos };
  } catch (e: any) {
    await db.aiRun.create({
      data: {
        usuarioId: opts.usuarioId,
        tipo: opts.tipo,
        versionPrompt: opts.version,
        modelo,
        entrada: opts.resumenEntrada,
        salida: "",
        duracionMs: Date.now() - inicio,
        error: String(e?.message || e),
      },
    });
    throw e;
  }
}

export async function leerGasto(archivoBase64: string, mediaType: string, nombreArchivo: string, usuarioId: number) {
  return ejecutar({
    tipo: "GASTO",
    version: VERSION_GASTO,
    system: PROMPTS_GASTO[VERSION_GASTO],
    tool: herramientaGasto,
    entrada: { texto: "Extrae los datos de este gasto.", archivo: { base64: archivoBase64, mediaType } },
    resumenEntrada: nombreArchivo,
    usuarioId,
  });
}

export async function generarPresupuesto(mensajeCliente: string, catalogo: string, tarifaHora: number, usuarioId: number) {
  const texto = `Tarifa por hora del freelance: ${tarifaHora} € (sin IVA).
Catálogo de servicios y precios habituales:
${catalogo || "(sin catálogo, usa la tarifa por hora)"}

Mensaje del cliente:
"""
${mensajeCliente}
"""`;
  return ejecutar({
    tipo: "PRESUPUESTO",
    version: VERSION_PRESUPUESTO,
    system: PROMPTS_PRESUPUESTO[VERSION_PRESUPUESTO],
    tool: herramientaPresupuesto,
    entrada: { texto },
    resumenEntrada: mensajeCliente.slice(0, 500),
    usuarioId,
  });
}

// Guarda lo que el usuario confirmó finalmente, para comparar con lo que propuso la IA.
export async function guardarFinal(runId: number | null | undefined, final: unknown, usuarioId: number) {
  if (!runId) return;
  await db.aiRun.updateMany({ where: { id: runId, usuarioId }, data: { final: JSON.stringify(final) } }).catch(() => {});
}
