"use client";
import { useState, useTransition } from "react";
import { ScanLine, Upload } from "lucide-react";
import { analizarTicket, guardarGasto } from "@/app/actions";
import { CATEGORIAS_GASTO, pctIvaSugerido, explicacionIva } from "@/lib/fiscal";
import { plazoTrimestre, trimestreDe } from "@/lib/impuestos";

type Datos = Record<string, any>;

export default function LectorTicket({ proyectos }: { proyectos: { id: number; nombre: string }[] }) {
  const [leyendo, startLeer] = useTransition();
  const [error, setError] = useState("");
  const [vista, setVista] = useState<string | null>(null);
  const [res, setRes] = useState<{ runId: number | null; datos: Datos; archivo: string } | null>(null);
  const [clave, setClave] = useState(0); // fuerza a recrear el formulario con los nuevos valores

  const subir = (archivo: File) => {
    setError("");
    setRes(null);
    setVista(archivo.type.startsWith("image/") ? URL.createObjectURL(archivo) : null);
    const fd = new FormData();
    fd.append("archivo", archivo);
    startLeer(async () => {
      const r = await analizarTicket(fd);
      if ("error" in r) { setError(r.error); return; }
      setRes(r);
      setClave((k) => k + 1);
    });
  };

  const manual = () => {
    setRes({ runId: null, datos: { fecha: new Date().toISOString().slice(0, 10), ivaPct: 21, deducible: true, categoria: "Otros", justificante: "FACTURA", pctIvaDeducible: 100 }, archivo: "" });
    setClave((k) => k + 1);
  };
  const cerrar = () => { setRes(null); setVista(null); };

  return (
    <section className="panel p-5 space-y-4 sticky top-8">
      <h2 className="h2 flex items-center gap-2"><ScanLine size={18} className="text-azul" />Registrar gasto</h2>
      <label
        className="flex flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-linea bg-niebla/60 p-6 text-center cursor-pointer hover:border-azul focus-within:border-azul"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => { e.preventDefault(); const f = e.dataTransfer.files?.[0]; if (f) subir(f); }}
      >
        <Upload size={22} className="text-tenue" />
        <span className="text-sm font-semibold">{leyendo ? "Leyendo el ticket…" : "Sube una foto o PDF del ticket"}</span>
        <span className="text-xs text-tenue">La IA rellena los datos y tú los revisas</span>
        <input type="file" accept="image/*,application/pdf" className="sr-only" onChange={(e) => e.target.files?.[0] && subir(e.target.files[0])} disabled={leyendo} />
      </label>
      {!res && !leyendo && <button onClick={manual} className="text-sm text-azul font-semibold">O introducirlo a mano</button>}
      {error && <p role="alert" className="rounded-md bg-vencido-suave text-vencido text-sm px-3 py-2">{error}</p>}
      {vista && <img src={vista} alt="Vista previa del ticket" className="max-h-48 mx-auto rounded border border-linea" />}
      {res && <FormGasto key={clave} res={res} proyectos={proyectos} alTerminar={cerrar} />}
    </section>
  );
}

