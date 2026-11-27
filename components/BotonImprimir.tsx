"use client";
import { Download } from "lucide-react";
// Abre el diálogo de impresión del navegador: ahí se elige "Guardar como PDF".
export default function BotonImprimir({ texto = "Imprimir" }: { texto?: string }) {
  return <button onClick={() => window.print()} className="btn-secundario"><Download size={15} />{texto}</button>;
}
