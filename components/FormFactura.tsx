"use client";
import { useMemo, useState } from "react";
import { crearFacturaDirecta } from "@/app/actions";
import { revisarFactura, hayBloqueos } from "@/lib/validacionFactura";
import AvisosLista from "./AvisosLista";

type Parte = { nombre: string; nif: string; direccion: string };

export default function FormFactura(props: {
  emisor: Parte;
  clientes: (Parte & { id: number })[];
  proyectos: { id: number; nombre: string }[];
  iva: number;
  irpf: number;
}) {
  const [clienteId, setClienteId] = useState(String(props.clientes[0]?.id ?? ""));
  const [iva, setIva] = useState(props.iva);
  const [irpf, setIrpf] = useState(props.irpf);
  const [motivo, setMotivo] = useState("");

  const cliente = props.clientes.find((c) => String(c.id) === clienteId);
  // La revisión se repite cada vez que cambia el cliente, el IVA, la retención o el motivo.
  const avisos = useMemo(
    () => (cliente ? revisarFactura({ emisor: props.emisor, cliente, iva, irpf, motivoExencion: motivo }) : []),
    [cliente, iva, irpf, motivo, props.emisor]
  );
  const bloqueada = !cliente || hayBloqueos(avisos);

  return (
    <form action={crearFacturaDirecta} className="panel p-6 space-y-4">
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="etiqueta" htmlFor="clienteId">Cliente</label>
          <select id="clienteId" name="clienteId" required value={clienteId} onChange={(e) => setClienteId(e.target.value)} className="campo">
            {props.clientes.map((c) => <option key={c.id} value={c.id}>{c.nombre}{!c.nif || !c.direccion ? " (faltan datos)" : ""}</option>)}
          </select>
        </div>
        <div><label className="etiqueta" htmlFor="proyectoId">Proyecto</label>
          <select id="proyectoId" name="proyectoId" className="campo"><option value="">Ninguno</option>{props.proyectos.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}</select></div>
        <div className="col-span-2"><label className="etiqueta" htmlFor="concepto">Concepto general</label><input id="concepto" name="concepto" className="campo" /></div>
      </div>
      <fieldset className="space-y-2">
        <legend className="etiqueta">Líneas (deja vacías las que no uses)</legend>
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="grid grid-cols-[1fr_100px_130px] gap-2">
            <input name="concepto" aria-label={`Concepto línea ${i + 1}`} placeholder="Concepto" className="campo" />
            <input name="cantidad" aria-label={`Cantidad línea ${i + 1}`} placeholder="Cant." defaultValue={i === 0 ? 1 : ""} className="campo text-right" />
            <input name="precio" aria-label={`Precio línea ${i + 1}`} placeholder="Precio" className="campo text-right" />
          </div>
        ))}
      </fieldset>
      <div className="grid grid-cols-2 gap-4">
        <div><label className="etiqueta" htmlFor="iva">IVA %</label><input id="iva" name="iva" type="number" step="any" value={iva} onChange={(e) => setIva(Number(e.target.value))} className="campo" /></div>
        <div><label className="etiqueta" htmlFor="irpf">Retención IRPF %</label><input id="irpf" name="irpf" type="number" step="any" value={irpf} onChange={(e) => setIrpf(Number(e.target.value))} className="campo" /></div>
        {iva === 0 && (
          <div className="col-span-2">
            <label className="etiqueta" htmlFor="motivoExencion">Motivo de la exención de IVA (obligatorio)</label>
            <input id="motivoExencion" name="motivoExencion" value={motivo} onChange={(e) => setMotivo(e.target.value)} className="campo" placeholder="Ejemplo: Operación exenta de IVA según el artículo 20 de la Ley 37/1992" />
          </div>
        )}
      </div>
      <AvisosLista avisos={avisos} />
      <p className="text-xs text-tenue">Al emitirla recibe el siguiente número correlativo y ya no se puede editar. Para corregirla habría que emitir una factura rectificativa.</p>
      <button className="btn-primario" disabled={bloqueada}>{bloqueada ? "Completa lo que falta para emitir" : "Emitir factura"}</button>
    </form>
  );
}
