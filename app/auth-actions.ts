"use server";

import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import {
  crearSesion, cerrarSesionActual, hashContrasena, verificarContrasena, validarContrasenaNueva,
  normalizarEmail, requireUser, MAX_INTENTOS, MINUTOS_BLOQUEO,
} from "@/lib/auth";

export type EstadoForm = { error?: string; ok?: string } | undefined;
const txt = (f: FormData, k: string) => String(f.get(k) ?? "").trim();

// Huella falsa para que "email que no existe" tarde lo mismo que "contraseña incorrecta".
let huellaFalsa: Promise<string> | null = null;
const obtenerHuellaFalsa = () => (huellaFalsa ??= hashContrasena("contraseña-que-nunca-coincide"));

export async function iniciarSesion(_: EstadoForm, f: FormData): Promise<EstadoForm> {
  const email = normalizarEmail(txt(f, "email"));
  const contrasena = String(f.get("contrasena") ?? "");
  const generico = "Email o contraseña incorrectos.";
  if (!email || !contrasena) return { error: "Escribe tu email y tu contraseña." };

  const u = await db.usuario.findUnique({ where: { email } });
  if (!u) {
    await verificarContrasena(contrasena, await obtenerHuellaFalsa());
    return { error: generico };
  }
  if (u.bloqueadoHasta && u.bloqueadoHasta > new Date()) {
    const min = Math.ceil((u.bloqueadoHasta.getTime() - Date.now()) / 60000);
    return { error: `Demasiados intentos fallidos. Vuelve a intentarlo en ${min} ${min === 1 ? "minuto" : "minutos"}.` };
  }
  const correcta = await verificarContrasena(contrasena, u.hashContrasena);
  if (!correcta) {
    const intentos = u.intentosFallidos + 1;
    const bloquear = intentos >= MAX_INTENTOS;
    await db.usuario.update({
      where: { id: u.id },
      data: bloquear ? { intentosFallidos: 0, bloqueadoHasta: new Date(Date.now() + MINUTOS_BLOQUEO * 60000) } : { intentosFallidos: intentos },
    });
    return { error: bloquear ? `Demasiados intentos fallidos. La cuenta queda bloqueada ${MINUTOS_BLOQUEO} minutos.` : generico };
  }
  if (!u.activo) return { error: "Esta cuenta está desactivada. Contacta con el administrador." };

  await db.usuario.update({ where: { id: u.id }, data: { intentosFallidos: 0, bloqueadoHasta: null } });
  await crearSesion(u.id);
  redirect(u.debeCambiarContrasena ? "/cuenta?cambiar=1" : "/");
}

// La primera cuenta que se crea es la del administrador y se queda con los datos ya existentes.
async function reclamarDatosSinDueno(usuarioId: number) {
  const sinDueno = { where: { usuarioId: null }, data: { usuarioId } };
  await db.cliente.updateMany(sinDueno);
  await db.proyecto.updateMany(sinDueno);
  await db.presupuesto.updateMany(sinDueno);
  await db.factura.updateMany(sinDueno);
  await db.gasto.updateMany(sinDueno);
  await db.notificacion.updateMany(sinDueno);
  await db.aiRun.updateMany(sinDueno);
  const ajustes = await db.ajustes.findFirst({ where: { usuarioId: null }, orderBy: { id: "asc" } });
  if (ajustes) await db.ajustes.update({ where: { id: ajustes.id }, data: { usuarioId } });
}

export async function registrarse(_: EstadoForm, f: FormData): Promise<EstadoForm> {
  const nombre = txt(f, "nombre");
  const email = normalizarEmail(txt(f, "email"));
  const contrasena = String(f.get("contrasena") ?? "");
  const repetir = String(f.get("repetir") ?? "");
  if (!nombre) return { error: "Escribe tu nombre." };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "Escribe un email válido." };
  const fallo = validarContrasenaNueva(contrasena);
  if (fallo) return { error: fallo };
  if (contrasena !== repetir) return { error: "Las dos contraseñas no coinciden." };
  if (await db.usuario.findUnique({ where: { email } })) return { error: "Ya existe una cuenta con ese email. Inicia sesión." };

  const esPrimera = (await db.usuario.count()) === 0;
  const u = await db.usuario.create({
    data: { nombre, email, hashContrasena: await hashContrasena(contrasena), rol: esPrimera ? "ADMIN" : "USUARIO" },
  });
  if (esPrimera) await reclamarDatosSinDueno(u.id);
  await db.ajustes.upsert({ where: { usuarioId: u.id }, update: {}, create: { usuarioId: u.id, nombre, email } });
  await crearSesion(u.id);
  redirect("/");
}

export async function cambiarContrasena(_: EstadoForm, f: FormData): Promise<EstadoForm> {
  const yo = await requireUser({ permitirCambio: true });
  const actual = String(f.get("actual") ?? "");
  const nueva = String(f.get("nueva") ?? "");
  const u = await db.usuario.findUniqueOrThrow({ where: { id: yo.id } });
  if (!(await verificarContrasena(actual, u.hashContrasena))) return { error: "La contraseña actual no es correcta." };
  const fallo = validarContrasenaNueva(nueva);
  if (fallo) return { error: fallo };
  if (nueva !== String(f.get("repetir") ?? "")) return { error: "Las dos contraseñas nuevas no coinciden." };
  if (nueva === actual) return { error: "La contraseña nueva debe ser distinta de la actual." };

  await db.usuario.update({ where: { id: u.id }, data: { hashContrasena: await hashContrasena(nueva), debeCambiarContrasena: false } });
  // Cierra las demás sesiones (otros dispositivos) y abre una nueva en este.
  await db.sesion.deleteMany({ where: { usuarioId: u.id } });
  await crearSesion(u.id);
  if (u.debeCambiarContrasena) redirect("/");
  return { ok: "Contraseña actualizada. Se han cerrado las sesiones abiertas en otros dispositivos." };
}

export async function cerrarSesion() {
  await cerrarSesionActual();
  redirect("/login");
}
