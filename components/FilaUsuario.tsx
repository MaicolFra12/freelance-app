"use client";
import { useState, useTransition } from "react";
import { cambiarRol, cambiarActivo, restablecerContrasena } from "@/app/admin/actions";

type U = { id: number; nombre: string; email: string; rol: string; activo: boolean; creadoEn: string; ultimoAcceso: string | null; bloqueado: boolean };

export default function FilaUsuario({ u, esYo }: { u: U; esYo: boolean }) {
  const [pendiente, start] = useTransition();
  const [msg, setMsg] = useState<{ error?: string; ok?: string; temporal?: string } | null>(null);
  const hacer = (f: () => Promise<any>, confirmar?: string) => {
    // confirm() del navegador: un paso extra para acciones con efecto inmediato sobre otra persona.
    if (confirmar && !window.confirm(confirmar)) return;
    start(async () => setMsg(await f()));
  };
  const fecha = (d: string | null) => (d ? new Date(d).toLocaleDateString("es-ES", { day: "2-digit", month: "short", year: "numeric" }) : "Nunca");

  return (
    <>
      <tr className={u.activo ? "" : "text-tenue"}>
        <td>
          <span className="font-medium">{u.nombre}</span>{esYo && <span className="ml-2 text-xs text-tenue">(tú)</span>}
          <span className="block text-xs text-tenue">{u.email}</span>
        </td>
        <td>
          <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${u.rol === "ADMIN" ? "bg-tinta text-white" : "bg-niebla text-pizarra"}`}>{u.rol === "ADMIN" ? "Administrador" : "Usuario"}</span>
        </td>
        <td>
          <span className={`text-xs font-semibold ${u.activo ? "text-cobrado" : "text-vencido"}`}>{u.activo ? "Activa" : "Desactivada"}</span>
          {u.bloqueado && <span className="block text-xs text-pendiente">Bloqueada temporalmente</span>}
        </td>
        <td className="text-xs">{fecha(u.creadoEn)}<span className="block text-tenue">Último acceso: {fecha(u.ultimoAcceso)}</span></td>
        <td>
          <div className="flex flex-wrap gap-2 justify-end">
            {u.rol === "ADMIN"
              ? <button disabled={pendiente} onClick={() => hacer(() => cambiarRol(u.id, "USUARIO"), esYo ? "¿Quitarte tu propio permiso de administrador?" : undefined)} className="btn-secundario !px-3 !py-1.5 text-xs">Quitar admin</button>
              : <button disabled={pendiente} onClick={() => hacer(() => cambiarRol(u.id, "ADMIN"), `¿Dar permiso de administrador a ${u.nombre}?`)} className="btn-secundario !px-3 !py-1.5 text-xs">Hacer admin</button>}
            {!esYo && (u.activo
              ? <button disabled={pendiente} onClick={() => hacer(() => cambiarActivo(u.id, false), `¿Desactivar la cuenta de ${u.nombre}? No podrá entrar, pero sus datos se conservan.`)} className="btn-secundario !px-3 !py-1.5 text-xs">Desactivar</button>
              : <button disabled={pendiente} onClick={() => hacer(() => cambiarActivo(u.id, true))} className="btn-secundario !px-3 !py-1.5 text-xs">Reactivar</button>)}
            {!esYo && <button disabled={pendiente} onClick={() => hacer(() => restablecerContrasena(u.id), `¿Generar una contraseña temporal para ${u.nombre}? Su contraseña actual dejará de funcionar.`)} className="btn-secundario !px-3 !py-1.5 text-xs">Contraseña temporal</button>}
          </div>
        </td>
      </tr>
      {msg && (msg.error || msg.ok) && (
        <tr>
          <td colSpan={5} className="!pt-0">
            <p role="status" className={`rounded-md text-sm px-3 py-2 ${msg.error ? "bg-vencido-suave text-vencido" : "bg-cobrado-suave text-cobrado"}`}>
              {msg.error ?? msg.ok}
              {msg.temporal && <code className="ml-2 select-all rounded bg-white px-2 py-0.5 font-mono text-tinta">{msg.temporal}</code>}
            </p>
          </td>
        </tr>
      )}
    </>
  );
}
