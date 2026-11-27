// ─────────────────────────────────────────────────────────────
// Estimación orientativa de los modelos 303 (IVA) y 130 (IRPF) para
// autónomos en estimación directa. Sigue la estructura de casillas de las
// instrucciones oficiales de la AEAT para el modelo 130. NO sustituye la
// revisión de un asesor fiscal.
//
// Este archivo no toca la base de datos: recibe datos y devuelve cifras.
// Así se puede probar con casos de ejemplo (ver impuestos.test.ts).
// ─────────────────────────────────────────────────────────────

export type FacturaFiscal = { fecha: Date; base: number; cuotaIva: number; cuotaIrpf: number };
export type GastoFiscal = {
  fecha: Date;
  base: number;
  cuotaIva: number;
  deducible: boolean; // ¿cuenta como gasto de la actividad en el IRPF?
  pctIvaDeducible: number; // 100 normal, 50 turismos, 0 tickets sin tus datos o atenciones a clientes
};
export type PerfilFiscal = {
  retencion70: boolean; // el año anterior, ≥ 70 % de los ingresos tuvo retención → no obligado al 130
  rendimientoAnterior: number | null; // rendimiento neto del año anterior; null = sin configurar
};

const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
const pct = (p: number) => Math.min(100, Math.max(0, Number.isFinite(p) ? p : 100));

// IVA que de verdad se puede restar en el 303.
export function ivaDeducibleDe(g: GastoFiscal) {
  return g.deducible ? r2((g.cuotaIva * pct(g.pctIvaDeducible)) / 100) : 0;
}

// En el IRPF, la parte del IVA que NO se puede deducir cuenta como más gasto.
export function gastoIrpfDe(g: GastoFiscal) {
  return g.deducible ? r2(g.base + g.cuotaIva - ivaDeducibleDe(g)) : 0;
}

// Casilla 13 del modelo 130 (art. 110.3.c del Reglamento del IRPF).
// Si no hubo actividad el año anterior, el rendimiento cuenta como 0 → 100 €.
export function minoracion130(rendimientoAnterior: number | null) {
  if (rendimientoAnterior === null) return 0; // sin configurar: no se aplica
  if (rendimientoAnterior <= 9000) return 100;
  if (rendimientoAnterior <= 10000) return 75;
  if (rendimientoAnterior <= 11000) return 50;
  if (rendimientoAnterior <= 12000) return 25;
  return 0;
}

export const trimestreDe = (d: Date) => Math.floor(d.getMonth() / 3) + 1;
export const rangoTrimestre = (anio: number, t: number) => ({
  desde: new Date(anio, (t - 1) * 3, 1),
  hasta: new Date(anio, t * 3, 1),
});

// Plazo de presentación: del 1 al 20 de abril, julio y octubre; del 1 al 30 de enero para el 4.º.
// Si el último día es festivo o fin de semana, se traslada al siguiente hábil (no se calcula aquí).
export function plazoTrimestre(anio: number, t: number) {
  if (t === 4) return { inicio: new Date(anio + 1, 0, 1), fin: new Date(anio + 1, 0, 30) };
  return { inicio: new Date(anio, t * 3, 1), fin: new Date(anio, t * 3, 20) };
}

// ¿Qué trimestre se está presentando hoy? null si hoy no hay plazo abierto.
export function trimestreEnPlazo(hoy: Date) {
  const m = hoy.getMonth(), dia = hoy.getDate();
  if (m === 0 && dia <= 30) return { anio: hoy.getFullYear() - 1, t: 4 };
  if ([3, 6, 9].includes(m) && dia <= 20) return { anio: hoy.getFullYear(), t: m / 3 };
  return null;
}

