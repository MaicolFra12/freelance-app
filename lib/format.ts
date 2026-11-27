const eur = new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR" });
const fecha = new Intl.DateTimeFormat("es-ES", { day: "2-digit", month: "short", year: "numeric" });

export const euros = (n: number) => eur.format(n || 0);
export const fechaCorta = (d?: Date | string | null) => (d ? fecha.format(new Date(d)) : "—");
export const redondear = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
export const isoDia = (d?: Date | string | null) => (d ? new Date(d).toISOString().slice(0, 10) : "");

export function diasHasta(d: Date | string) {
  const ms = new Date(d).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0);
  return Math.round(ms / 86400000);
}
