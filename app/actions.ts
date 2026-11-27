"use server";

// Todas las acciones empiezan con requireUser() y filtran por usuarioId:
// cada persona solo puede leer y modificar sus propios datos.

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { mkdir, writeFile } from "fs/promises";
import path from "path";
import { db, getAjustes } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { calcularTotales, type Linea } from "@/lib/fiscal";
import { siguienteNumeroFactura, siguienteNumeroPresupuesto } from "@/lib/numbering";
import { leerGasto, generarPresupuesto, guardarFinal } from "@/lib/ai";
import { avisar } from "@/lib/reminders";
import { revisarFactura, hayBloqueos } from "@/lib/validacionFactura";
import { euros } from "@/lib/format";

const txt = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const num = (f: FormData, k: string) => Number(String(f.get(k) ?? "0").replace(",", ".")) || 0;
const fechaOpc = (f: FormData, k: string) => (txt(f, k) ? new Date(txt(f, k)) : null);
const noEncontrado = () => new Error("No encontrado.");

// Devuelve el id solo si ese cliente/proyecto/ejecución de IA es del usuario; si no, null.
async function clientePropio(usuarioId: number, id: number | null) {
  if (!id) return null;
  return (await db.cliente.findFirst({ where: { id, usuarioId }, select: { id: true } }))?.id ?? null;
}
async function proyectoPropio(usuarioId: number, id: number | null) {
  if (!id) return null;
  return (await db.proyecto.findFirst({ where: { id, usuarioId }, select: { id: true } }))?.id ?? null;
}
async function aiRunPropio(usuarioId: number, id: number | null) {
  if (!id) return null;
  return (await db.aiRun.findFirst({ where: { id, usuarioId }, select: { id: true } }))?.id ?? null;
}

// ── Ajustes ────────────────────────────────────────────────
export async function guardarAjustes(f: FormData) {
  const yo = await requireUser();
  const a = await getAjustes(yo.id);
  await db.ajustes.update({
    where: { id: a.id },
    data: {
      nombre: txt(f, "nombre"),
      nif: txt(f, "nif").toUpperCase(),
      direccion: txt(f, "direccion"),
      email: txt(f, "email"),
      iban: txt(f, "iban"),
      serieFactura: txt(f, "serieFactura") || "F",
      ivaPorDefecto: num(f, "ivaPorDefecto"),
      irpfPorDefecto: num(f, "irpfPorDefecto"),
      diasVencimiento: num(f, "diasVencimiento") || 30,
      tarifaHora: num(f, "tarifaHora"),
      servicios: txt(f, "servicios"),
      retencion70: f.get("retencion70") === "on",
      rendimientoAnterior: txt(f, "rendimientoAnterior") === "" ? null : num(f, "rendimientoAnterior"),
    },
  });
  revalidatePath("/", "layout");
}

// ── Clientes ───────────────────────────────────────────────
export async function crearCliente(f: FormData) {
  const yo = await requireUser();
  await db.cliente.create({
    data: { usuarioId: yo.id, nombre: txt(f, "nombre"), nif: txt(f, "nif").toUpperCase(), email: txt(f, "email"), direccion: txt(f, "direccion") },
  });
  revalidatePath("/clientes");
}

export async function actualizarCliente(id: number, f: FormData) {
  const yo = await requireUser();
  const r = await db.cliente.updateMany({
    where: { id, usuarioId: yo.id },
    data: { nombre: txt(f, "nombre"), nif: txt(f, "nif").toUpperCase(), email: txt(f, "email"), direccion: txt(f, "direccion") },
  });
  if (!r.count) throw noEncontrado();
  revalidatePath("/", "layout");
  const volver = txt(f, "volver");
  redirect(volver.startsWith("/") && !volver.startsWith("//") ? volver : "/clientes");
}

// ── Proyectos y tareas ─────────────────────────────────────
export async function crearProyecto(f: FormData) {
  const yo = await requireUser();
  const p = await db.proyecto.create({
    data: {
      usuarioId: yo.id,
      nombre: txt(f, "nombre"),
      descripcion: txt(f, "descripcion"),
      fechaLimite: fechaOpc(f, "fechaLimite"),
      clienteId: await clientePropio(yo.id, num(f, "clienteId") || null),
    },
  });
  redirect(`/proyectos/${p.id}`);
}

