import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { db, getAjustes } from "@/lib/db";
import { revisarRecordatorios } from "@/lib/reminders";
import { resumenFiscal, serieMensual } from "@/lib/resumen";
import { euros, fechaCorta, diasHasta } from "@/lib/format";
import { plazoTrimestre } from "@/lib/impuestos";
import GraficoMensual from "@/components/GraficoMensual";

export default async function Panel() {
  const yo = await requireUser();
  await revisarRecordatorios(yo.id);
  const [fiscal, mensual, pendientes, proyectos, avisos, presupuestosAbiertos, ajustes] = await Promise.all([
    resumenFiscal(yo.id),
    serieMensual(yo.id),
    db.factura.findMany({ where: { usuarioId: yo.id, estado: "EMITIDA" }, include: { cliente: true }, orderBy: { vencimiento: "asc" } }),
    db.proyecto.findMany({ where: { usuarioId: yo.id, estado: "ACTIVO" }, include: { tareas: true, cliente: true }, orderBy: { fechaLimite: "asc" } }),
    db.notificacion.findMany({ where: { usuarioId: yo.id, leida: false }, orderBy: { creadaEn: "desc" }, take: 5 }),
    db.presupuesto.findMany({ where: { usuarioId: yo.id, estado: { in: ["ENVIADO", "ACEPTADO"] } } }),
    getAjustes(yo.id),
  ]);
  const q = fiscal.actual;
  const totalPendiente = pendientes.reduce((s, f) => s + f.total, 0);
  const vencidas = pendientes.filter((f) => diasHasta(f.vencimiento) < 0);
  const plazo = plazoTrimestre(fiscal.anio, q.t);
  const faltanDatos = [!ajustes.nombre && "tu nombre", !ajustes.nif && "tu NIF", !ajustes.direccion && "tu dirección fiscal"].filter(Boolean);

  // Barra: cómo se reparte el rendimiento del trimestre (el IVA no aparece: nunca fue tuyo).
  const partes = q.rendimiento > 0
    ? [
        { nombre: "Te queda", valor: Math.max(0, q.queda), clase: "bg-cobrado" },
        { nombre: "Ya retenido por tus clientes", valor: q.retenciones, clase: "bg-pizarra/40" },
        { nombre: "Reserva para el modelo 130", valor: q.pago130, clase: "bg-pendiente" },
      ]
    : [];
  const totalBarra = partes.reduce((s, p) => s + p.valor, 0) || 1;

  return (
    <div className="space-y-8">
      <header>
        <p className="text-sm text-tenue">Trimestre {q.t} de {fiscal.anio}</p>
        <h1 className="h1">Así va tu negocio</h1>
      </header>

      {faltanDatos.length > 0 && (
        <p className="rounded-md bg-vencido-suave text-vencido text-sm px-4 py-3">
          Faltan {faltanDatos.join(", ")}. Sin ellos no podrás emitir facturas. <Link href="/ajustes" className="font-semibold underline">Completar en Ajustes</Link>
        </p>
      )}

      {/* Bloque principal: el dinero del trimestre y lo que hay que reservar */}
      <section className="panel p-6 grid grid-cols-[1.3fr_1fr] gap-8">
        <div>
          <div className="grid grid-cols-3 gap-6">
            <Dato titulo="Facturado (base)" valor={euros(q.ingresos)} />
            <Dato titulo="Gastos deducibles" valor={euros(q.gastos)} />
            <Dato titulo="Rendimiento" valor={euros(q.rendimiento)} fuerte />
          </div>
          {partes.length > 0 ? (
            <>
              <div className="mt-6 h-2 rounded-full bg-niebla overflow-hidden flex" role="img" aria-label="Reparto del rendimiento del trimestre">
                {partes.map((p) => <div key={p.nombre} className={p.clase} style={{ width: `${(p.valor / totalBarra) * 100}%` }} />)}
              </div>
              <ul className="mt-3 grid grid-cols-3 gap-3 text-xs">
                {partes.map((p) => (
                  <li key={p.nombre} className="flex items-start gap-2">
                    <span className={`mt-1 h-2 w-2 rounded-full shrink-0 ${p.clase}`} />
                    <span><span className="text-tenue">{p.nombre}</span><span className="block font-semibold tabular-nums text-tinta">{euros(p.valor)}</span></span>
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-xs text-tenue">El IVA no aparece aquí: lo cobras para Hacienda y no forma parte de tu rendimiento.</p>
            </>
          ) : (
            <p className="mt-6 text-sm text-tenue">Este trimestre aún no hay rendimiento positivo.</p>
          )}
        </div>
        <div className="border-l border-linea pl-8">
          <p className="text-sm text-tenue">Reserva mínima para Hacienda</p>
          <p className="font-display text-4xl font-semibold mt-1">{euros(q.reserva)}</p>
          <dl className="mt-4 text-sm space-y-1">
            <div className="flex justify-between gap-4"><dt className="text-tenue">IVA a ingresar (modelo 303)</dt><dd className="tabular-nums">{euros(q.iva303)}</dd></div>
            {q.compensadoDeAntes > 0 && <div className="flex justify-between gap-4 text-xs"><dt className="text-tenue">Incluye IVA compensado de trimestres anteriores</dt><dd className="tabular-nums">−{euros(q.compensadoDeAntes)}</dd></div>}
            {q.ivaACompensar > 0 && <div className="flex justify-between gap-4 text-xs"><dt className="text-tenue">IVA a tu favor {q.t === 4 ? "(a compensar o pedir devolución)" : "(se descuenta el próximo trimestre)"}</dt><dd className="tabular-nums text-cobrado">{euros(q.ivaACompensar)}</dd></div>}
            {q.obligado130 ? (
              <div className="flex justify-between gap-4"><dt className="text-tenue">Pago fraccionado IRPF (modelo 130)</dt><dd className="tabular-nums">{euros(q.pago130)}</dd></div>
            ) : (
              <div className="flex justify-between gap-4"><dt className="text-tenue">Modelo 130</dt><dd className="text-right">No obligado (regla del 70 %)</dd></div>
            )}
            {q.minoracion > 0 && <div className="flex justify-between gap-4 text-xs"><dt className="text-tenue">Incluye la minoración de la casilla 13</dt><dd className="tabular-nums">−{euros(q.minoracion)}</dd></div>}
          </dl>
          <p className="mt-3 text-xs text-tenue">
            Se presenta del {plazo.inicio.getDate()} al {plazo.fin.getDate()} de {plazo.fin.toLocaleDateString("es-ES", { month: "long" })} de {plazo.fin.getFullYear()} (si el último día es festivo, pasa al siguiente hábil).
          </p>
          <p className="mt-2 text-xs text-tenue">
            Es una estimación orientativa. El 130 es un adelanto del 20 %: en la declaración de la renta se aplica la escala del IRPF y puede salir más. Revisa tu caso con un asesor.
          </p>
          {fiscal.perfil.rendimientoAnterior === null && !fiscal.perfil.retencion70 && (
            <p className="mt-3 rounded-md bg-pendiente-suave text-pendiente text-xs px-3 py-2">
              Completa tu situación fiscal en <Link href="/ajustes" className="font-semibold underline">Ajustes</Link> para afinar el modelo 130.
            </p>
          )}
        </div>
      </section>

      <div className="grid grid-cols-[1.6fr_1fr] gap-6">
        <section className="panel p-6">
          <h2 className="h2 mb-4">Últimos 12 meses</h2>
          <GraficoMensual datos={mensual} />
        </section>

        <section className="panel p-6">
          <div className="flex items-baseline justify-between mb-4">
            <h2 className="h2">Por cobrar</h2>
            <span className="tabular-nums font-semibold">{euros(totalPendiente)}</span>
          </div>
          {pendientes.length === 0 ? (
            <p className="text-sm text-tenue">No te deben nada. Buen momento para facturar lo que tengas terminado.</p>
          ) : (
            <ul className="space-y-3">
              {pendientes.slice(0, 5).map((f) => {
                const d = diasHasta(f.vencimiento);
                return (
                  <li key={f.id}>
                    <Link href={`/facturas/${f.id}`} className="flex justify-between text-sm hover:text-azul">
                      <span>
                        <span className="font-medium">{f.cliente.nombre}</span>
                        <span className={`block text-xs ${d < 0 ? "text-vencido font-semibold" : "text-tenue"}`}>
                          {d < 0 ? `Vencida hace ${-d} días` : d === 0 ? "Vence hoy" : `Vence en ${d} días`}
                        </span>
                      </span>
                      <span className="tabular-nums">{euros(f.total)}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
          {vencidas.length > 0 && (
            <p className="mt-4 rounded-md bg-vencido-suave text-vencido text-sm px-3 py-2">
              {vencidas.length} {vencidas.length === 1 ? "factura vencida" : "facturas vencidas"} por {euros(vencidas.reduce((s, f) => s + f.total, 0))}.
            </p>
          )}
        </section>
      </div>

      <div className="grid grid-cols-[1.6fr_1fr] gap-6">
        <section className="panel p-6">
          <div className="flex items-baseline justify-between mb-4">
            <h2 className="h2">Proyectos en marcha</h2>
            <Link href="/proyectos" className="text-sm text-azul font-semibold">Ver todos</Link>
          </div>
          {proyectos.length === 0 ? (
            <p className="text-sm text-tenue">Sin proyectos activos. Crea uno o acepta un presupuesto.</p>
          ) : (
            <ul className="divide-y divide-linea">
              {proyectos.slice(0, 5).map((p) => {
                const hechas = p.tareas.filter((t) => t.columna === "HECHO").length;
                const pct = p.tareas.length ? Math.round((hechas / p.tareas.length) * 100) : 0;
                return (
                  <li key={p.id} className="py-3">
                    <Link href={`/proyectos/${p.id}`} className="grid grid-cols-[1fr_140px_110px] gap-4 items-center text-sm hover:text-azul">
                      <span>
                        <span className="font-medium">{p.nombre}</span>
                        <span className="block text-xs text-tenue">{p.cliente?.nombre ?? "Sin cliente"}</span>
                      </span>
                      <span className="flex items-center gap-2">
                        <span className="flex-1 h-1.5 bg-niebla rounded-full overflow-hidden"><span className="block h-full bg-azul" style={{ width: `${pct}%` }} /></span>
                        <span className="text-xs tabular-nums w-9 text-right">{pct} %</span>
                      </span>
                      <span className="text-xs text-tenue text-right">{p.fechaLimite ? fechaCorta(p.fechaLimite) : "Sin fecha"}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="panel p-6">
          <div className="flex items-baseline justify-between mb-4">
            <h2 className="h2">Avisos</h2>
            <Link href="/notificaciones" className="text-sm text-azul font-semibold">Ver todos</Link>
          </div>
          {avisos.length === 0 ? (
            <p className="text-sm text-tenue">Todo al día.</p>
          ) : (
            <ul className="space-y-3">
              {avisos.map((a) => (
                <li key={a.id}>
                  <Link href={a.enlace || "/notificaciones"} className="block text-sm hover:text-azul">
                    <span className="font-medium">{a.titulo}</span>
                    <span className="block text-xs text-tenue">{a.detalle}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-4 text-xs text-tenue">{presupuestosAbiertos.length} presupuestos abiertos esperando respuesta o factura.</p>
        </section>
      </div>
    </div>
  );
}

function Dato({ titulo, valor, fuerte }: { titulo: string; valor: string; fuerte?: boolean }) {
  return (
    <div>
      <p className="text-sm text-tenue">{titulo}</p>
      <p className={`mt-1 tabular-nums ${fuerte ? "font-display text-3xl font-semibold" : "text-2xl font-semibold"}`}>{valor}</p>
    </div>
  );
}
