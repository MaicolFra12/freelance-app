import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { crearTarea, cambiarEstadoProyecto } from "@/app/actions";
import { euros, fechaCorta } from "@/lib/format";
import Kanban from "@/components/Kanban";
import Estado from "@/components/Estado";

export default async function Proyecto({ params }: { params: { id: string } }) {
  const yo = await requireUser();
  const id = Number(params.id);
  const p = await db.proyecto.findFirst({
    where: { id, usuarioId: yo.id },
    include: { cliente: true, tareas: { orderBy: { orden: "asc" } }, facturas: true, presupuestos: true, gastos: true },
  });
  if (!p) notFound();
  const facturado = p.facturas.reduce((s, f) => s + f.base, 0);
  const gastos = p.gastos.reduce((s, g) => s + g.base, 0);

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-end">
        <div>
          <Link href="/proyectos" className="text-sm text-tenue hover:text-azul">Proyectos</Link>
          <h1 className="h1 mt-1">{p.nombre}</h1>
          <p className="text-sm text-tenue mt-1">
            {p.cliente?.nombre ?? "Sin cliente"} · {p.fechaLimite ? `Entrega ${fechaCorta(p.fechaLimite)}` : "Sin fecha de entrega"}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Estado estado={p.estado} />
          {["ACTIVO", "PAUSADO", "TERMINADO"].filter((e) => e !== p.estado).map((e) => (
            <form key={e} action={cambiarEstadoProyecto.bind(null, id, e)}>
              <button className="btn-secundario">{e === "ACTIVO" ? "Reactivar" : e === "PAUSADO" ? "Pausar" : "Marcar terminado"}</button>
            </form>
          ))}
        </div>
      </div>

      {p.descripcion && <p className="text-sm max-w-prose text-pizarra">{p.descripcion}</p>}

      <section className="grid grid-cols-3 gap-4">
        <div className="panel p-4"><p className="text-sm text-tenue">Facturado</p><p className="text-xl font-semibold tabular-nums">{euros(facturado)}</p></div>
        <div className="panel p-4"><p className="text-sm text-tenue">Gastos asociados</p><p className="text-xl font-semibold tabular-nums">{euros(gastos)}</p></div>
        <div className="panel p-4"><p className="text-sm text-tenue">Margen</p><p className="text-xl font-semibold tabular-nums">{euros(facturado - gastos)}</p></div>
      </section>

      <section className="space-y-3">
        <form action={crearTarea.bind(null, id)} className="flex gap-2">
          <input name="titulo" placeholder="Nueva tarea" aria-label="Nueva tarea" className="campo" required />
          <input name="fechaLimite" type="date" aria-label="Fecha límite" className="campo w-44" />
          <button className="btn-primario shrink-0">Añadir tarea</button>
        </form>
        <Kanban tareas={p.tareas.map((t) => ({ id: t.id, titulo: t.titulo, columna: t.columna, fechaLimite: t.fechaLimite?.toISOString() ?? null }))} />
      </section>

      {(p.presupuestos.length > 0 || p.facturas.length > 0) && (
        <section className="panel p-5">
          <h2 className="h2 mb-3">Documentos</h2>
          <ul className="text-sm space-y-2">
            {p.presupuestos.map((d) => <li key={`p${d.id}`}><Link className="text-azul" href={`/presupuestos/${d.id}`}>Presupuesto {d.numero}</Link> · <Estado estado={d.estado} /></li>)}
            {p.facturas.map((d) => <li key={`f${d.id}`}><Link className="text-azul" href={`/facturas/${d.id}`}>Factura {d.numero}</Link> · {euros(d.total)}</li>)}
          </ul>
        </section>
      )}
    </div>
  );
}
