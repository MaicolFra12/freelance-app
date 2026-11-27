import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import FilaUsuario from "@/components/FilaUsuario";

export default async function Admin() {
  const yo = await requireAdmin();
  // Solo datos de la cuenta: nada de facturas, clientes ni gastos de nadie.
  const [usuarios, registro] = await Promise.all([
    db.usuario.findMany({
      orderBy: { creadoEn: "asc" },
      select: { id: true, nombre: true, email: true, rol: true, activo: true, creadoEn: true, ultimoAcceso: true, bloqueadoHasta: true },
    }),
    db.registroAdmin.findMany({ orderBy: { creadoEn: "desc" }, take: 30 }),
  ]);
  const nombres = new Map(usuarios.map((u) => [u.id, u.nombre]));
  const admins = usuarios.filter((u) => u.rol === "ADMIN" && u.activo).length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="h1">Administración</h1>
        <p className="text-sm text-tenue mt-1 max-w-prose">
          Gestiona las cuentas de Faro: quién puede entrar y quién es administrador. Por privacidad, desde aquí no se pueden ver los datos de negocio de ningún usuario.
        </p>
      </div>
      <section className="grid grid-cols-3 gap-4">
        <div className="panel p-4"><p className="text-sm text-tenue">Cuentas</p><p className="text-2xl font-semibold tabular-nums">{usuarios.length}</p></div>
        <div className="panel p-4"><p className="text-sm text-tenue">Activas</p><p className="text-2xl font-semibold tabular-nums">{usuarios.filter((u) => u.activo).length}</p></div>
        <div className="panel p-4"><p className="text-sm text-tenue">Administradores</p><p className="text-2xl font-semibold tabular-nums">{admins}</p></div>
      </section>
      <section className="panel overflow-hidden">
        <table className="tabla">
          <thead><tr><th>Usuario</th><th>Permiso</th><th>Estado</th><th>Alta</th><th className="text-right">Acciones</th></tr></thead>
          <tbody>
            {usuarios.map((u) => (
              <FilaUsuario
                key={u.id}
                esYo={u.id === yo.id}
                u={{
                  id: u.id, nombre: u.nombre, email: u.email, rol: u.rol, activo: u.activo,
                  creadoEn: u.creadoEn.toISOString(), ultimoAcceso: u.ultimoAcceso?.toISOString() ?? null,
                  bloqueado: !!u.bloqueadoHasta && u.bloqueadoHasta > new Date(),
                }}
              />
            ))}
          </tbody>
        </table>
      </section>
      <section className="panel p-6">
        <h2 className="h2 mb-3">Registro de acciones</h2>
        {registro.length === 0 ? <p className="text-sm text-tenue">Todavía no hay acciones de administración.</p> : (
          <ul className="text-sm divide-y divide-linea">
            {registro.map((r) => (
              <li key={r.id} className="py-2 flex justify-between gap-4">
                <span><span className="font-medium">{nombres.get(r.adminId) ?? "Administrador"}</span> · {r.accion}{r.detalle && <span className="text-tenue"> · {r.detalle}</span>}</span>
                <span className="text-xs text-tenue whitespace-nowrap">{r.creadoEn.toLocaleString("es-ES", { dateStyle: "short", timeStyle: "short" })}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
