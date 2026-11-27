import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { borrarGasto } from "@/app/actions";
import { euros, fechaCorta } from "@/lib/format";
import LectorTicket from "@/components/LectorTicket";
import { gastoIrpfDe, ivaDeducibleDe } from "@/lib/impuestos";
import { Trash2, Paperclip } from "lucide-react";

export default async function Gastos() {
  const yo = await requireUser();
  const [gastos, proyectos] = await Promise.all([
    db.gasto.findMany({ where: { usuarioId: yo.id }, include: { proyecto: true }, orderBy: { fecha: "desc" } }),
    db.proyecto.findMany({ where: { usuarioId: yo.id, estado: "ACTIVO" }, orderBy: { nombre: "asc" } }),
  ]);
  const deducibles = gastos.filter((g) => g.deducible);
  const porCategoria = Object.entries(
    deducibles.reduce<Record<string, number>>((acc, g) => ({ ...acc, [g.categoria]: (acc[g.categoria] ?? 0) + gastoIrpfDe(g) }), {})
  ).sort((a, b) => b[1] - a[1]);
  const max = porCategoria[0]?.[1] ?? 1;

  return (
    <div className="space-y-6">
      <h1 className="h1">Gastos</h1>
      <div className="grid grid-cols-[1fr_400px] gap-6 items-start">
        <div className="space-y-6">
          <section className="panel p-5">
            <div className="flex justify-between items-baseline mb-4">
              <h2 className="h2">Por categoría</h2>
              <p className="text-sm">IVA soportado deducible: <span className="font-semibold tabular-nums">{euros(deducibles.reduce((s, g) => s + ivaDeducibleDe(g), 0))}</span></p>
            </div>
            {porCategoria.length === 0 ? <p className="text-sm text-tenue">Sube tu primer ticket y aparecerá aquí.</p> : (
              <ul className="space-y-2">
                {porCategoria.map(([c, v]) => (
                  <li key={c} className="grid grid-cols-[180px_1fr_100px] items-center gap-3 text-sm">
                    <span className="truncate">{c}</span>
                    <span className="h-2 bg-niebla rounded-full overflow-hidden"><span className="block h-full bg-pendiente" style={{ width: `${(v / max) * 100}%` }} /></span>
                    <span className="text-right tabular-nums">{euros(v)}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section className="panel overflow-hidden">
            {gastos.length === 0 ? <p className="p-6 text-sm text-tenue">Sin gastos registrados todavía.</p> : (
              <table className="tabla">
                <thead><tr><th>Fecha</th><th>Proveedor</th><th>Categoría</th><th className="num">Base</th><th className="num">IVA</th><th className="num">Total</th><th /></tr></thead>
                <tbody>
                  {gastos.map((g) => (
                    <tr key={g.id} className={g.deducible ? "" : "text-tenue"}>
                      <td>{fechaCorta(g.fecha)}</td>
                      <td>
                        <span className="font-medium flex items-center gap-1.5">{g.proveedor}
                          {g.archivo && <a href={`/api/archivo/${g.archivo}`} target="_blank" aria-label="Ver ticket" className="text-tenue hover:text-azul"><Paperclip size={13} /></a>}
                          {g.aiRunId && <span className="text-[10px] font-bold text-azul bg-azul-suave rounded px-1">IA</span>}
                        </span>
                        <span className="block text-xs text-tenue">
                          {g.concepto}
                          {!g.deducible && " · No deducible"}
                          {g.deducible && g.pctIvaDeducible === 0 && " · IVA no deducible"}
                          {g.deducible && g.pctIvaDeducible > 0 && g.pctIvaDeducible < 100 && ` · IVA deducible al ${g.pctIvaDeducible} %`}
                          {g.justificante === "TICKET" && " · Ticket"}
                        </span>
                      </td>
                      <td>{g.categoria}</td>
                      <td className="num">{euros(g.base)}</td>
                      <td className="num">{euros(g.cuotaIva)}</td>
                      <td className="num font-semibold">{euros(g.total)}</td>
                      <td><form action={borrarGasto.bind(null, g.id)}><button aria-label="Borrar gasto" className="text-tenue hover:text-vencido"><Trash2 size={15} /></button></form></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        </div>
        <LectorTicket proyectos={proyectos.map((p) => ({ id: p.id, nombre: p.nombre }))} />
      </div>
    </div>
  );
}
