import { tipoNif } from "@/lib/nif";

// Pequeño aviso bajo un campo NIF ya guardado.
export default function AvisoNif({ nif }: { nif: string }) {
  const t = tipoNif(nif);
  if (t === "vacio") return <p className="mt-1 text-xs text-vencido">Falta el NIF: es obligatorio para emitir facturas.</p>;
  if (t === "desconocido") return <p className="mt-1 text-xs text-pendiente">No parece un NIF español válido. Si es de otro país, puede ser correcto.</p>;
  return <p className="mt-1 text-xs text-cobrado">NIF con formato válido ({t === "fisica" ? "persona física" : "empresa o entidad"}).</p>;
}
