"use client";
import Link from "next/link";
import { useFormState, useFormStatus } from "react-dom";
import CampoContrasena from "./CampoContrasena";
import { iniciarSesion, registrarse, cambiarContrasena, type EstadoForm } from "@/app/auth-actions";

function Boton({ texto, enviando }: { texto: string; enviando: string }) {
  const { pending } = useFormStatus();
  return <button className="btn-primario w-full" disabled={pending}>{pending ? enviando : texto}</button>;
}

function Mensaje({ estado }: { estado: EstadoForm }) {
  if (estado?.error) return <p role="alert" className="rounded-md bg-vencido-suave text-vencido text-sm px-3 py-2">{estado.error}</p>;
  if (estado?.ok) return <p role="status" className="rounded-md bg-cobrado-suave text-cobrado text-sm px-3 py-2">{estado.ok}</p>;
  return null;
}

export function FormLogin() {
  const [estado, accion] = useFormState(iniciarSesion, undefined);
  return (
    <form action={accion} className="space-y-4">
      <div><label className="etiqueta" htmlFor="email">Email</label><input id="email" name="email" type="email" autoComplete="email" required className="campo" /></div>
      <div><label className="etiqueta" htmlFor="contrasena">Contraseña</label><CampoContrasena id="contrasena" name="contrasena" autoComplete="current-password" /></div>
      <Mensaje estado={estado} />
      <Boton texto="Entrar" enviando="Entrando…" />
      <p className="text-sm text-center text-tenue">¿Aún no tienes cuenta? <Link href="/registro" className="text-azul font-semibold">Regístrate</Link></p>
      <p className="text-xs text-center text-tenue">¿Has olvidado la contraseña? Pide al administrador una contraseña temporal.</p>
    </form>
  );
}

export function FormRegistro({ primera }: { primera: boolean }) {
  const [estado, accion] = useFormState(registrarse, undefined);
  return (
    <form action={accion} className="space-y-4">
      {primera && (
        <p className="rounded-md bg-azul-suave text-azul text-sm px-3 py-2">
          Es la primera cuenta de Faro: será la de administrador y se quedará con los datos que ya hay en la aplicación.
        </p>
      )}
      <div><label className="etiqueta" htmlFor="nombre">Nombre</label><input id="nombre" name="nombre" autoComplete="name" required className="campo" /></div>
      <div><label className="etiqueta" htmlFor="email">Email</label><input id="email" name="email" type="email" autoComplete="email" required className="campo" /></div>
      <div><label className="etiqueta" htmlFor="contrasena">Contraseña</label><CampoContrasena id="contrasena" name="contrasena" autoComplete="new-password" minLength={10} /><p className="mt-1 text-xs text-tenue">Al menos 10 caracteres. Una frase es más segura y fácil de recordar.</p></div>
      <div><label className="etiqueta" htmlFor="repetir">Repite la contraseña</label><CampoContrasena id="repetir" name="repetir" autoComplete="new-password" /></div>
      <Mensaje estado={estado} />
      <Boton texto="Crear cuenta" enviando="Creando cuenta…" />
      <p className="text-sm text-center text-tenue">¿Ya tienes cuenta? <Link href="/login" className="text-azul font-semibold">Inicia sesión</Link></p>
    </form>
  );
}

export function FormCambiarContrasena({ temporal }: { temporal: boolean }) {
  const [estado, accion] = useFormState(cambiarContrasena, undefined);
  return (
    <form action={accion} className="space-y-4">
      <div><label className="etiqueta" htmlFor="actual">{temporal ? "Contraseña temporal" : "Contraseña actual"}</label><CampoContrasena id="actual" name="actual" autoComplete="current-password" /></div>
      <div><label className="etiqueta" htmlFor="nueva">Contraseña nueva</label><CampoContrasena id="nueva" name="nueva" autoComplete="new-password" minLength={10} /></div>
      <div><label className="etiqueta" htmlFor="repetir">Repite la contraseña nueva</label><CampoContrasena id="repetir" name="repetir" autoComplete="new-password" /></div>
      <Mensaje estado={estado} />
      <Boton texto="Cambiar contraseña" enviando="Guardando…" />
    </form>
  );
}
