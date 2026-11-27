const estilos: Record<string, string> = {
  BORRADOR: "bg-niebla text-pizarra",
  ENVIADO: "bg-azul-suave text-azul",
  ACEPTADO: "bg-cobrado-suave text-cobrado",
  RECHAZADO: "bg-vencido-suave text-vencido",
  FACTURADO: "bg-tinta text-white",
  EMITIDA: "bg-pendiente-suave text-pendiente",
  PAGADA: "bg-cobrado-suave text-cobrado",
  VENCIDA: "bg-vencido-suave text-vencido",
  ACTIVO: "bg-azul-suave text-azul",
  PAUSADO: "bg-pendiente-suave text-pendiente",
  TERMINADO: "bg-cobrado-suave text-cobrado",
};
const textos: Record<string, string> = {
  BORRADOR: "Borrador", ENVIADO: "Enviado", ACEPTADO: "Aceptado", RECHAZADO: "Rechazado", FACTURADO: "Facturado",
  EMITIDA: "Pendiente de cobro", PAGADA: "Cobrada", VENCIDA: "Vencida",
  ACTIVO: "Activo", PAUSADO: "En pausa", TERMINADO: "Terminado",
};
export default function Estado({ estado }: { estado: string }) {
  return (
    <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${estilos[estado] ?? "bg-niebla"}`}>
      {textos[estado] ?? estado}
    </span>
  );
}

export function estadoFactura(f: { estado: string; vencimiento: Date }) {
  if (f.estado === "PAGADA") return "PAGADA";
  return new Date(f.vencimiento) < new Date(new Date().toDateString()) ? "VENCIDA" : "EMITIDA";
}
