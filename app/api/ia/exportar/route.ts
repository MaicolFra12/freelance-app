export const dynamic = "force-dynamic";
import { db } from "@/lib/db";
import { evaluar } from "@/lib/evaluacion";
import { usuarioActual } from "@/lib/auth";

// Descarga el registro de IA en CSV para analizarlo en Excel y llevarlo al documento del TFM.
export async function GET() {
  const yo = await usuarioActual();
  if (!yo) return new Response("Inicia sesión", { status: 401 });
  const runs = await db.aiRun.findMany({ where: { usuarioId: yo.id }, orderBy: { creadoEn: "asc" } });
  const esc = (v: any) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const filas = [["id", "fecha", "tipo", "version_prompt", "modelo", "entrada", "duracion_ms", "tokens_entrada", "tokens_salida", "aciertos", "total", "campos_corregidos", "error", "salida_ia", "final_usuario"].join(";")];
  for (const r of runs) {
    const ev = evaluar(r.tipo, r.salida, r.final);
    filas.push([r.id, r.creadoEn.toISOString(), r.tipo, r.versionPrompt, r.modelo, r.entrada, r.duracionMs, r.tokensEntrada, r.tokensSalida, ev?.aciertos ?? "", ev?.total ?? "", ev?.fallos?.join(", ") ?? "", r.error, r.salida, r.final].map(esc).join(";"));
  }
  return new Response("\uFEFF" + filas.join("\n"), {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="registro-ia.csv"' },
  });
}