export async function cambiarEstadoProyecto(id: number, estado: string) {
  const yo = await requireUser();
  if (!["ACTIVO", "PAUSADO", "TERMINADO"].includes(estado)) throw new Error("Estado no válido.");
  const r = await db.proyecto.updateMany({ where: { id, usuarioId: yo.id }, data: { estado } });
  if (!r.count) throw noEncontrado();
  revalidatePath(`/proyectos/${id}`);
  revalidatePath("/proyectos");
}

export async function crearTarea(proyectoId: number, f: FormData) {
  const yo = await requireUser();
  const titulo = txt(f, "titulo");
  if (!titulo) return;
  if (!(await proyectoPropio(yo.id, proyectoId))) throw noEncontrado();
  const orden = await db.tarea.count({ where: { proyectoId } });
  await db.tarea.create({ data: { titulo, proyectoId, orden, fechaLimite: fechaOpc(f, "fechaLimite") } });
  revalidatePath(`/proyectos/${proyectoId}`);
}

// Las tareas no tienen usuarioId propio: pertenecen a quien es dueño de su proyecto.
async function tareaPropia(usuarioId: number, id: number) {
  const t = await db.tarea.findFirst({ where: { id, proyecto: { usuarioId } } });
  if (!t) throw noEncontrado();
  return t;
}

export async function moverTarea(id: number, columna: string) {
  const yo = await requireUser();
  if (!["PENDIENTE", "EN_CURSO", "REVISION", "HECHO"].includes(columna)) throw new Error("Columna no válida.");
  const t = await tareaPropia(yo.id, id);
  await db.tarea.update({ where: { id: t.id }, data: { columna } });
  revalidatePath(`/proyectos/${t.proyectoId}`);
}

export async function borrarTarea(id: number) {
  const yo = await requireUser();
  const t = await tareaPropia(yo.id, id);
  await db.tarea.delete({ where: { id: t.id } });
  revalidatePath(`/proyectos/${t.proyectoId}`);
}

// ── Presupuestos ───────────────────────────────────────────
// Las acciones que usa la interfaz devuelven { error } en vez de lanzar excepciones,
// para que el mensaje llegue al usuario también en modo producción.
export async function proponerPresupuestoIA(mensaje: string) {
  try {
    const yo = await requireUser();
    const a = await getAjustes(yo.id);
    const { runId, datos } = await generarPresupuesto(mensaje, a.servicios, a.tarifaHora, yo.id);
    return { runId, datos };
  } catch (e: any) {
    return { error: String(e?.message || e) };
  }
}

export type BorradorPresupuesto = {
  titulo: string;
  clienteId: number | null;
  clienteNuevo?: { nombre: string; email: string; nif: string };
  proyectoId: number | null;
  iva: number;
  irpf: number;
  validezDias: number;
  notas: string;
  lineas: Linea[];
  aiRunId: number | null;
};

export async function guardarPresupuesto(b: BorradorPresupuesto) {
  try {
    const yo = await requireUser();
    return { id: await guardarPresupuestoInterno(yo.id, b) };
  } catch (e: any) {
    return { error: String(e?.message || e) };
  }
}

async function guardarPresupuestoInterno(usuarioId: number, b: BorradorPresupuesto) {
  let clienteId = await clientePropio(usuarioId, b.clienteId);
  if (!clienteId && b.clienteNuevo?.nombre) {
    const c = await db.cliente.create({ data: { usuarioId, nombre: b.clienteNuevo.nombre, email: b.clienteNuevo.email, nif: b.clienteNuevo.nif.toUpperCase() } });
    clienteId = c.id;
  }
  if (!clienteId) throw new Error("Elige un cliente o escribe el nombre de uno nuevo.");
  const lineas = b.lineas.filter((l) => l.concepto && Number(l.cantidad) > 0);
  if (!lineas.length) throw new Error("Añade al menos una partida con cantidad.");
  const aiRunId = await aiRunPropio(usuarioId, b.aiRunId);

  const p = await db.presupuesto.create({
    data: {
      usuarioId,
      numero: await siguienteNumeroPresupuesto(usuarioId),
      titulo: b.titulo || "Presupuesto",
      clienteId,
      proyectoId: await proyectoPropio(usuarioId, b.proyectoId),
      iva: b.iva,
      irpf: b.irpf,
      notas: b.notas,
      aiRunId,
      validoHasta: new Date(Date.now() + (b.validezDias || 30) * 86400000),
      lineas: { create: lineas.map((l) => ({ concepto: l.concepto, cantidad: Number(l.cantidad), precio: Number(l.precio) })) },
    },
  });
  await guardarFinal(aiRunId, { titulo: b.titulo, lineas }, usuarioId);
  return p.id;
}

