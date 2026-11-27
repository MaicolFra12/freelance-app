"use server";

// Acciones del administrador. Gestiona CUENTAS, nunca los datos de negocio de nadie.
import crypto from "crypto";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireAdmin, hashContrasena } from "@/lib/auth";

type Resultado = { error?: string; ok?: string; temporal?: string };

async function anotar(adminId: number, accion: string, objetivoId: number, detalle = "") {
  await db.registroAdmin.create({ data: { adminId, accion, objetivoId, detalle } });
}

async function adminsActivos() {
  return db.usuario.count({ where: { rol: "ADMIN", activo: true } });
}

export async function cambiarRol(usuarioId: number, rol: "ADMIN" | "USUARIO"): Promise<Resultado> {
  const yo = await requireAdmin();
  if (!["ADMIN", "USUARIO"].includes(rol)) return { error: "Rol no válido." };
  const u = await db.usuario.findUnique({ where: { id: usuarioId } });
  if (!u) return { error: "Usuario no encontrado." };
  if (u.rol === rol) return { ok: "Sin cambios." };
  if (rol === "USUARIO" && u.activo && (await adminsActivos()) <= 1)
    return { error: "Debe quedar al menos un administrador. Nombra a otro antes de quitar este permiso." };
  await db.usuario.update({ where: { id: usuarioId }, data: { rol } });
  await anotar(yo.id, rol === "ADMIN" ? "Dar permiso de administrador" : "Quitar permiso de administrador", usuarioId, u.email);
  revalidatePath("/admin");
  return { ok: rol === "ADMIN" ? `${u.nombre} ahora es administrador.` : `${u.nombre} ya no es administrador.` };
}

export async function cambiarActivo(usuarioId: number, activo: boolean): Promise<Resultado> {
  const yo = await requireAdmin();
  if (usuarioId === yo.id) return { error: "No puedes desactivar tu propia cuenta." };
  const u = await db.usuario.findUnique({ where: { id: usuarioId } });
  if (!u) return { error: "Usuario no encontrado." };
  await db.usuario.update({ where: { id: usuarioId }, data: { activo } });
  if (!activo) await db.sesion.deleteMany({ where: { usuarioId } }); // lo saca de inmediato
  await anotar(yo.id, activo ? "Reactivar cuenta" : "Desactivar cuenta", usuarioId, u.email);
  revalidatePath("/admin");
  return { ok: activo ? `Cuenta de ${u.nombre} reactivada.` : `Cuenta de ${u.nombre} desactivada. Sus datos se conservan.` };
}

// Genera una contraseña temporal que se muestra una sola vez. El usuario tendrá que cambiarla al entrar.
export async function restablecerContrasena(usuarioId: number): Promise<Resultado> {
  const yo = await requireAdmin();
  if (usuarioId === yo.id) return { error: "Para tu propia cuenta, cambia la contraseña desde Tu cuenta." };
  const u = await db.usuario.findUnique({ where: { id: usuarioId } });
  if (!u) return { error: "Usuario no encontrado." };
  const temporal = crypto.randomBytes(9).toString("base64url"); // 12 caracteres aleatorios
  await db.usuario.update({
    where: { id: usuarioId },
    data: { hashContrasena: await hashContrasena(temporal), debeCambiarContrasena: true, intentosFallidos: 0, bloqueadoHasta: null },
  });
  await db.sesion.deleteMany({ where: { usuarioId } });
  await anotar(yo.id, "Contraseña temporal", usuarioId, u.email);
  revalidatePath("/admin");
  return { ok: `Contraseña temporal para ${u.nombre}. Dásela por un canal seguro: no se volverá a mostrar.`, temporal };
}
