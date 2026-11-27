import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { db, getAjustes } from "@/lib/db";
import { calcularTotales } from "@/lib/fiscal";
import { euros, fechaCorta } from "@/lib/format";
import { cambiarEstadoPresupuesto, facturarPresupuesto } from "@/app/actions";
import Recorrido, { pasoActual } from "@/components/Recorrido";
import BotonImprimir from "@/components/BotonImprimir";
import AvisosLista from "@/components/AvisosLista";
import { revisarFactura, hayBloqueos } from "@/lib/validacionFactura";

export default async function Presupuesto({ params, searchParams }: { params: { id: string }; searchParams: { error?: string } }) {
  const yo = await requireUser();
  const id = Number(params.id);
  const [p, a] = await Promise.all([
    db.presupuesto.findFirst({ where: { id, usuarioId: yo.id }, include: { cliente: true, lineas: true, factura: true, proyecto: true } }),
    getAjustes(yo.id),
  ]);
  if (!p) notFound();
  const t = calcularTotales(p.lineas, p.iva, p.irpf);
  const paso = pasoActual(p.estado, p.factura?.estado === "PAGADA");
  // Revisión previa a la factura: solo tiene sentido mientras está aceptado y sin facturar.
  const avisos = p.estado === "ACEPTADO" && !p.factura
    ? revisarFactura({
        emisor: { nombre: a.nombre, nif: a.nif, direccion: a.direccion },
        cliente: { id: p.cliente.id, nombre: p.cliente.nombre, nif: p.cliente.nif, direccion: p.cliente.direccion },
        iva: p.iva,
        irpf: p.irpf,
        motivoExencion: "x", // el motivo se escribe justo antes de emitir; se comprueba al enviar
      }).map((x) => (x.enlace?.startsWith("/clientes/") ? { ...x, enlace: `${x.enlace}?volver=/presupuestos/${id}` } : x))
    : [];
  const bloqueada = hayBloqueos(avisos);

  const accion = (estado: string, texto: string, clase = "btn-secundario") => (
    <form action={cambiarEstadoPresupuesto.bind(null, id, estado)}><button className={clase}>{texto}</button></form>
  );

  return (
    <div className="space-y-6">
      <div className="no-print flex justify-between items-end">
        <div>
          <Link href="/presupuestos" className="text-sm text-tenue hover:text-azul">Presupuestos</Link>
          <h1 className="h1 mt-1">{p.titulo}</h1>
        </div>
        <div className="flex gap-2">
          <BotonImprimir texto="Descargar PDF" />
          {p.estado === "BORRADOR" && accion("ENVIADO", "Marcar como enviado", "btn-primario")}
          {p.estado === "ENVIADO" && <>{accion("RECHAZADO", "Rechazado")}{accion("ACEPTADO", "Aceptado por el cliente", "btn-primario")}</>}
          {p.estado === "RECHAZADO" && accion("ENVIADO", "Reabrir")}
          {p.estado === "ACEPTADO" && !p.factura && (
            <form action={facturarPresupuesto.bind(null, id)} className="flex gap-2">
              {p.iva === 0 && <input name="motivoExencion" required aria-label="Motivo de la exención de IVA" placeholder="Motivo de la exención de IVA" className="campo w-72" />}
              <button className="btn-primario" disabled={bloqueada}>{bloqueada ? "Faltan datos para facturar" : "Emitir factura"}</button>
            </form>
          )}
          {p.factura && <Link href={`/facturas/${p.factura.id}`} className="btn-primario">Ver factura {p.factura.numero}</Link>}
        </div>
      </div>

      {searchParams.error && <p role="alert" className="no-print rounded-md bg-vencido-suave text-vencido text-sm px-4 py-3">{searchParams.error}</p>}
      {avisos.length > 0 && <div className="no-print"><AvisosLista avisos={avisos} /></div>}
      <section className="no-print panel p-6"><Recorrido paso={paso} rechazado={p.estado === "RECHAZADO"} /></section>
      {p.proyecto && <p className="no-print text-sm">Proyecto: <Link href={`/proyectos/${p.proyecto.id}`} className="text-azul font-semibold">{p.proyecto.nombre}</Link></p>}

      <article className="panel p-10 bg-white">
        <header className="flex justify-between">
          <div>
            <p className="font-display text-3xl font-semibold">Presupuesto</p>
            <p className="text-sm text-tenue mt-1">{p.numero} · {fechaCorta(p.fecha)} · Válido hasta {fechaCorta(p.validoHasta)}</p>
          </div>
          <div className="text-sm text-right">
            <p className="font-semibold">{a.nombre || "Tu nombre (complétalo en Ajustes)"}</p>
            <p>{a.nif}</p><p className="whitespace-pre-line">{a.direccion}</p><p>{a.email}</p>
          </div>
        </header>
        <div className="mt-8 text-sm">
          <p className="text-tenue">Para</p>
          <p className="font-semibold">{p.cliente.nombre}</p>
          <p>{p.cliente.nif}</p><p className="whitespace-pre-line">{p.cliente.direccion}</p>
        </div>
        <table className="tabla mt-8">
          <thead><tr><th>Concepto</th><th className="num">Cantidad</th><th className="num">Precio</th><th className="num">Importe</th></tr></thead>
          <tbody>{p.lineas.map((l) => <tr key={l.id}><td>{l.concepto}</td><td className="num">{l.cantidad}</td><td className="num">{euros(l.precio)}</td><td className="num">{euros(l.cantidad * l.precio)}</td></tr>)}</tbody>
        </table>
        <dl className="ml-auto mt-6 w-72 text-sm space-y-1.5">
          <div className="flex justify-between"><dt>Base imponible</dt><dd className="tabular-nums">{euros(t.base)}</dd></div>
          <div className="flex justify-between"><dt>IVA ({p.iva} %)</dt><dd className="tabular-nums">{euros(t.cuotaIva)}</dd></div>
          {p.irpf > 0 && <div className="flex justify-between"><dt>Retención IRPF ({p.irpf} %)</dt><dd className="tabular-nums">−{euros(t.cuotaIrpf)}</dd></div>}
          <div className="flex justify-between border-t border-linea pt-2 text-base font-semibold"><dt>Total</dt><dd className="tabular-nums">{euros(t.total)}</dd></div>
        </dl>
        {p.notas && <p className="mt-8 text-sm whitespace-pre-line text-pizarra">{p.notas}</p>}
      </article>
    </div>
  );
}
