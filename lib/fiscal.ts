import { redondear } from "./format";

export type Linea = { concepto: string; cantidad: number; precio: number };

// Cálculo de una factura española: base, IVA repercutido, retención de IRPF y total.
export function calcularTotales(lineas: Linea[], iva: number, irpf: number) {
  const base = redondear(lineas.reduce((s, l) => s + Number(l.cantidad) * Number(l.precio), 0));
  const cuotaIva = redondear((base * iva) / 100);
  const cuotaIrpf = redondear((base * irpf) / 100);
  const total = redondear(base + cuotaIva - cuotaIrpf);
  return { base, cuotaIva, cuotaIrpf, total };
}

export { trimestreDe, rangoTrimestre } from "./impuestos";

export const CATEGORIAS_GASTO = [
  "Software y suscripciones",
  "Equipos informáticos",
  "Material de oficina",
  "Formación",
  "Transporte y viajes",
  "Vehículo (combustible y mantenimiento)",
  "Comidas con clientes",
  "Telefonía e internet",
  "Suministros",
  "Asesoría y gestoría",
  "Publicidad",
  "Cuota de autónomos",
  "Otros",
];

// Porcentaje de IVA deducible que se propone por defecto según el justificante y la categoría.
// La persona puede cambiarlo; es una ayuda, no una regla automática.
export function pctIvaSugerido(justificante: string, categoria: string) {
  if (justificante === "TICKET") return 0; // sin tus datos fiscales no se deduce el IVA (art. 97 LIVA)
  if (categoria === "Comidas con clientes") return 0; // atenciones a clientes (art. 96 LIVA)
  if (categoria === "Vehículo (combustible y mantenimiento)") return 50; // turismos: se presume afecto al 50 %
  return 100;
}

export function explicacionIva(justificante: string, categoria: string, pct: number) {
  if (justificante === "TICKET" && pct > 0)
    return "Es un ticket sin tus datos fiscales: normalmente su IVA no se puede deducir (art. 97 LIVA).";
  if (justificante === "TICKET")
    return "Ticket sin tus datos fiscales: su IVA no se deduce, pero el importe total sí puede contar como gasto en el IRPF si está relacionado con tu actividad. Pide factura completa con tu NIF para poder deducirlo.";
  if (categoria === "Comidas con clientes" && pct > 0)
    return "El IVA de las comidas y atenciones a clientes no suele ser deducible (art. 96 LIVA).";
  if (categoria === "Comidas con clientes")
    return "El IVA de las atenciones a clientes no se deduce (art. 96 LIVA).";
  if (categoria === "Vehículo (combustible y mantenimiento)" && pct === 50)
    return "Un turismo se presume afecto a la actividad al 50 %, así que se deduce la mitad del IVA, salvo que puedas probar otro porcentaje.";
  return "";
}
