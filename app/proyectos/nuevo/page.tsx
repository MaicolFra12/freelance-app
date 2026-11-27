import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { crearProyecto } from "@/app/actions";

export default async function NuevoProyecto() {
  const yo = await requireUser();
  const clientes = await db.cliente.findMany({ where: { usuarioId: yo.id }, orderBy: { nombre: "asc" } });
  return (
    <div className="max-w-xl space-y-6">
      <h1 className="h1">Nuevo proyecto</h1>
      <form action={crearProyecto} className="panel p-6 space-y-4">
        <div><label className="etiqueta" htmlFor="nombre">Nombre</label><input id="nombre" name="nombre" required className="campo" /></div>
        <div>
          <label className="etiqueta" htmlFor="clienteId">Cliente</label>
          <select id="clienteId" name="clienteId" className="campo">
            <option value="">Sin cliente</option>
            {clientes.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
          </select>
        </div>
        <div><label className="etiqueta" htmlFor="fechaLimite">Fecha de entrega</label><input id="fechaLimite" name="fechaLimite" type="date" className="campo" /></div>
        <div><label className="etiqueta" htmlFor="descripcion">Descripción</label><textarea id="descripcion" name="descripcion" rows={3} className="campo" /></div>
        <button className="btn-primario">Crear proyecto</button>
      </form>
    </div>
  );
}