export async function cambiarEstadoPresupuesto(id: number, estado: string) {
  const yo = await requireUser();
  if (!["BORRADOR", "ENVIADO", "ACEPTADO", "RECHAZADO"].includes(estado)) throw new Error("Estado no válido.");
  const actual = await db.presupuesto.findFirst({ where: { id, usuarioId: yo.id } });
  if (!actual) throw noEncontrado();
  const extra: any = {};
  if (estado === "ENVIADO") extra.enviadoEn = new Date();
  if (estado === "ACEPTADO") extra.aceptadoEn = new Date();
  const p = await db.presupuesto.update({ where: { id }, data: { estado, ...extra }, include: { cliente: true } });

  // Al aceptar un presupuesto sin proyecto, se crea el proyecto automáticamente.
  if (estado === "ACEPTADO" && !p.proyectoId) {
    const lineas = await db.lineaPresupuesto.findMany({ where: { presupuestoId: id } });
    const proyecto = await db.proyecto.create({
      data: {
        usuarioId: yo.id,
        nombre: p.titulo,
        clienteId: p.clienteId,
        descripcion: `Creado a partir del presupuesto ${p.numero}.`,
        tareas: { create: lineas.map((l, i) => ({ titulo: l.concepto, orden: i })) },
      },
    });
    await db.presupuesto.update({ where: { id }, data: { proyectoId: proyecto.id } });
  }
  if (estado === "ACEPTADO") {
    await avisar({
      usuarioId: yo.id,
      tipo: "PRESUPUESTO",
      titulo: `${p.cliente.nombre} ha aceptado el presupuesto ${p.numero}`,
      detalle: "Se ha creado su proyecto con una tarea por partida.",
      enlace: `/presupuestos/${id}`,
      clave: `aceptado-${id}`,
    });
  }
  revalidatePath(`/presupuestos/${id}`);
  revalidatePath("/presupuestos");
}

export async function facturarPresupuesto(id: number, f?: FormData) {
  const yo = await requireUser();
  const p = await db.presupuesto.findFirst({ where: { id, usuarioId: yo.id }, include: { lineas: true, factura: true } });
  if (!p) throw noEncontrado();
  if (p.factura) redirect(`/facturas/${p.factura.id}`);
  if (p.estado !== "ACEPTADO") redirect(`/presupuestos/${id}?error=${encodeURIComponent("Solo se puede facturar un presupuesto aceptado.")}`);
  const r = await emitirFactura(yo.id, {
    clienteId: p.clienteId,
    proyectoId: p.proyectoId,
    presupuestoId: p.id,
    concepto: p.titulo,
    iva: p.iva,
    irpf: p.irpf,
    motivoExencion: f ? txt(f, "motivoExencion") : "",
    lineas: p.lineas,
  });
  if ("error" in r) redirect(`/presupuestos/${id}?error=${encodeURIComponent(r.error)}`);
  await db.presupuesto.update({ where: { id }, data: { estado: "FACTURADO" } });
  redirect(`/facturas/${r.id}`);
}

