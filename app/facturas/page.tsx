import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { euros, fechaCorta } from "@/lib/format";
import Estado, { estadoFactura } from "@/components/Estado";

export default async function Facturas({ searchParams }: { searchParams: { ver?: string } }) {
  const yo = await requireUser();
  const todas = await db.factura.findMany({ where: { usuarioId: yo.id }, include: { cliente: true }, orderBy: { numero: "desc" } });
  const con = todas.map((f) => ({ ...f, e: estadoFactura(f) }));
  const ver = searchParams.ver ?? "todas";
  const lista = ver === "todas" ? con : con.filter((f) => f.e === ver.toUpperCase());
  const suma = (e: string) => con.filter((f) => f.e === e).reduce((s, f) => s + f.total, 0);

  const filtros = [
    { id: "todas", texto: "Todas", importe: con.reduce((s, f) => s + f.total, 0) },
    { id: "emitida", texto: "Pendientes", importe: suma("EMITIDA") },
    { id: "vencida", texto: "Vencidas", importe: suma("VENCIDA") },
    { id: "pagada", texto: "Cobradas", importe: suma("PAGADA") },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between">
        <h1 className="h1">Facturas</h1>
        <Link href="/facturas/nueva" className="btn-primario">Nueva factura</Link>
      </div>
      <nav className="grid grid-cols-4 gap-3" aria-label="Filtrar facturas">
        {filtros.map((f) => (
          <Link key={f.id} href={`/facturas?ver=${f.id}`} aria-current={ver === f.id ? "page" : undefined}
            className={`panel p-4 transition-colors ${ver === f.id ? "border-azul ring-2 ring-azul/15" : "hover:border-azul/50"}`}>
            <p className="text-sm text-tenue">{f.texto}</p>
            <p className="text-xl font-semibold tabular-nums">{euros(f.importe)}</p>
          </Link>
        ))}
      </nav>
      <section className="panel overflow-hidden">
        {lista.length === 0 ? (
          <p className="p-6 text-sm text-tenue">No hay facturas en esta vista. Puedes emitirlas desde un presupuesto aceptado o crear una directamente.</p>
        ) : (
          <table className="tabla">
            <thead><tr><th>Número</th><th>Cliente</th><th>Concepto</th><th>Emitida</th><th>Vence</th><th>Estado</th><th className="num">Total</th></tr></thead>
            <tbody>
              {lista.map((f) => (
                <tr key={f.id} className="hover:bg-niebla/60">
                  <td><Link href={`/facturas/${f.id}`} className="text-azul font-semibold">{f.numero}</Link></td>
                  <td>{f.cliente.nombre}</td>
                  <td className="max-w-[260px] truncate">{f.concepto}</td>
                  <td>{fechaCorta(f.fecha)}</td>
                  <td>{fechaCorta(f.vencimiento)}</td>
                  <td><Estado estado={f.e} /></td>
                  <td className="num font-semibold">{euros(f.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
