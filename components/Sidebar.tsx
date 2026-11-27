"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, FolderKanban, FileText, Receipt, ScanLine, Users, Bell, Settings, Sparkles, ShieldCheck, CircleUser, LogOut } from "lucide-react";
import { cerrarSesion } from "@/app/auth-actions";

const enlaces = [
  { href: "/", texto: "Panel", icono: LayoutDashboard },
  { href: "/proyectos", texto: "Proyectos", icono: FolderKanban },
  { href: "/presupuestos", texto: "Presupuestos", icono: FileText },
  { href: "/facturas", texto: "Facturas", icono: Receipt },
  { href: "/gastos", texto: "Gastos", icono: ScanLine },
  { href: "/clientes", texto: "Clientes", icono: Users },
];

export default function Sidebar({ sinLeer, nombre, esAdmin }: { sinLeer: number; nombre: string; esAdmin: boolean }) {
  const ruta = usePathname();
  const activo = (href: string) => (href === "/" ? ruta === "/" : ruta.startsWith(href));
  const item = (href: string, texto: string, Icono: any, extra?: React.ReactNode) => (
    <Link
      key={href}
      href={href}
      className={`flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors ${
        activo(href) ? "bg-white/10 text-white font-semibold" : "text-white/65 hover:text-white hover:bg-white/5"
      }`}
    >
      <Icono size={17} strokeWidth={1.8} />
      <span className="flex-1">{texto}</span>
      {extra}
    </Link>
  );

  return (
    <aside className="fixed inset-y-0 left-0 w-60 bg-tinta flex flex-col px-3 py-5">
      <Link href="/" className="px-3 mb-8 flex items-baseline gap-2">
        <span className="font-display text-2xl font-bold text-white tracking-tight">faro</span>
        <span className="text-xs text-white/45">para freelance</span>
      </Link>
      <nav className="flex flex-col gap-1">{enlaces.map((e) => item(e.href, e.texto, e.icono))}</nav>
      <div className="mt-auto flex flex-col gap-1">
        {item(
          "/notificaciones",
          "Avisos",
          Bell,
          sinLeer > 0 ? (
            <span className="rounded-full bg-pendiente text-white text-xs font-bold px-2 py-0.5">{sinLeer}</span>
          ) : null
        )}
        {item("/ia", "Registro de IA", Sparkles)}
        {item("/ajustes", "Ajustes", Settings)}
        {esAdmin && item("/admin", "Administración", ShieldCheck)}
        <div className="mt-3 border-t border-white/10 pt-3">
          {item("/cuenta", nombre, CircleUser)}
          <form action={cerrarSesion}>
            <button className="w-full flex items-center gap-3 rounded-md px-3 py-2 text-sm text-white/65 hover:text-white hover:bg-white/5">
              <LogOut size={17} strokeWidth={1.8} />Cerrar sesión
            </button>
          </form>
        </div>
      </div>
    </aside>
  );
}