export type ResultadoTrimestre = {
  t: number;
  // Del trimestre
  ingresos: number; // bases facturadas
  gastos: number; // gastos deducibles en IRPF (con el IVA no deducible sumado)
  rendimiento: number;
  retenciones: number; // lo que tus clientes ya ingresaron a Hacienda por ti
  // Modelo 303
  ivaRepercutido: number;
  ivaDeducible: number;
  compensadoDeAntes: number; // saldo negativo de trimestres anteriores que se descuenta ahora
  iva303: number; // a ingresar (nunca negativo)
  ivaACompensar: number; // saldo que queda para el siguiente trimestre (o devolución en el 4.º)
  // Modelo 130 (casillas acumuladas desde el 1 de enero)
  obligado130: boolean;
  c01: number; c02: number; c03: number; c04: number; c05: number; c06: number; c07: number;
  minoracion: number; // casilla 13 aplicada
  pago130: number;
  // Resumen
  reserva: number; // 303 + 130: lo mínimo que hay que tener apartado
  queda: number; // rendimiento − retenciones − 130 (el IVA no es tuyo ni forma parte del rendimiento)
};

export function calcularTrimestres(
  anio: number,
  hastaT: number,
  facturas: FacturaFiscal[],
  gastos: GastoFiscal[],
  perfil: PerfilFiscal
): ResultadoTrimestre[] {
  const suma = <T,>(xs: T[], f: (x: T) => number) => r2(xs.reduce((s, x) => s + f(x), 0));
  const minor = minoracion130(perfil.rendimientoAnterior);
  const resultados: ResultadoTrimestre[] = [];
  let saldoIva = 0; // IVA a compensar arrastrado dentro del año
  let c07Positivos = 0; // suma de casillas 07 positivas de trimestres anteriores (→ casilla 05)

  for (let t = 1; t <= hastaT; t++) {
    const { desde, hasta } = rangoTrimestre(anio, t);
    const inicioAnio = new Date(anio, 0, 1);
    const enT = <T extends { fecha: Date }>(x: T) => x.fecha >= desde && x.fecha < hasta;
    const acum = <T extends { fecha: Date }>(x: T) => x.fecha >= inicioAnio && x.fecha < hasta;

    const fT = facturas.filter(enT), gT = gastos.filter(enT);
    const ingresos = suma(fT, (f) => f.base);
    const gastosT = suma(gT, gastoIrpfDe);
    const retenciones = suma(fT, (f) => f.cuotaIrpf);

    // ── Modelo 303 ──
    const ivaRepercutido = suma(fT, (f) => f.cuotaIva);
    const ivaDeducible = suma(gT, ivaDeducibleDe);
    const neto = r2(ivaRepercutido - ivaDeducible - saldoIva);
    const compensadoDeAntes = r2(Math.min(saldoIva, Math.max(0, ivaRepercutido - ivaDeducible)));
    const iva303 = Math.max(0, neto);
    saldoIva = Math.max(0, r2(-neto));

    // ── Modelo 130 ──
    const fA = facturas.filter(acum), gA = gastos.filter(acum);
    const c01 = suma(fA, (f) => f.base);
    const c02 = suma(gA, gastoIrpfDe);
    const c03 = r2(c01 - c02);
    const c04 = c03 > 0 ? r2(c03 * 0.2) : 0;
    const c05 = r2(c07Positivos);
    const c06 = suma(fA, (f) => f.cuotaIrpf);
    const c07 = r2(c04 - c05 - c06);
    if (c07 > 0) c07Positivos += c07;
    const c12 = Math.max(0, c07);
    const minoracion = perfil.retencion70 ? 0 : Math.min(c12, minor);
    const pago130 = perfil.retencion70 ? 0 : r2(c12 - minoracion);

    const rendimiento = r2(ingresos - gastosT);
    resultados.push({
      t, ingresos, gastos: gastosT, rendimiento, retenciones,
      ivaRepercutido, ivaDeducible, compensadoDeAntes, iva303, ivaACompensar: saldoIva,
      obligado130: !perfil.retencion70, c01, c02, c03, c04, c05, c06, c07, minoracion, pago130,
      reserva: r2(iva303 + pago130),
      queda: r2(rendimiento - retenciones - pago130),
    });
  }
  return resultados;
}
