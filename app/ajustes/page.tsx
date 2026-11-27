import { requireUser } from "@/lib/auth";
import { getAjustes } from "@/lib/db";
import { guardarAjustes } from "@/app/actions";
import AvisoNif from "@/components/AvisoNif";

export default async function Ajustes() {
  const yo = await requireUser();
  const a = await getAjustes(yo.id);
  const campo = (name: string, label: string, valor: any, extra: any = {}) => (
    <div><label className="etiqueta" htmlFor={name}>{label}</label><input id={name} name={name} defaultValue={valor} className="campo" {...extra} /></div>
  );
  return (
    <div className="max-w-3xl space-y-6">
      <h1 className="h1">Ajustes</h1>
      <form action={guardarAjustes} className="space-y-6">
        <section className="panel p-6 space-y-4">
          <h2 className="h2">Tus datos fiscales</h2>
          <p className="text-sm text-tenue">Aparecen en todas tus facturas y presupuestos.</p>
          <div className="grid grid-cols-2 gap-4">
            {campo("nombre", "Nombre y apellidos", a.nombre)}
            <div>{campo("nif", "NIF", a.nif)}<AvisoNif nif={a.nif} /></div>
            <div className="col-span-2"><label className="etiqueta" htmlFor="direccion">Dirección fiscal</label><textarea id="direccion" name="direccion" rows={2} defaultValue={a.direccion} className="campo" /></div>
            {campo("email", "Email", a.email, { type: "email" })}
            {campo("iban", "IBAN para cobros", a.iban)}
          </div>
        </section>
        <section className="panel p-6 space-y-4">
          <h2 className="h2">Facturación</h2>
          <div className="grid grid-cols-3 gap-4">
            {campo("serieFactura", "Serie de facturas", a.serieFactura)}
            {campo("ivaPorDefecto", "IVA por defecto %", a.ivaPorDefecto, { type: "number", step: "any" })}
            {campo("irpfPorDefecto", "Retención IRPF %", a.irpfPorDefecto, { type: "number", step: "any" })}
            {campo("diasVencimiento", "Días para pagar", a.diasVencimiento, { type: "number" })}
          </div>
          <p className="text-xs text-tenue">La retención general es del 15 %; durante el año de alta y los dos siguientes puedes aplicar el 7 %. Si facturas a particulares, no se aplica retención.</p>
        </section>
        <section className="panel p-6 space-y-4">
          <h2 className="h2">Tu situación fiscal</h2>
          <p className="text-sm text-tenue">Sirve para afinar la estimación del modelo 130 (pago fraccionado del IRPF) en el panel.</p>
          <label className="flex items-start gap-3 text-sm">
            <input type="checkbox" name="retencion70" defaultChecked={a.retencion70} className="mt-1 h-4 w-4 accent-azul" />
            <span>
              El año pasado, al menos el 70 % de mis ingresos de la actividad tuvieron retención de IRPF.
              <span className="block text-xs text-tenue">Si es tu caso y tu actividad es profesional, no estás obligado a presentar el modelo 130. Si empezaste este año, se mira el primer trimestre.</span>
            </span>
          </label>
          <div className="w-64">
            {campo("rendimientoAnterior", "Rendimiento neto del año anterior (€)", a.rendimientoAnterior ?? "", { type: "number", step: "any", placeholder: "Sin indicar" })}
          </div>
          <p className="text-xs text-tenue">Si fue de 12.000 € o menos, el modelo 130 permite restar entre 25 y 100 € por trimestre (casilla 13). Si empezaste este año, pon 0. Si lo dejas vacío, no se aplica.</p>
        </section>
        <section className="panel p-6 space-y-4">
          <h2 className="h2">Tarifas para la IA</h2>
          <p className="text-sm text-tenue">El generador de presupuestos usa esta información para proponer precios coherentes con los tuyos.</p>
          <div className="w-48">{campo("tarifaHora", "Tarifa por hora (€)", a.tarifaHora, { type: "number", step: "any" })}</div>
          <div><label className="etiqueta" htmlFor="servicios">Catálogo de servicios y precios</label>
            <textarea id="servicios" name="servicios" rows={7} defaultValue={a.servicios} className="campo" placeholder={"Web corporativa (hasta 5 páginas): 1.200 €\nTienda online WooCommerce: desde 2.500 €\nMantenimiento mensual: 60 €/mes\nAutomatización con Make o n8n: 45 €/hora"} /></div>
        </section>
        <button className="btn-primario">Guardar ajustes</button>
      </form>
    </div>
  );
}