// ── Facturas ───────────────────────────────────────────────
// Comprueba la factura (lib/validacionFactura.ts) y solo la emite si no falta nada obligatorio.
async function emitirFactura(usuarioId: number, d: {
  clienteId: number;
  proyectoId: number | null;
  presupuestoId?: number | null;
  concepto: string;
  iva: number;
  irpf: number;
  motivoExencion: string;
  lineas: Linea[];
}): Promise<{ id: number } | { error: string }> {
  const a = await getAjustes(usuarioId);
  const cliente = await db.cliente.findFirst({ where: { id: d.clienteId, usuarioId } });
  if (!cliente) return { error: "Elige un cliente." };
  const avisos = revisarFactura({
    emisor: { nombre: a.nombre, nif: a.nif, direccion: a.direccion },
    cliente: { id: cliente.id, nombre: cliente.nombre, nif: cliente.nif, direccion: cliente.direccion },
    iva: d.iva,
    irpf: d.irpf,
    motivoExencion: d.motivoExencion,
  });
  if (hayBloqueos(avisos)) {
    return { error: "No se ha emitido la factura. " + avisos.filter((x) => x.nivel === "bloquea").map((x) => x.texto).join(" ") };
  }
  const t = calcularTotales(d.lineas, d.iva, d.irpf);
  const f = await db.factura.create({
    data: {
      usuarioId,
      numero: await siguienteNumeroFactura(a.serieFactura, usuarioId),
      vencimiento: new Date(Date.now() + a.diasVencimiento * 86400000),
      concepto: d.concepto,
      iva: d.iva,
      irpf: d.irpf,
      motivoExencion: d.iva === 0 ? d.motivoExencion.trim() : "",
      ...t,
      emisorSnapshot: JSON.stringify({ nombre: a.nombre, nif: a.nif, direccion: a.direccion, email: a.email, iban: a.iban }),
      clienteSnapshot: JSON.stringify({ nombre: cliente.nombre, nif: cliente.nif, direccion: cliente.direccion, email: cliente.email }),
      clienteId: cliente.id,
      proyectoId: await proyectoPropio(usuarioId, d.proyectoId),
      presupuestoId: d.presupuestoId ?? null,
      lineas: { create: d.lineas.map((l) => ({ concepto: l.concepto, cantidad: Number(l.cantidad), precio: Number(l.precio) })) },
    },
  });
  return { id: f.id };
}

export async function crearFacturaDirecta(f: FormData) {
  const yo = await requireUser();
  const a = await getAjustes(yo.id);
  const conceptos = f.getAll("concepto").map(String);
  const cantidades = f.getAll("cantidad").map((v) => Number(String(v).replace(",", ".")));
  const precios = f.getAll("precio").map((v) => Number(String(v).replace(",", ".")));
  const lineas = conceptos
    .map((c, i) => ({ concepto: c.trim(), cantidad: cantidades[i] || 0, precio: precios[i] || 0 }))
    .filter((l) => l.concepto && l.cantidad > 0);
  if (!lineas.length) redirect(`/facturas/nueva?error=${encodeURIComponent("Añade al menos una línea con concepto y cantidad.")}`);
  const r = await emitirFactura(yo.id, {
    clienteId: num(f, "clienteId"),
    proyectoId: num(f, "proyectoId") || null,
    concepto: txt(f, "concepto") || lineas[0].concepto,
    iva: f.get("iva") !== null ? num(f, "iva") : a.ivaPorDefecto,
    irpf: f.get("irpf") !== null ? num(f, "irpf") : a.irpfPorDefecto,
    motivoExencion: txt(f, "motivoExencion"),
    lineas,
  });
  if ("error" in r) redirect(`/facturas/nueva?error=${encodeURIComponent(r.error)}`);
  redirect(`/facturas/${r.id}`);
}

export async function marcarFacturaPagada(id: number, origen = "manual") {
  const yo = await requireUser();
  const r = await db.factura.updateMany({ where: { id, usuarioId: yo.id, estado: "EMITIDA" }, data: { estado: "PAGADA", pagadaEn: new Date() } });
  if (!r.count) throw noEncontrado();
  const f = await db.factura.findUniqueOrThrow({ where: { id }, include: { cliente: true } });
  await avisar({
    usuarioId: yo.id,
    tipo: "PAGO",
    titulo: `${f.cliente.nombre} ha pagado la factura ${f.numero}`,
    detalle: `Cobro de ${euros(f.total)} registrado (${origen}).`,
    enlace: `/facturas/${id}`,
    clave: `pago-${id}`,
  });
  revalidatePath("/", "layout");
}

