"use client";
import { useEffect, useState, useTransition } from "react";
import { moverTarea, borrarTarea } from "@/app/actions";
import { X } from "lucide-react";

const COLUMNAS = [
  { id: "PENDIENTE", titulo: "Por hacer" },
  { id: "EN_CURSO", titulo: "En curso" },
  { id: "REVISION", titulo: "En revisión" },
  { id: "HECHO", titulo: "Hecho" },
];

type Tarea = { id: number; titulo: string; columna: string; fechaLimite: string | null };

export default function Kanban({ tareas: iniciales }: { tareas: Tarea[] }) {
  const [tareas, setTareas] = useState(iniciales);
  const [arrastrando, setArrastrando] = useState<number | null>(null);
  const [sobre, setSobre] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  // Si cambian las tareas en el servidor (por ejemplo, al crear una), se sincroniza.
  useEffect(() => setTareas(iniciales), [iniciales]);

  const mover = (id: number, columna: string) => {
    setTareas((ts) => ts.map((t) => (t.id === id ? { ...t, columna } : t)));
    startTransition(() => moverTarea(id, columna));
  };

  return (
    <div className="grid grid-cols-4 gap-3">
      {COLUMNAS.map((col) => {
        const lista = tareas.filter((t) => t.columna === col.id);
        return (
          <div
            key={col.id}
            onDragOver={(e) => { e.preventDefault(); setSobre(col.id); }}
            onDragLeave={() => setSobre(null)}
            onDrop={() => { if (arrastrando) mover(arrastrando, col.id); setArrastrando(null); setSobre(null); }}
            className={`rounded-lg p-3 min-h-[220px] transition-colors ${sobre === col.id ? "bg-azul-suave" : "bg-niebla"}`}
          >
            <p className="text-sm font-semibold mb-3 flex justify-between">{col.titulo}<span className="text-tenue font-normal">{lista.length}</span></p>
            <div className="space-y-2">
              {lista.map((t) => (
                <div
                  key={t.id}
                  draggable
                  onDragStart={() => setArrastrando(t.id)}
                  className="group bg-white border border-linea rounded-md p-3 text-sm cursor-grab active:cursor-grabbing"
                >
                  <div className="flex gap-2">
                    <p className={`flex-1 ${t.columna === "HECHO" ? "line-through text-tenue" : ""}`}>{t.titulo}</p>
                    <button aria-label="Borrar tarea" onClick={() => { setTareas((ts) => ts.filter((x) => x.id !== t.id)); startTransition(() => borrarTarea(t.id)); }} className="opacity-0 group-hover:opacity-100 text-tenue hover:text-vencido"><X size={14} /></button>
                  </div>
                  {t.fechaLimite && <p className="text-xs text-tenue mt-1">Para el {new Date(t.fechaLimite).toLocaleDateString("es-ES")}</p>}
                  {/* Alternativa al arrastre, útil con teclado o en móvil */}
                  <select aria-label="Mover a columna" value={t.columna} onChange={(e) => mover(t.id, e.target.value)} className="mt-2 w-full text-xs bg-transparent text-tenue outline-none">
                    {COLUMNAS.map((c) => <option key={c.id} value={c.id}>{c.titulo}</option>)}
                  </select>
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
