import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { fechaCorta, diasHasta } from "@/lib/format";
import Estado from "@/components/Estado";

export default async function Proyectos() {
  const yo = await requireUser();
  const proyectos = await db.proyecto.findMany({ where: { usuarioId: yo.id }, include: { cliente: true, tareas: true }, orderBy: [{ estado: "asc" }, { fechaLimite: "asc" }] });
  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between">
        <h1 className="h1">Proyectos</h1>
        <Link href="/proyectos/nuevo" className="btn-primario">Nuevo proyecto</Link>
      </div>
      {proyectos.length === 0 ? (
        <div className="panel p-8 text-sm text-tenue">Aún no hay proyectos. Crea uno o acepta un presupuesto: se generará solo con una tarea por partida.</div>
      ) : (
        <div className="grid grid-cols-3 gap-4">
          {proyectos.map((p) => {
            const hechas = p.tareas.filter((t) => t.columna === "HECHO").length;
            const pct = p.tareas.length ? Math.round((hechas / p.tareas.length) * 100) : 0;
            const d = p.fechaLimite ? diasHasta(p.fechaLimite) : null;
            return (
              <Link key={p.id} href={`/proyectos/${p.id}`} className="panel p-5 hover:border-azul transition-colors">
                <div className="flex justify-between items-start gap-3">
                  <h2 className="font-semibold leading-snug">{p.nombre}</h2>
                  <Estado estado={p.estado} />
                </div>
                <p className="text-xs text-tenue mt-1">{p.cliente?.nombre ?? "Sin cliente"}</p>
                <div className="mt-5 h-1.5 bg-niebla rounded-full overflow-hidden"><div className="h-full bg-azul" style={{ width: `${pct}%` }} /></div>
                <div className="mt-2 flex justify-between text-xs">
                  <span className="text-tenue">{hechas} de {p.tareas.length} tareas</span>
                  {p.fechaLimite && (
                    <span className={d !== null && d < 0 && p.estado === "ACTIVO" ? "text-vencido font-semibold" : "text-tenue"}>Entrega {fechaCorta(p.fechaLimite)}</span>
                  )}
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
