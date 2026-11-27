"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Sparkles, Plus, Trash2 } from "lucide-react";
import { proponerPresupuestoIA, guardarPresupuesto } from "@/app/actions";

type Linea = { concepto: string; cantidad: number; precio: number };
const eur = (n: number) => new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR" }).format(n || 0);

export default function EditorPresupuesto(props: {
  clientes: { id: number; nombre: string; email: string }[];
  proyectos: { id: number; nombre: string }[];
  iva: number;
  irpf: number;
  hayCatalogo: boolean;
}) {
  const router = useRouter();
  const [mensaje, setMensaje] = useState("");
  const [pensando, startIA] = useTransition();
  const [guardando, startGuardar] = useTransition();
  const [error, setError] = useState("");
  const [aiRunId, setAiRunId] = useState<number | null>(null);
  const [supuestos, setSupuestos] = useState("");

  const [titulo, setTitulo] = useState("");
  const [clienteId, setClienteId] = useState<string>("");
  const [nuevo, setNuevo] = useState({ nombre: "", email: "", nif: "" });
  const [proyectoId, setProyectoId] = useState<string>("");
  const [iva, setIva] = useState(props.iva);
  const [irpf, setIrpf] = useState(props.irpf);
  const [validez, setValidez] = useState(30);
  const [notas, setNotas] = useState("");
  const [lineas, setLineas] = useState<Linea[]>([{ concepto: "", cantidad: 1, precio: 0 }]);

  const base = lineas.reduce((s, l) => s + (Number(l.cantidad) || 0) * (Number(l.precio) || 0), 0);
  const cuotaIva = (base * iva) / 100;
  const cuotaIrpf = (base * irpf) / 100;

  const proponer = () =>
    startIA(async () => {
      setError("");
      try {
        const r = await proponerPresupuestoIA(mensaje);
        if ("error" in r) throw new Error(r.error);
        const { runId, datos } = r;
        setAiRunId(runId);
        setTitulo(datos.titulo ?? "");
        setLineas((datos.lineas ?? []).map((l: any) => ({ concepto: l.concepto, cantidad: Number(l.cantidad) || 1, precio: Number(l.precio) || 0 })));
        setSupuestos(datos.supuestos ?? "");
        if (datos.plazoDias) setNotas(`Plazo estimado de entrega: ${datos.plazoDias} días desde la aceptación.`);
        // Si el cliente ya existe, se selecciona; si no, se rellena como nuevo.
        const existente = props.clientes.find(
          (c) => (datos.emailCliente && c.email.toLowerCase() === String(datos.emailCliente).toLowerCase()) ||
                 (datos.nombreCliente && c.nombre.toLowerCase() === String(datos.nombreCliente).toLowerCase())
        );
        if (existente) setClienteId(String(existente.id));
        else if (datos.nombreCliente) { setClienteId(""); setNuevo({ nombre: datos.nombreCliente, email: datos.emailCliente ?? "", nif: "" }); }
      } catch (e: any) {
        setError(e?.message ?? "No se pudo generar la propuesta.");
      }
    });

  const guardar = () =>
    startGuardar(async () => {
      setError("");
      try {
        const r = await guardarPresupuesto({
          titulo, clienteId: clienteId ? Number(clienteId) : null, clienteNuevo: clienteId ? undefined : nuevo,
          proyectoId: proyectoId ? Number(proyectoId) : null, iva, irpf, validezDias: validez, notas, lineas, aiRunId,
        });
        if ("error" in r) throw new Error(r.error);
        router.push(`/presupuestos/${r.id}`);
      } catch (e: any) {
        setError(e?.message ?? "No se pudo guardar.");
      }
    });

  const cambiarLinea = (i: number, campo: keyof Linea, valor: string) =>
    setLineas((ls) => ls.map((l, j) => (j === i ? { ...l, [campo]: campo === "concepto" ? valor : Number(valor.replace(",", ".")) } : l)));

  return (
    <div className="grid grid-cols-[380px_1fr] gap-6 items-start">
      {/* Panel de IA */}
      <section className="panel p-5 space-y-3 sticky top-8 bg-azul-suave/40">
        <h2 className="h2 flex items-center gap-2"><Sparkles size={18} className="text-azul" />Preparar con IA</h2>
        <p className="text-sm text-pizarra">Pega el email o la petición del cliente. La IA propone partidas y precios a partir de tu tarifa y tu catálogo, y tú lo revisas todo antes de guardar.</p>
        {!props.hayCatalogo && (
          <p className="text-xs text-pendiente">Consejo: añade tus servicios y precios en <Link href="/ajustes" className="underline">Ajustes</Link> para que las propuestas se ajusten a tus tarifas reales.</p>
        )}
        <textarea value={mensaje} onChange={(e) => setMensaje(e.target.value)} rows={10} className="campo" placeholder="Hola, soy Laura de Panadería El Trigal. Queremos una web sencilla con carta de productos y un formulario de pedidos…" aria-label="Mensaje del cliente" />
        <button onClick={proponer} disabled={pensando || mensaje.trim().length < 20} className="btn-primario w-full">
          {pensando ? "Preparando propuesta…" : "Proponer presupuesto"}
        </button>
        {supuestos && (
          <div className="rounded-md bg-white border border-linea p-3 text-sm">
            <p className="font-semibold mb-1">Qué ha dado por hecho la IA</p>
            <p className="text-pizarra whitespace-pre-line">{supuestos}</p>
          </div>
        )}
      </section>

      {/* Documento editable */}
      <section className="panel p-6 space-y-5">
        <div className="grid grid-cols-2 gap-4">
          <div className="col-span-2"><label className="etiqueta" htmlFor="titulo">Título</label><input id="titulo" value={titulo} onChange={(e) => setTitulo(e.target.value)} className="campo" placeholder="Diseño y desarrollo de web corporativa" /></div>
          <div>
            <label className="etiqueta" htmlFor="cliente">Cliente</label>
            <select id="cliente" value={clienteId} onChange={(e) => setClienteId(e.target.value)} className="campo">
              <option value="">Cliente nuevo…</option>
              {props.clientes.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
            </select>
          </div>
          <div>
            <label className="etiqueta" htmlFor="proyecto">Proyecto (opcional)</label>
            <select id="proyecto" value={proyectoId} onChange={(e) => setProyectoId(e.target.value)} className="campo">
              <option value="">Se creará al aceptarlo</option>
              {props.proyectos.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
            </select>
          </div>
          {!clienteId && (
            <div className="col-span-2 grid grid-cols-3 gap-3 rounded-md bg-niebla p-3">
              <input aria-label="Nombre del cliente nuevo" placeholder="Nombre" value={nuevo.nombre} onChange={(e) => setNuevo({ ...nuevo, nombre: e.target.value })} className="campo" />
              <input aria-label="Email del cliente nuevo" placeholder="Email" value={nuevo.email} onChange={(e) => setNuevo({ ...nuevo, email: e.target.value })} className="campo" />
              <input aria-label="NIF del cliente nuevo" placeholder="NIF/CIF" value={nuevo.nif} onChange={(e) => setNuevo({ ...nuevo, nif: e.target.value })} className="campo" />
            </div>
          )}
        </div>

        <table className="tabla">
          <thead><tr><th>Concepto</th><th className="w-24 num">Cantidad</th><th className="w-32 num">Precio</th><th className="w-32 num">Importe</th><th className="w-10" /></tr></thead>
          <tbody>
            {lineas.map((l, i) => (
              <tr key={i}>
                <td className="!px-1"><input aria-label="Concepto" value={l.concepto} onChange={(e) => cambiarLinea(i, "concepto", e.target.value)} className="campo" /></td>
                <td className="!px-1"><input aria-label="Cantidad" inputMode="decimal" value={l.cantidad} onChange={(e) => cambiarLinea(i, "cantidad", e.target.value)} className="campo text-right" /></td>
                <td className="!px-1"><input aria-label="Precio" inputMode="decimal" value={l.precio} onChange={(e) => cambiarLinea(i, "precio", e.target.value)} className="campo text-right" /></td>
                <td className="num">{eur(l.cantidad * l.precio)}</td>
                <td className="!px-1"><button aria-label="Quitar partida" onClick={() => setLineas((ls) => ls.filter((_, j) => j !== i))} className="text-tenue hover:text-vencido p-2"><Trash2 size={15} /></button></td>
              </tr>
            ))}
          </tbody>
        </table>
        <button onClick={() => setLineas([...lineas, { concepto: "", cantidad: 1, precio: 0 }])} className="btn-secundario"><Plus size={15} />Añadir partida</button>

        <div className="grid grid-cols-[1fr_280px] gap-6 pt-2">
          <div className="grid grid-cols-3 gap-3 content-start">
            <div><label className="etiqueta" htmlFor="iva">IVA %</label><input id="iva" type="number" value={iva} onChange={(e) => setIva(Number(e.target.value))} className="campo" /></div>
            <div><label className="etiqueta" htmlFor="irpf">Retención IRPF %</label><input id="irpf" type="number" value={irpf} onChange={(e) => setIrpf(Number(e.target.value))} className="campo" /></div>
            <div><label className="etiqueta" htmlFor="validez">Validez (días)</label><input id="validez" type="number" value={validez} onChange={(e) => setValidez(Number(e.target.value))} className="campo" /></div>
            <div className="col-span-3"><label className="etiqueta" htmlFor="notas">Condiciones y notas</label><textarea id="notas" rows={3} value={notas} onChange={(e) => setNotas(e.target.value)} className="campo" /></div>
          </div>
          <dl className="text-sm space-y-2 bg-niebla rounded-md p-4 self-start">
            <div className="flex justify-between"><dt>Base imponible</dt><dd className="tabular-nums">{eur(base)}</dd></div>
            <div className="flex justify-between"><dt>IVA ({iva} %)</dt><dd className="tabular-nums">{eur(cuotaIva)}</dd></div>
            <div className="flex justify-between"><dt>Retención IRPF ({irpf} %)</dt><dd className="tabular-nums">−{eur(cuotaIrpf)}</dd></div>
            <div className="flex justify-between border-t border-linea pt-2 font-semibold text-base"><dt>Total</dt><dd className="tabular-nums">{eur(base + cuotaIva - cuotaIrpf)}</dd></div>
          </dl>
        </div>

        {error && <p role="alert" className="rounded-md bg-vencido-suave text-vencido text-sm px-3 py-2">{error}</p>}
        <div className="flex justify-end"><button onClick={guardar} disabled={guardando} className="btn-primario">{guardando ? "Guardando…" : "Guardar presupuesto"}</button></div>
      </section>
    </div>
  );
}
