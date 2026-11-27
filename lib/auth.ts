// ─────────────────────────────────────────────────────────────
// Autenticación: contraseñas y sesiones.
//
// En sencillo: al entrar, el servidor te da una "pulsera" (un token
// aleatorio) que tu navegador guarda en una cookie. En cada visita se
// comprueba la pulsera. En la base de datos solo se guarda la huella
// (SHA-256) del token, y de la contraseña solo una huella con sal (scrypt).
// ─────────────────────────────────────────────────────────────
import crypto from "crypto";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "./db";
export { hashContrasena, verificarContrasena, validarContrasenaNueva, LONGITUD_MINIMA } from "./contrasenas";

export const COOKIE_SESION = "faro_sesion"; // el mismo nombre se usa en middleware.ts
const DIAS_SESION = 30;
export const MAX_INTENTOS = 5;
export const MINUTOS_BLOQUEO = 15;

const huella = (token: string) => crypto.createHash("sha256").update(token).digest("hex");

export async function crearSesion(usuarioId: number) {
  const token = crypto.randomBytes(32).toString("base64url");
  const expiraEn = new Date(Date.now() + DIAS_SESION * 86400000);
  await db.sesion.create({ data: { tokenHash: huella(token), usuarioId, expiraEn } });
  await db.usuario.update({ where: { id: usuarioId }, data: { ultimoAcceso: new Date() } });
  cookies().set(COOKIE_SESION, token, {
    httpOnly: true, // el JavaScript de la página no puede leerla
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production", // solo por HTTPS cuando esté publicada
    path: "/",
    expires: expiraEn,
  });
}

export async function cerrarSesionActual() {
  const token = cookies().get(COOKIE_SESION)?.value;
  if (token) await db.sesion.deleteMany({ where: { tokenHash: huella(token) } });
  cookies().delete(COOKIE_SESION);
}

export type UsuarioSesion = { id: number; nombre: string; email: string; rol: string; debeCambiarContrasena: boolean };

// Una sola consulta por petición, aunque la llamen varias partes de la página.
export const usuarioActual = cache(async (): Promise<UsuarioSesion | null> => {
  const token = cookies().get(COOKIE_SESION)?.value;
  if (!token) return null;
  const s = await db.sesion.findUnique({ where: { tokenHash: huella(token) }, include: { usuario: true } });
  if (!s || s.expiraEn < new Date() || !s.usuario.activo) return null;
  const { id, nombre, email, rol, debeCambiarContrasena } = s.usuario;
  return { id, nombre, email, rol, debeCambiarContrasena };
});

// Para cualquier página o acción privada. `permitirCambio` solo lo usa la página de cuenta,
// para que quien tiene una contraseña temporal pueda cambiarla.
export async function requireUser(opts: { permitirCambio?: boolean } = {}) {
  const u = await usuarioActual();
  if (!u) redirect("/login");
  if (u.debeCambiarContrasena && !opts.permitirCambio) redirect("/cuenta?cambiar=1");
  return u;
}

export async function requireAdmin() {
  const u = await requireUser();
  if (u.rol !== "ADMIN") redirect("/");
  return u;
}

export const normalizarEmail = (email: string) => email.trim().toLowerCase();
