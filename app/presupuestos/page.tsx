import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { calcularTotales } from "@/lib/fiscal";
import { euros, fechaCorta } from "@/lib/format";
import Estado from "@/components/Estado";

export default async function Presupuestos() {
  const yo = await requireUser();
  const lista = await db.presupuesto.findMany({ where: { usuarioId: yo.id }, include: { cliente: true, lineas: true, factura: true }, orderBy: { fecha: "desc" } });
  const conTotal = lista.map((p) => ({ ...p, t: calcularTotales(p.lineas, p.iva, p.irpf) }));

  // Embudo: cuánto dinero hay en cada etapa del recorrido
  const etapas = [
    { nombre: "Borrador", filtro: (p: any) => p.estado === "BORRADOR" },
    { nombre: "Enviado", filtro: (p: any) => p.estado === "ENVIADO" },
    { nombre: "Aceptado", filtro: (p: any) => p.estado === "ACEPTADO" },
    { nombre: "Facturado", filtro: (p: any) => p.estado === "FACTURADO" && p.factura?.estado !== "PAGADA" },
    { nombre: "Cobrado", filtro: (p: any) => p.factura?.estado === "PAGADA" },
  ].map((e) => {
    const items = conTotal.filter(e.filtro);
    return { ...e, n: items.length, importe: items.reduce((s, p) => s + p.t.base, 0) };
  });
  const aceptados = conTotal.filter((p) => ["ACEPTADO", "FACTURADO"].includes(p.estado)).length;
  const decididos = conTotal.filter((p) => ["ACEPTADO", "FACTURADO", "RECHAZADO"].includes(p.estado)).length;

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between">
        <div>
          <h1 className="h1">Presupuestos</h1>
          <p className="text-sm text-tenue mt-1">
            Tasa de aceptación: {decididos ? Math.round((aceptados / decididos) * 100) : 0} % de los presupuestos con respuesta.
          </p>
        </div>
        <Link href="/presupuestos/nuevo" className="btn-primario">Nuevo presupuesto</Link>
      </div>

      <section className="grid grid-cols-5 panel overflow-hidden">
        {etapas.map((e, i) => (
          <div key={e.nombre} className={`p-4 ${i > 0 ? "border-l border-linea" : ""} ${e.nombre === "Cobrado" ? "bg-cobrado-suave" : ""}`}>
            <p className="text-sm text-tenue">{e.nombre}</p>
            <p className="text-xl font-semibold tabular-nums mt-1">{euros(e.importe)}</p>
            <p className="text-xs text-tenue">{e.n} {e.n === 1 ? "documento" : "documentos"} · base imponible</p>
          </div>
        ))}
      </section>

      <section className="panel overflow-hidden">
        {conTotal.length === 0 ? (
          <p className="p-6 text-sm text-tenue">Aún no hay presupuestos. Pega el email de un cliente en "Nuevo presupuesto" y la IA te propondrá las partidas.</p>
        ) : (
          <table className="tabla">
            <thead><tr><th>Número</th><th>Cliente</th><th>Título</th><th>Fecha</th><th>Estado</th><th className="num">Base</th></tr></thead>
            <tbody>
              {conTotal.map((p) => (
                <tr key={p.id} className="hover:bg-niebla/60">
                  <td><Link href={`/presupuestos/${p.id}`} className="text-azul font-semibold">{p.numero}</Link></td>
                  <td>{p.cliente.nombre}</td>
                  <td>{p.titulo}</td>
                  <td>{fechaCorta(p.fecha)}</td>
                  <td><Estado estado={p.factura?.estado === "PAGADA" ? "PAGADA" : p.estado} /></td>
                  <td className="num">{euros(p.t.base)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
