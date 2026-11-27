import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { fechaCorta } from "@/lib/format";
import { cerrarSesion } from "@/app/auth-actions";
import { FormCambiarContrasena } from "@/components/FormAuth";

export default async function Cuenta() {
  const yo = await requireUser({ permitirCambio: true });
  const u = await db.usuario.findUniqueOrThrow({ where: { id: yo.id }, select: { creadoEn: true, ultimoAcceso: true } });
  return (
    <div className="max-w-xl space-y-6">
      <h1 className="h1">Tu cuenta</h1>
      {yo.debeCambiarContrasena && (
        <p role="alert" className="rounded-md bg-pendiente-suave text-pendiente text-sm px-4 py-3">
          Estás usando una contraseña temporal. Elige una nueva para seguir usando Faro.
        </p>
      )}
      <section className="panel p-6">
        <dl className="text-sm grid grid-cols-[140px_1fr] gap-y-2">
          <dt className="text-tenue">Nombre</dt><dd>{yo.nombre}</dd>
          <dt className="text-tenue">Email</dt><dd>{yo.email}</dd>
          <dt className="text-tenue">Tipo de cuenta</dt><dd>{yo.rol === "ADMIN" ? "Administrador" : "Usuario"}</dd>
          <dt className="text-tenue">Cuenta creada</dt><dd>{fechaCorta(u.creadoEn)}</dd>
        </dl>
      </section>
      <section className="panel p-6 space-y-4">
        <h2 className="h2">Cambiar contraseña</h2>
        <p className="text-sm text-tenue">Al cambiarla se cierran las sesiones abiertas en otros dispositivos.</p>
        <FormCambiarContrasena temporal={yo.debeCambiarContrasena} />
      </section>
      <form action={cerrarSesion}><button className="btn-secundario">Cerrar sesión</button></form>
    </div>
  );
}