function FormGasto({ res, proyectos, alTerminar }: { res: { runId: number | null; datos: Datos; archivo: string }; proyectos: { id: number; nombre: string }[]; alTerminar: () => void }) {
  const d = res.datos;
  const [guardando, startGuardar] = useTransition();
  const [fecha, setFecha] = useState<string>(d.fecha ?? "");
  const [categoria, setCategoria] = useState<string>(CATEGORIAS_GASTO.includes(d.categoria) ? d.categoria : "Otros");
  const [justificante, setJustificante] = useState<string>(d.justificante === "TICKET" ? "TICKET" : "FACTURA");
  const [pct, setPct] = useState<number>(typeof d.pctIvaDeducible === "number" ? d.pctIvaDeducible : pctIvaSugerido(d.justificante, d.categoria));
  const [deducible, setDeducible] = useState<boolean>(d.deducible !== false);

  // Al cambiar el justificante o la categoría, se propone el porcentaje de IVA deducible habitual.
  const cambiarJustificante = (v: string) => { setJustificante(v); setPct(pctIvaSugerido(v, categoria)); };
  const cambiarCategoria = (v: string) => { setCategoria(v); setPct(pctIvaSugerido(justificante, v)); };

  const explicacion = deducible ? explicacionIva(justificante, categoria, pct) : "";
  const confianza = d.confianza;

  // ¿El gasto es de un trimestre cuyo plazo de presentación ya terminó?
  let avisoFecha = "";
  if (fecha) {
    const f = new Date(fecha + "T00:00:00");
    const t = trimestreDe(f);
    const { fin } = plazoTrimestre(f.getFullYear(), t);
    if (fin < new Date(new Date().toDateString()))
      avisoFecha = `Este gasto es del ${t}.º trimestre de ${f.getFullYear()}, cuyo plazo terminó el ${fin.toLocaleDateString("es-ES")}. No aparecerá en las declaraciones ya presentadas: consulta con tu asesor cómo incluirlo.`;
  }

  return (
    <form action={(fd) => startGuardar(async () => { await guardarGasto(fd); alTerminar(); })} className="space-y-3">
      {typeof confianza === "number" && (
        <p className={`text-sm rounded-md px-3 py-2 ${confianza >= 0.8 ? "bg-cobrado-suave text-cobrado" : "bg-pendiente-suave text-pendiente"}`}>
          {confianza >= 0.8 ? "Lectura clara. Revisa y guarda." : "La IA no está segura de algunos datos. Compáralos con el ticket."} (confianza {Math.round(confianza * 100)} %)
        </p>
      )}
      <input type="hidden" name="aiRunId" value={res.runId ?? ""} />
      <input type="hidden" name="archivo" value={res.archivo} />
      <div className="grid grid-cols-2 gap-3">
        <div className="col-span-2"><label className="etiqueta" htmlFor="proveedor">Proveedor</label><input id="proveedor" name="proveedor" defaultValue={d.proveedor} required className="campo" /></div>
        <div><label className="etiqueta" htmlFor="nifProveedor">NIF proveedor</label><input id="nifProveedor" name="nifProveedor" defaultValue={d.nifProveedor} className="campo" /></div>
        <div><label className="etiqueta" htmlFor="fecha">Fecha</label><input id="fecha" name="fecha" type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} required className="campo" /></div>
        {avisoFecha && <p className="col-span-2 rounded-md bg-pendiente-suave text-pendiente text-xs px-3 py-2">{avisoFecha}</p>}
        <div className="col-span-2"><label className="etiqueta" htmlFor="concepto">Concepto</label><input id="concepto" name="concepto" defaultValue={d.concepto} className="campo" /></div>
        <div className="col-span-2"><label className="etiqueta" htmlFor="categoria">Categoría</label>
          <select id="categoria" name="categoria" value={categoria} onChange={(e) => cambiarCategoria(e.target.value)} className="campo">{CATEGORIAS_GASTO.map((c) => <option key={c}>{c}</option>)}</select></div>
        <div><label className="etiqueta" htmlFor="base">Base imponible</label><input id="base" name="base" defaultValue={d.base} required className="campo text-right" /></div>
        <div><label className="etiqueta" htmlFor="ivaPct">IVA %</label><input id="ivaPct" name="ivaPct" defaultValue={d.ivaPct} className="campo text-right" /></div>
        <div><label className="etiqueta" htmlFor="cuotaIva">Cuota IVA</label><input id="cuotaIva" name="cuotaIva" defaultValue={d.cuotaIva} className="campo text-right" /></div>
        <div><label className="etiqueta" htmlFor="total">Total</label><input id="total" name="total" defaultValue={d.total} className="campo text-right" /></div>
        <div className="col-span-2"><label className="etiqueta" htmlFor="justificante">Justificante</label>
          <select id="justificante" name="justificante" value={justificante} onChange={(e) => cambiarJustificante(e.target.value)} className="campo">
            <option value="FACTURA">Factura completa (con tu nombre y NIF)</option>
            <option value="TICKET">Ticket o factura simplificada sin tus datos</option>
          </select></div>
        <div className="col-span-2"><label className="etiqueta" htmlFor="pctIvaDeducible">IVA deducible</label>
          <select id="pctIvaDeducible" name="pctIvaDeducible" value={pct} onChange={(e) => setPct(Number(e.target.value))} className="campo" disabled={!deducible}>
            <option value={100}>Todo (100 %)</option>
            <option value={50}>La mitad (50 %, vehículo turismo)</option>
            <option value={0}>Nada (0 %)</option>
          </select>
          {!deducible && <input type="hidden" name="pctIvaDeducible" value={0} />}
        </div>
        {explicacion && <p className="col-span-2 rounded-md bg-pendiente-suave text-pendiente text-xs px-3 py-2">{explicacion}</p>}
        <div className="col-span-2"><label className="etiqueta" htmlFor="proyectoId">Imputar a proyecto</label>
          <select id="proyectoId" name="proyectoId" className="campo"><option value="">Ninguno</option>{proyectos.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}</select></div>
        <label className="col-span-2 flex items-center gap-2 text-sm"><input type="checkbox" name="deducible" checked={deducible} onChange={(e) => setDeducible(e.target.checked)} className="h-4 w-4 accent-azul" />Gasto deducible de la actividad (IRPF)</label>
      </div>
      <div className="flex gap-2">
        <button type="button" onClick={alTerminar} className="btn-secundario flex-1">Descartar</button>
        <button disabled={guardando} className="btn-primario flex-1">{guardando ? "Guardando…" : "Guardar gasto"}</button>
      </div>
    </form>
  );
}
