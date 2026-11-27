import { db } from "./db";

// Numeración correlativa por usuario, serie y año: F2026-0001, F2026-0002...
export async function siguienteNumeroFactura(serie: string, usuarioId: number) {
  const anio = new Date().getFullYear();
  const prefijo = `${serie}${anio}-`;
  const ultima = await db.factura.findFirst({
    where: { usuarioId, numero: { startsWith: prefijo } },
    orderBy: { numero: "desc" },
  });
  const n = ultima ? parseInt(ultima.numero.slice(prefijo.length), 10) + 1 : 1;
  return `${prefijo}${String(n).padStart(4, "0")}`;
}

export async function siguienteNumeroPresupuesto(usuarioId: number) {
  const anio = new Date().getFullYear();
  const prefijo = `P${anio}-`;
  const ultimo = await db.presupuesto.findFirst({
    where: { usuarioId, numero: { startsWith: prefijo } },
    orderBy: { numero: "desc" },
  });
  const n = ultimo ? parseInt(ultimo.numero.slice(prefijo.length), 10) + 1 : 1;
  return `${prefijo}${String(n).padStart(3, "0")}`;
}
