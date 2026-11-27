import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { crearCliente } from "@/app/actions";
import Link from "next/link";
import { euros } from "@/lib/format";
import { tipoNif } from "@/lib/nif";

export default async function Clientes() {
  const yo = await requireUser();
  const clientes = await db.cliente.findMany({ where: { usuarioId: yo.id }, include: { facturas: true, proyectos: true }, orderBy: { nombre: "asc" } });
  return (
    <div className="space-y-6">
      <h1 className="h1">Clientes</h1>
      <div className="grid grid-cols-[1fr_320px] gap-6 items-start">
        <section className="panel overflow-hidden">
          {clientes.length === 0 ? (
            <p className="p-6 text-sm text-tenue">Añade tu primer cliente con el formulario. También se crean solos al guardar un presupuesto para alguien nuevo.</p>
          ) : (
            <table className="tabla">
              <thead><tr><th>Cliente</th><th>NIF</th><th>Proyectos</th><th className="num">Facturado</th><th className="num">Pendiente</th></tr></thead>
              <tbody>
                {clientes.map((c) => (
                  <tr key={c.id}>
                    <td><Link href={`/clientes/${c.id}`} className="font-medium text-azul hover:underline">{c.nombre}</Link><span className="block text-xs text-tenue">{c.email}</span></td>
                    <td>
                      {c.nif || <span className="text-vencido text-xs font-semibold">Falta NIF</span>}
                      {c.nif && tipoNif(c.nif) === "desconocido" && <span className="block text-pendiente text-xs">Formato no válido en España</span>}
                      {!c.direccion && <span className="block text-vencido text-xs">Falta dirección</span>}
                    </td>
                    <td>{c.proyectos.length}</td>
                    <td className="num">{euros(c.facturas.reduce((s, f) => s + f.total, 0))}</td>
                    <td className="num">{euros(c.facturas.filter((f) => f.estado !== "PAGADA").reduce((s, f) => s + f.total, 0))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
        <form action={crearCliente} className="panel p-5 space-y-3">
          <h2 className="h2">Nuevo cliente</h2>
          <div><label className="etiqueta" htmlFor="nombre">Nombre o razón social</label><input id="nombre" name="nombre" required className="campo" /></div>
          <div><label className="etiqueta" htmlFor="nif">NIF / CIF</label><input id="nif" name="nif" className="campo" /></div>
          <div><label className="etiqueta" htmlFor="email">Email</label><input id="email" name="email" type="email" className="campo" /></div>
          <div><label className="etiqueta" htmlFor="direccion">Dirección fiscal</label><textarea id="direccion" name="direccion" rows={2} className="campo" /></div>
          <p className="text-xs text-tenue">El NIF y la dirección son obligatorios para emitir una factura completa.</p>
          <button className="btn-primario w-full">Guardar cliente</button>
        </form>
      </div>
    </div>
  );
}
