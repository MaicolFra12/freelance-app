// Mide cuánto coincide lo que propuso la IA con lo que el usuario guardó.
// Es la métrica principal de la sección de pruebas del TFM.
// Los dos últimos solo existen desde gasto-v2: se comparan cuando la IA los devolvió.
const CAMPOS_GASTO = ["proveedor", "nifProveedor", "fecha", "categoria", "base", "ivaPct", "cuotaIva", "total", "deducible", "justificante", "pctIvaDeducible"];

const normal = (v: any) => (typeof v === "string" ? v.trim().toLowerCase().replace(/\s+/g, " ") : v);
const iguales = (a: any, b: any) => {
  if (typeof a === "number" || typeof b === "number") return Math.abs(Number(a || 0) - Number(b || 0)) < 0.02;
  return normal(a ?? "") === normal(b ?? "");
};

export function evaluar(tipo: string, salidaTxt: string, finalTxt: string) {
  if (!salidaTxt || !finalTxt) return null;
  const s = JSON.parse(salidaTxt);
  const f = JSON.parse(finalTxt);
  if (tipo === "GASTO") {
    const campos = CAMPOS_GASTO.filter((c) => c in s || !["justificante", "pctIvaDeducible"].includes(c));
    const fallos = campos.filter((c) => !iguales(s[c], f[c]));
    return { aciertos: campos.length - fallos.length, total: campos.length, fallos };
  }
  // Presupuesto: compara partidas que se mantuvieron sin cambios y la desviación del importe.
  const baseS = (s.lineas ?? []).reduce((t: number, l: any) => t + l.cantidad * l.precio, 0);
  const baseF = (f.lineas ?? []).reduce((t: number, l: any) => t + l.cantidad * l.precio, 0);
  const intactas = (f.lineas ?? []).filter((lf: any) =>
    (s.lineas ?? []).some((ls: any) => iguales(ls.concepto, lf.concepto) && iguales(ls.cantidad, lf.cantidad) && iguales(ls.precio, lf.precio))
  ).length;
  return {
    aciertos: intactas,
    total: Math.max((s.lineas ?? []).length, (f.lineas ?? []).length),
    fallos: [] as string[],
    desviacion: baseS ? Math.round(((baseF - baseS) / baseS) * 100) : 0,
  };
}
