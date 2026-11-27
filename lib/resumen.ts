import { db, getAjustes } from "./db";
import { calcularTrimestres, gastoIrpfDe, trimestreDe } from "./impuestos";
import { redondear } from "./format";

// Junta los datos de la base de datos y llama al cálculo de lib/impuestos.ts.
export async function perfilFiscal(usuarioId: number) {
  const a = await getAjustes(usuarioId);
  return { retencion70: a.retencion70, rendimientoAnterior: a.rendimientoAnterior };
}

export async function resumenFiscal(usuarioId: number, anio = new Date().getFullYear(), hastaT?: number) {
  const rango = { gte: new Date(anio, 0, 1), lt: new Date(anio + 1, 0, 1) };
  const [facturas, gastos, perfil] = await Promise.all([
    db.factura.findMany({ where: { usuarioId, fecha: rango } }),
    db.gasto.findMany({ where: { usuarioId, fecha: rango } }),
    perfilFiscal(usuarioId),
  ]);
  const tActual = hastaT ?? (anio === new Date().getFullYear() ? trimestreDe(new Date()) : 4);
  const trimestres = calcularTrimestres(anio, tActual, facturas, gastos, perfil);
  return { anio, tActual, perfil, trimestres, actual: trimestres[trimestres.length - 1] };
}

export async function serieMensual(usuarioId: number) {
  const hoy = new Date();
  const desde = new Date(hoy.getFullYear(), hoy.getMonth() - 11, 1);
  const [facturas, gastos] = await Promise.all([
    db.factura.findMany({ where: { usuarioId, fecha: { gte: desde } } }),
    db.gasto.findMany({ where: { usuarioId, fecha: { gte: desde } } }),
  ]);
  const meses = [];
  for (let i = 0; i < 12; i++) {
    const d = new Date(desde.getFullYear(), desde.getMonth() + i, 1);
    const sig = new Date(d.getFullYear(), d.getMonth() + 1, 1);
    meses.push({
      mes: d.toLocaleDateString("es-ES", { month: "short" }).replace(".", ""),
      ingresos: redondear(facturas.filter((f) => f.fecha >= d && f.fecha < sig).reduce((s, f) => s + f.base, 0)),
      gastos: redondear(gastos.filter((g) => g.fecha >= d && g.fecha < sig).reduce((s, g) => s + gastoIrpfDe(g), 0)),
    });
  }
  return meses;
}
