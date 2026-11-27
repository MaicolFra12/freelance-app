import { readFile } from "fs/promises";
import path from "path";
import { db } from "@/lib/db";
import { usuarioActual } from "@/lib/auth";

const TIPOS: Record<string, string> = { ".pdf": "application/pdf", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".gif": "image/gif" };

// Sirve un ticket guardado en /uploads, solo a su dueño.
export async function GET(_: Request, { params }: { params: { nombre: string } }) {
  const yo = await usuarioActual();
  if (!yo) return new Response("Inicia sesión", { status: 401 });
  const nombre = path.basename(params.nombre);
  const gasto = await db.gasto.findFirst({ where: { archivo: nombre, usuarioId: yo.id }, select: { id: true } });
  if (!gasto) return new Response("Archivo no encontrado", { status: 404 });
  try {
    const datos = await readFile(path.join(process.cwd(), "uploads", nombre));
    return new Response(datos, {
      headers: {
        "Content-Type": TIPOS[path.extname(nombre).toLowerCase()] ?? "application/octet-stream",
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store",
      },
    });
  } catch {
    return new Response("Archivo no encontrado", { status: 404 });
  }
}
