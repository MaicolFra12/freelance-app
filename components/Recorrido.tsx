// El recorrido de un trabajo: del presupuesto al cobro.
const PASOS = ["Borrador", "Enviado", "Aceptado", "Facturado", "Cobrado"];

export function pasoActual(estadoPresupuesto: string, facturaPagada: boolean) {
  if (facturaPagada) return 4;
  return { BORRADOR: 0, ENVIADO: 1, ACEPTADO: 2, FACTURADO: 3, RECHAZADO: 1 }[estadoPresupuesto] ?? 0;
}

export default function Recorrido({ paso, rechazado }: { paso: number; rechazado?: boolean }) {
  return (
    <ol className="flex items-center gap-0" aria-label="Recorrido del presupuesto">
      {PASOS.map((p, i) => {
        const hecho = i < paso || (i === paso && i === 4);
        const actual = i === paso && !rechazado;
        return (
          <li key={p} className="flex items-center flex-1 last:flex-none">
            <div className="flex flex-col items-center gap-1.5">
              <span
                className={`h-7 w-7 rounded-full grid place-items-center text-xs font-bold border-2 ${
                  rechazado && i === paso ? "bg-vencido border-vencido text-white"
                  : hecho ? "bg-cobrado border-cobrado text-white"
                  : actual ? "bg-white border-azul text-azul"
                  : "bg-white border-linea text-tenue"
                }`}
                aria-current={actual ? "step" : undefined}
              >
                {hecho ? "✓" : i + 1}
              </span>
              <span className={`text-xs ${actual || hecho ? "text-tinta font-semibold" : "text-tenue"}`}>{rechazado && i === paso ? "Rechazado" : p}</span>
            </div>
            {i < PASOS.length - 1 && <span className={`flex-1 h-0.5 mx-2 mb-5 ${i < paso ? "bg-cobrado" : "bg-linea"}`} />}
          </li>
        );
      })}
    </ol>
  );
}
