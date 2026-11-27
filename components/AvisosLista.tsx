import Link from "next/link";
import type { Aviso } from "@/lib/validacionFactura";

// Muestra los avisos de revisión: en rojo los que bloquean, en ámbar los que solo avisan.
export default function AvisosLista({ avisos }: { avisos: Aviso[] }) {
  if (!avisos.length) return null;
  return (
    <ul className="space-y-2" aria-live="polite">
      {avisos.map((a, i) => (
        <li key={i} className={`rounded-md text-sm px-4 py-3 ${a.nivel === "bloquea" ? "bg-vencido-suave text-vencido" : "bg-pendiente-suave text-pendiente"}`}>
          <span className="font-semibold">{a.nivel === "bloquea" ? "Falta: " : "Revisa: "}</span>
          {a.texto}
          {a.enlace && <> <Link href={a.enlace} className="font-semibold underline">{a.enlaceTexto ?? "Ir"}</Link></>}
        </li>
      ))}
    </ul>
  );
}
