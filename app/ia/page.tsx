import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { evaluar } from "@/lib/evaluacion";
import { VERSION_GASTO, VERSION_PRESUPUESTO } from "@/lib/ai";

export default async function RegistroIA() {
  const yo = await requireUser();
  const runs = await db.aiRun.findMany({ where: { usuarioId: yo.id }, orderBy: { creadoEn: "desc" }, take: 200 });
  const filas = runs.map((r) => ({ ...r, ev: evaluar(r.tipo, r.salida, r.final) }));

  // Resumen por versión de prompt: así se comparan las iteraciones.
  const grupos = Object.values(
    filas.reduce<Record<string, any>>((acc, r) => {
      const k = `${r.tipo}|${r.versionPrompt}`;
      acc[k] ??= { tipo: r.tipo, version: r.versionPrompt, n: 0, errores: 0, ms: 0, aciertos: 0, total: 0, evaluados: 0 };
      const g = acc[k];
      g.n++; g.ms += r.duracionMs;
      if (r.error) g.errores++;
      if (r.ev) { g.aciertos += r.ev.aciertos; g.total += r.ev.total; g.evaluados++; }
      return acc;
    }, {})
  );

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-end">
        <div>
          <h1 className="h1">Registro de IA</h1>
          <p className="text-sm text-tenue mt-1 max-w-prose">Cada vez que la IA lee un ticket o propone un presupuesto queda anotado aquí, junto con lo que finalmente guardaste. Así puedes medir su precisión y comparar versiones de los prompts. Versiones activas: {VERSION_GASTO} y {VERSION_PRESUPUESTO}.</p>
        </div>
        <a href="/api/ia/exportar" className="btn-secundario">Exportar CSV</a>
      </div>

      <section className="panel overflow-hidden">
        <table className="tabla">
          <thead><tr><th>Función</th><th>Versión del prompt</th><th className="num">Ejecuciones</th><th className="num">Errores</th><th className="num">Tiempo medio</th><th className="num">Precisión</th></tr></thead>
          <tbody>
            {grupos.length === 0 && <tr><td colSpan={6} className="text-tenue">Todavía no hay ejecuciones.</td></tr>}
            {grupos.map((g: any) => (
              <tr key={g.tipo + g.version}>
                <td>{g.tipo === "GASTO" ? "Lector de gastos" : "Generador de presupuestos"}</td>
                <td>{g.version}</td>
                <td className="num">{g.n}</td>
                <td className="num">{g.errores}</td>
                <td className="num">{(g.ms / g.n / 1000).toFixed(1)} s</td>
                <td className="num font-semibold">{g.total ? `${Math.round((g.aciertos / g.total) * 100)} %` : "—"}<span className="block text-xs font-normal text-tenue">{g.evaluados} revisadas</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="panel overflow-hidden">
        <table className="tabla">
          <thead><tr><th>Fecha</th><th>Función</th><th>Entrada</th><th className="num">Tiempo</th><th className="num">Tokens</th><th>Resultado</th></tr></thead>
          <tbody>
            {filas.map((r) => (
              <tr key={r.id}>
                <td className="whitespace-nowrap">{r.creadoEn.toLocaleString("es-ES", { dateStyle: "short", timeStyle: "short" })}</td>
                <td>{r.tipo === "GASTO" ? "Gasto" : "Presupuesto"}<span className="block text-xs text-tenue">{r.versionPrompt}</span></td>
                <td className="max-w-[280px] truncate" title={r.entrada}>{r.entrada}</td>
                <td className="num">{(r.duracionMs / 1000).toFixed(1)} s</td>
                <td className="num">{r.tokensEntrada + r.tokensSalida}</td>
                <td className="text-sm">
                  {r.error ? <span className="text-vencido">Error: {r.error.slice(0, 80)}</span>
                    : !r.ev ? <span className="text-tenue">Sin confirmar</span>
                    : <>
                        <span className="font-semibold">{r.ev.aciertos}/{r.ev.total}</span> {r.tipo === "GASTO" ? "campos correctos" : "partidas sin cambios"}
                        {r.ev.fallos.length > 0 && <span className="block text-xs text-pendiente">Corregido: {r.ev.fallos.join(", ")}</span>}
                        {"desviacion" in r.ev && <span className="block text-xs text-tenue">Importe final {r.ev.desviacion >= 0 ? "+" : ""}{r.ev.desviacion} % respecto a la propuesta</span>}
                      </>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
