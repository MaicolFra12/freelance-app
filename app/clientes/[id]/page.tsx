import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { actualizarCliente } from "@/app/actions";
import AvisoNif from "@/components/AvisoNif";

export default async function EditarCliente({ params, searchParams }: { params: { id: string }; searchParams: { volver?: string } }) {
  const yo = await requireUser();
  const c = await db.cliente.findFirst({ where: { id: Number(params.id), usuarioId: yo.id } });
  if (!c) notFound();
  return (
    <div className="max-w-xl space-y-6">
      <div>
        <Link href="/clientes" className="text-sm text-tenue hover:text-azul">Clientes</Link>
        <h1 className="h1 mt-1">{c.nombre}</h1>
      </div>
      <form action={actualizarCliente.bind(null, c.id)} className="panel p-6 space-y-4">
        <input type="hidden" name="volver" value={searchParams.volver ?? "/clientes"} />
        <div><label className="etiqueta" htmlFor="nombre">Nombre o razón social</label><input id="nombre" name="nombre" required defaultValue={c.nombre} className="campo" /></div>
        <div><label className="etiqueta" htmlFor="nif">NIF / CIF</label><input id="nif" name="nif" defaultValue={c.nif} className="campo" /><AvisoNif nif={c.nif} /></div>
        <div><label className="etiqueta" htmlFor="email">Email</label><input id="email" name="email" type="email" defaultValue={c.email} className="campo" /></div>
        <div>
          <label className="etiqueta" htmlFor="direccion">Dirección fiscal</label>
          <textarea id="direccion" name="direccion" rows={2} defaultValue={c.direccion} className="campo" />
          {!c.direccion && <p className="mt-1 text-xs text-vencido">Falta la dirección: es obligatoria para emitir facturas.</p>}
        </div>
        <p className="text-xs text-tenue">Los cambios se aplican a las facturas nuevas. Las ya emitidas conservan los datos con los que se emitieron.</p>
        <button className="btn-primario">Guardar cambios</button>
      </form>
    </div>
  );
}
