import "@fontsource-variable/manrope";
import "@fontsource-variable/bricolage-grotesque";
import "./globals.css";
import Sidebar from "@/components/Sidebar";
import { db } from "@/lib/db";
import { usuarioActual } from "@/lib/auth";

export const metadata = { title: "Faro · Gestión para freelance" };
export const dynamic = "force-dynamic";

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const yo = await usuarioActual();
  // Sin sesión (login y registro): página limpia, sin barra lateral.
  if (!yo) {
    return (
      <html lang="es">
        <body><main className="min-h-screen grid place-items-center px-4 py-10">{children}</main></body>
      </html>
    );
  }
  const sinLeer = await db.notificacion.count({ where: { usuarioId: yo.id, leida: false } });
  return (
    <html lang="es">
      <body>
        <Sidebar sinLeer={sinLeer} nombre={yo.nombre} esAdmin={yo.rol === "ADMIN"} />
        <main className="ml-60 min-h-screen px-10 py-8 max-w-[1280px]">{children}</main>
      </body>
    </html>
  );
}
