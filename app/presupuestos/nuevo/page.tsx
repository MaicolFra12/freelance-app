import { requireUser } from "@/lib/auth";
import { db, getAjustes } from "@/lib/db";
import EditorPresupuesto from "@/components/EditorPresupuesto";

export default async function NuevoPresupuesto() {
  const yo = await requireUser();
  const [clientes, proyectos, a] = await Promise.all([
    db.cliente.findMany({ where: { usuarioId: yo.id }, orderBy: { nombre: "asc" } }),
    db.proyecto.findMany({ where: { usuarioId: yo.id, estado: "ACTIVO" }, orderBy: { nombre: "asc" } }),
    getAjustes(yo.id),
  ]);
  return (
    <div className="space-y-6">
      <h1 className="h1">Nuevo presupuesto</h1>
      <EditorPresupuesto
        clientes={clientes.map((c) => ({ id: c.id, nombre: c.nombre, email: c.email }))}
        proyectos={proyectos.map((p) => ({ id: p.id, nombre: p.nombre }))}
        iva={a.ivaPorDefecto}
        irpf={a.irpfPorDefecto}
        hayCatalogo={!!a.servicios}
      />
    </div>
  );
}
