import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { euros, fechaCorta, diasHasta } from "@/lib/format";
import { marcarFacturaPagada } from "@/app/actions";
import Estado, { estadoFactura } from "@/components/Estado";
import BotonImprimir from "@/components/BotonImprimir";

export default async function Factura({ params }: { params: { id: string } }) {
  const yo = await requireUser();
  const id = Number(params.id);
  const f = await db.factura.findFirst({ where: { id, usuarioId: yo.id }, include: { lineas: true, presupuesto: true, proyecto: true } });
  if (!f) notFound();
  const emisor = JSON.parse(f.emisorSnapshot);
  const cliente = JSON.parse(f.clienteSnapshot);
  const estado = estadoFactura(f);
  const d = diasHasta(f.vencimiento);
  const faltan = [!emisor.nif && "tu NIF", !emisor.direccion && "tu dirección", !cliente.nif && "el NIF del cliente", !cliente.direccion && "la dirección del cliente"].filter(Boolean);

  return (
    <div className="space-y-6">
      <div className="no-print flex justify-between items-end">
        <div>
          <Link href="/facturas" className="text-sm text-tenue hover:text-azul">Facturas</Link>
          <h1 className="h1 mt-1 flex items-center gap-3">Factura {f.numero} <Estado estado={estado} /></h1>
          <p className="text-sm text-tenue mt-1">
            {estado === "PAGADA" ? `Cobrada el ${fechaCorta(f.pagadaEn)}` : d < 0 ? `Vencida hace ${-d} días` : `Vence en ${d} días`}
            {f.presupuesto && <> · Viene del presupuesto <Link className="text-azul" href={`/presupuestos/${f.presupuesto.id}`}>{f.presupuesto.numero}</Link></>}
          </p>
        </div>
        <div className="flex gap-2">
          <BotonImprimir texto="Descargar PDF" />
          {f.estado !== "PAGADA" && <form action={marcarFacturaPagada.bind(null, id, "manual")}><button className="btn-cobro">Registrar cobro</button></form>}
        </div>
      </div>

      {faltan.length > 0 && (
        <p className="no-print rounded-md bg-pendiente-suave text-pendiente text-sm px-4 py-3">
          A esta factura le falta {faltan.join(", ")}. Una factura completa debe incluirlos (RD 1619/2012). Complétalos en Ajustes o Clientes antes de emitir las siguientes.
        </p>
      )}

      <article className="panel p-10 bg-white">
        <header className="flex justify-between">
          <div>
            <p className="font-display text-3xl font-semibold">Factura</p>
            <dl className="text-sm mt-2 grid grid-cols-[auto_1fr] gap-x-4">
              <dt className="text-tenue">Número</dt><dd className="font-semibold">{f.numero}</dd>
              <dt className="text-tenue">Fecha de expedición</dt><dd>{fechaCorta(f.fecha)}</dd>
              <dt className="text-tenue">Vencimiento</dt><dd>{fechaCorta(f.vencimiento)}</dd>
            </dl>
          </div>
          <div className="text-sm text-right">
            <p className="font-semibold">{emisor.nombre}</p><p>NIF: {emisor.nif}</p><p className="whitespace-pre-line">{emisor.direccion}</p><p>{emisor.email}</p>
          </div>
        </header>
        <div className="mt-8 text-sm">
          <p className="text-tenue">Facturar a</p>
          <p className="font-semibold">{cliente.nombre}</p><p>NIF: {cliente.nif}</p><p className="whitespace-pre-line">{cliente.direccion}</p>
        </div>
        <table className="tabla mt-8">
          <thead><tr><th>Descripción</th><th className="num">Cantidad</th><th className="num">Precio unitario</th><th className="num">Importe</th></tr></thead>
          <tbody>{f.lineas.map((l) => <tr key={l.id}><td>{l.concepto}</td><td className="num">{l.cantidad}</td><td className="num">{euros(l.precio)}</td><td className="num">{euros(l.cantidad * l.precio)}</td></tr>)}</tbody>
        </table>
        <dl className="ml-auto mt-6 w-80 text-sm space-y-1.5">
          <div className="flex justify-between"><dt>Base imponible</dt><dd className="tabular-nums">{euros(f.base)}</dd></div>
          <div className="flex justify-between"><dt>IVA {f.iva} %</dt><dd className="tabular-nums">{euros(f.cuotaIva)}</dd></div>
          {f.irpf > 0 && <div className="flex justify-between"><dt>Retención IRPF {f.irpf} %</dt><dd className="tabular-nums">−{euros(f.cuotaIrpf)}</dd></div>}
          <div className="flex justify-between border-t border-linea pt-2 text-lg font-semibold"><dt>Total a pagar</dt><dd className="tabular-nums">{euros(f.total)}</dd></div>
        </dl>
        {f.iva === 0 && f.motivoExencion && <p className="mt-8 text-sm">Operación exenta de IVA: {f.motivoExencion}</p>}
        {emisor.iban && <p className="mt-8 text-sm">Forma de pago: transferencia a {emisor.iban}</p>}
        <p className="mt-6 text-xs text-tenue">Documento generado con un prototipo académico. No está certificado como sistema Verifactu.</p>
      </article>
    </div>
  );
}
