// Revisión de una factura ANTES de emitirla. Una factura emitida no se puede
// editar, así que los errores se detectan aquí:
//   "bloquea" → impide emitirla (falta algo obligatorio)
//   "avisa"   → deja emitirla, pero conviene revisarlo
import { tipoNif } from "./nif";

export type Aviso = { nivel: "bloquea" | "avisa"; texto: string; enlace?: string; enlaceTexto?: string };

type Parte = { nombre: string; nif: string; direccion: string };

export function revisarFactura(d: {
  emisor: Parte;
  cliente: Parte & { id: number };
  iva: number;
  irpf: number;
  motivoExencion: string;
}): Aviso[] {
  const avisos: Aviso[] = [];
  const faltaEmisor = [!d.emisor.nombre && "tu nombre", !d.emisor.nif && "tu NIF", !d.emisor.direccion && "tu dirección fiscal"].filter(Boolean);
  const faltaCliente = [!d.cliente.nombre && "el nombre", !d.cliente.nif && "el NIF", !d.cliente.direccion && "la dirección fiscal"].filter(Boolean);

  if (faltaEmisor.length)
    avisos.push({ nivel: "bloquea", texto: `Faltan ${faltaEmisor.join(", ")}. Una factura completa debe incluirlos.`, enlace: "/ajustes", enlaceTexto: "Completar en Ajustes" });
  if (faltaCliente.length)
    avisos.push({ nivel: "bloquea", texto: `Faltan los datos del cliente: ${faltaCliente.join(", ")}.`, enlace: `/clientes/${d.cliente.id}`, enlaceTexto: "Completar el cliente" });
  if (d.iva === 0 && !d.motivoExencion.trim())
    avisos.push({ nivel: "bloquea", texto: "Has puesto IVA 0 %. La factura debe indicar el motivo de la exención (por ejemplo, el artículo de la Ley del IVA que la justifica)." });

  const tEmisor = tipoNif(d.emisor.nif);
  const tCliente = tipoNif(d.cliente.nif);
  if (d.emisor.nif && tEmisor === "desconocido")
    avisos.push({ nivel: "avisa", texto: "Tu NIF no tiene un formato español válido. Revísalo en Ajustes.", enlace: "/ajustes", enlaceTexto: "Revisar" });
  if (d.cliente.nif && tCliente === "desconocido")
    avisos.push({ nivel: "avisa", texto: "El NIF del cliente no tiene un formato español válido. Si es de otro país, la factura suele ir sin IVA español: consulta tu caso.", enlace: `/clientes/${d.cliente.id}`, enlaceTexto: "Revisar" });
  if (d.irpf > 0 && tCliente === "fisica")
    avisos.push({ nivel: "avisa", texto: "El cliente es una persona física. Si es un particular (no autónomo), no se aplica retención de IRPF." });
  if (d.irpf === 0 && tCliente === "juridica")
    avisos.push({ nivel: "avisa", texto: "Facturas a una empresa sin retención. Si tu actividad es profesional, normalmente se aplica el 15 % (o el 7 % los primeros años)." });
  if (![0, 4, 10, 21].includes(d.iva))
    avisos.push({ nivel: "avisa", texto: `El tipo de IVA ${d.iva} % no es habitual en España (21, 10, 4 o 0 %).` });
  return avisos;
}

export const hayBloqueos = (a: Aviso[]) => a.some((x) => x.nivel === "bloquea");