// ── Gastos ─────────────────────────────────────────────────
export async function analizarTicket(f: FormData) {
  try {
    const yo = await requireUser();
    return await analizarTicketInterno(yo.id, f);
  } catch (e: any) {
    return { error: String(e?.message || e) };
  }
}

const MAX_TICKET_MB = 10;

async function analizarTicketInterno(usuarioId: number, f: FormData) {
  const archivo = f.get("archivo") as File | null;
  if (!archivo || !archivo.size) throw new Error("Sube una foto o un PDF del ticket.");
  if (archivo.size > MAX_TICKET_MB * 1024 * 1024) throw new Error(`El archivo supera los ${MAX_TICKET_MB} MB.`);
  const tipos = ["image/jpeg", "image/png", "image/webp", "image/gif", "application/pdf"];
  if (!tipos.includes(archivo.type)) throw new Error("Formato no admitido. Usa JPG, PNG, WEBP o PDF.");

  const buffer = Buffer.from(await archivo.arrayBuffer());
  // En local se guarda una copia del ticket en /uploads. En Vercel el disco no es
  // permanente (se borra en cada reinicio), así que allí solo se guardan los datos leídos.
  let nombre = "";
  if (!process.env.VERCEL) {
    const carpeta = path.join(process.cwd(), "uploads");
    await mkdir(carpeta, { recursive: true });
    nombre = `${usuarioId}-${Date.now()}-${archivo.name.replace(/[^\w.-]/g, "_")}`;
    await writeFile(path.join(carpeta, nombre), buffer);
  }

  const { runId, datos } = await leerGasto(buffer.toString("base64"), archivo.type, archivo.name, usuarioId);
  return { runId, datos, archivo: nombre };
}

export async function guardarGasto(f: FormData) {
  const yo = await requireUser();
  const base = num(f, "base");
  const ivaPct = num(f, "ivaPct");
  const cuotaIva = f.get("cuotaIva") ? num(f, "cuotaIva") : Math.round(base * ivaPct) / 100;
  const archivo = txt(f, "archivo");
  const datos = {
    usuarioId: yo.id,
    fecha: new Date(txt(f, "fecha") || Date.now()),
    proveedor: txt(f, "proveedor"),
    nifProveedor: txt(f, "nifProveedor"),
    concepto: txt(f, "concepto"),
    categoria: txt(f, "categoria") || "Otros",
    base,
    ivaPct,
    cuotaIva,
    total: num(f, "total") || base + cuotaIva,
    deducible: f.get("deducible") === "on",
    justificante: txt(f, "justificante") === "TICKET" ? "TICKET" : "FACTURA",
    pctIvaDeducible: Math.min(100, Math.max(0, num(f, "pctIvaDeducible"))),
    // Solo se admite un archivo subido por este mismo usuario (su nombre empieza por su id).
    archivo: archivo.startsWith(`${yo.id}-`) && !archivo.includes("/") ? archivo : "",
    proyectoId: await proyectoPropio(yo.id, num(f, "proyectoId") || null),
    aiRunId: await aiRunPropio(yo.id, num(f, "aiRunId") || null),
  };
  await db.gasto.create({ data: datos });
  await guardarFinal(datos.aiRunId, {
    proveedor: datos.proveedor,
    nifProveedor: datos.nifProveedor,
    fecha: txt(f, "fecha"),
    concepto: datos.concepto,
    categoria: datos.categoria,
    base: datos.base,
    ivaPct: datos.ivaPct,
    cuotaIva: datos.cuotaIva,
    total: datos.total,
    deducible: datos.deducible,
    justificante: datos.justificante,
    pctIvaDeducible: datos.pctIvaDeducible,
  }, yo.id);
  revalidatePath("/gastos");
  revalidatePath("/");
}

export async function borrarGasto(id: number) {
  const yo = await requireUser();
  await db.gasto.deleteMany({ where: { id, usuarioId: yo.id } });
  revalidatePath("/gastos");
}

// ── Notificaciones ─────────────────────────────────────────
export async function marcarTodasLeidas() {
  const yo = await requireUser();
  await db.notificacion.updateMany({ where: { usuarioId: yo.id, leida: false }, data: { leida: true } });
  revalidatePath("/", "layout");
}
