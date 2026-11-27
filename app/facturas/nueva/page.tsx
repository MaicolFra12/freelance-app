import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { db, getAjustes } from "@/lib/db";
import FormFactura from "@/components/FormFactura";

export default async function NuevaFactura({ searchParams }: { searchParams: { error?: string } }) {
  const yo = await requireUser();
  const [clientes, proyectos, a] = await Promise.all([
    db.cliente.findMany({ where: { usuarioId: yo.id }, orderBy: { nombre: "asc" } }),
    db.proyecto.findMany({ where: { usuarioId: yo.id }, orderBy: { nombre: "asc" } }),
    getAjustes(yo.id),
  ]);
  return (
    <div className="max-w-3xl space-y-6">
      <h1 className="h1">Nueva factura</h1>
      {searchParams.error && <p role="alert" className="rounded-md bg-vencido-suave text-vencido text-sm px-4 py-3">{searchParams.error}</p>}
      {clientes.length === 0 ? (
        <p className="panel p-6 text-sm">Primero añade un cliente en <Link href="/clientes" className="text-azul font-semibold">Clientes</Link>.</p>
      ) : (
        <FormFactura
          emisor={{ nombre: a.nombre, nif: a.nif, direccion: a.direccion }}
          clientes={clientes.map((c) => ({ id: c.id, nombre: c.nombre, nif: c.nif, direccion: c.direccion }))}
          proyectos={proyectos.map((p) => ({ id: p.id, nombre: p.nombre }))}
          iva={a.ivaPorDefecto}
          irpf={a.irpfPorDefecto}
        />
      )}
    </div>
  );
}
