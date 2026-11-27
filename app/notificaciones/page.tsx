import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { revisarRecordatorios } from "@/lib/reminders";
import { marcarTodasLeidas } from "@/app/actions";
import { BadgeEuro, AlarmClock, FolderKanban, ListTodo, FileText, Landmark } from "lucide-react";

const ICONOS: Record<string, any> = { PLAZO: Landmark, PAGO: BadgeEuro, VENCIDA: AlarmClock, PROYECTO: FolderKanban, TAREA: ListTodo, PRESUPUESTO: FileText };
const COLOR: Record<string, string> = { PLAZO: "text-pendiente bg-pendiente-suave", PAGO: "text-cobrado bg-cobrado-suave", VENCIDA: "text-vencido bg-vencido-suave", PROYECTO: "text-azul bg-azul-suave", TAREA: "text-pendiente bg-pendiente-suave", PRESUPUESTO: "text-pizarra bg-niebla" };

export default async function Notificaciones() {
  const yo = await requireUser();
  await revisarRecordatorios(yo.id);
  const avisos = await db.notificacion.findMany({ where: { usuarioId: yo.id }, orderBy: { creadaEn: "desc" }, take: 100 });
  return (
    <div className="max-w-3xl space-y-6">
      <div className="flex justify-between items-end">
        <h1 className="h1">Avisos</h1>
        <form action={marcarTodasLeidas}><button className="btn-secundario">Marcar todo como leído</button></form>
      </div>
      <p className="text-sm text-tenue">Faro revisa tus facturas, proyectos, tareas y presupuestos cada vez que abres el panel y te avisa de lo que necesita atención.</p>
      {avisos.length === 0 ? <p className="panel p-6 text-sm text-tenue">No hay avisos. Todo está al día.</p> : (
        <ul className="panel divide-y divide-linea">
          {avisos.map((a) => {
            const Icono = ICONOS[a.tipo] ?? FileText;
            return (
              <li key={a.id}>
                <Link href={a.enlace || "#"} className={`flex gap-4 p-4 hover:bg-niebla/60 ${a.leida ? "opacity-60" : ""}`}>
                  <span className={`h-9 w-9 shrink-0 rounded-full grid place-items-center ${COLOR[a.tipo]}`}><Icono size={17} /></span>
                  <span className="flex-1 text-sm">
                    <span className="font-semibold">{a.titulo}</span>
                    <span className="block text-tenue">{a.detalle}</span>
                  </span>
                  <span className="text-xs text-tenue whitespace-nowrap">{a.creadaEn.toLocaleDateString("es-ES")}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
