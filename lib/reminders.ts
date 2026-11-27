import { db } from "./db";
import { diasHasta, euros, fechaCorta } from "./format";
import { plazoTrimestre, trimestreEnPlazo } from "./impuestos";
import { resumenFiscal } from "./resumen";

// Crea un aviso solo si no existe ya otro con la misma "clave".
// Es como un sello: cada aviso se pone una vez aunque la revisión se repita.
export async function avisar(n: { usuarioId: number; tipo: string; titulo: string; detalle?: string; enlace?: string; clave: string }) {
  await db.notificacion.upsert({
    where: { usuarioId_clave: { usuarioId: n.usuarioId, clave: n.clave } },
    update: {},
    create: { usuarioId: n.usuarioId, tipo: n.tipo, titulo: n.titulo, detalle: n.detalle ?? "", enlace: n.enlace ?? "", clave: n.clave },
  });
}

// Revisa el estado de facturas, proyectos, tareas y presupuestos y genera avisos.
// Se ejecuta cada vez que se abre el panel principal o la bandeja de avisos.
export async function revisarRecordatorios(usuarioId: number) {
  const hoy = new Date().toISOString().slice(0, 10);

  const facturas = await db.factura.findMany({ where: { usuarioId, estado: "EMITIDA" }, include: { cliente: true } });
  for (const f of facturas) {
    const d = diasHasta(f.vencimiento);
    if (d < 0) {
      await avisar({
        usuarioId,
        tipo: "VENCIDA",
        titulo: `La factura ${f.numero} está vencida`,
        detalle: `${f.cliente.nombre} debe ${euros(f.total)} desde el ${fechaCorta(f.vencimiento)}.`,
        enlace: `/facturas/${f.id}`,
        clave: `vencida-${f.id}-${Math.floor(-d / 7)}`, // un aviso por semana de retraso
      });
    } else if (d <= 3) {
      await avisar({
        usuarioId,
        tipo: "VENCIDA",
        titulo: `La factura ${f.numero} vence en ${d === 0 ? "hoy" : `${d} días`}`,
        detalle: `${f.cliente.nombre} · ${euros(f.total)}`,
        enlace: `/facturas/${f.id}`,
        clave: `por-vencer-${f.id}`,
      });
    }
  }

  const proyectos = await db.proyecto.findMany({
    where: { usuarioId, estado: "ACTIVO", fechaLimite: { not: null } },
    include: { tareas: true },
  });
  for (const p of proyectos) {
    const d = diasHasta(p.fechaLimite!);
    const total = p.tareas.length;
    const hechas = p.tareas.filter((t) => t.columna === "HECHO").length;
    const avance = total ? Math.round((hechas / total) * 100) : 0;
    if (d < 0) {
      await avisar({
        usuarioId,
        tipo: "PROYECTO",
        titulo: `${p.nombre} ha superado su fecha límite`,
        detalle: `Avance: ${avance} % (${hechas} de ${total} tareas).`,
        enlace: `/proyectos/${p.id}`,
        clave: `proyecto-pasado-${p.id}`,
      });
    } else if (d <= 7) {
      await avisar({
        usuarioId,
        tipo: "PROYECTO",
        titulo: `${p.nombre} se entrega en ${d === 0 ? "hoy" : `${d} días`}`,
        detalle: `Avance: ${avance} % (${hechas} de ${total} tareas).`,
        enlace: `/proyectos/${p.id}`,
        clave: `proyecto-semana-${p.id}`,
      });
    }
  }

  const tareas = await db.tarea.findMany({
    where: { columna: { not: "HECHO" }, fechaLimite: { not: null }, proyecto: { usuarioId } },
    include: { proyecto: true },
  });
  for (const t of tareas) {
    const d = diasHasta(t.fechaLimite!);
    if (d <= 1) {
      await avisar({
        usuarioId,
        tipo: "TAREA",
        titulo: d < 0 ? `Tarea atrasada: ${t.titulo}` : `Tarea para ${d === 0 ? "hoy" : "mañana"}: ${t.titulo}`,
        detalle: t.proyecto.nombre,
        enlace: `/proyectos/${t.proyectoId}`,
        clave: `tarea-${t.id}-${d < 0 ? "atrasada" : hoy}`,
      });
    }
  }

  // Plazos de presentación del 303 y el 130 (del 1 al 20 de abril, julio y octubre; del 1 al 30 de enero).
  const enPlazo = trimestreEnPlazo(new Date());
  if (enPlazo) {
    const { anio, t } = enPlazo;
    const { fin } = plazoTrimestre(anio, t);
    const r = (await resumenFiscal(usuarioId, anio, t)).actual;
    const modelos = r.obligado130 ? "303 y 130" : "303";
    const importes = r.obligado130
      ? `IVA (303): ${euros(r.iva303)} · IRPF (130): ${euros(r.pago130)}`
      : `IVA (303): ${euros(r.iva303)}`;
    const quedan = diasHasta(fin);
    await avisar({
        usuarioId,
      tipo: "PLAZO",
      titulo: `Plazo abierto: modelos ${modelos} del ${t}.º trimestre`,
      detalle: `Hasta el ${fechaCorta(fin)}. Estimación orientativa: ${importes}. Revísalo con tu asesor antes de presentar.`,
      enlace: "/",
      clave: `plazo-${anio}-${t}`,
    });
    if (quedan <= 5) {
      await avisar({
        usuarioId,
        tipo: "PLAZO",
        titulo: `Quedan ${quedan === 0 ? "horas" : `${quedan} días`} para presentar los modelos ${modelos}`,
        detalle: `El plazo del ${t}.º trimestre termina el ${fechaCorta(fin)} (si es festivo, pasa al siguiente día hábil).`,
        enlace: "/",
        clave: `plazo-final-${anio}-${t}`,
      });
    }
  }

  const enviados = await db.presupuesto.findMany({ where: { usuarioId, estado: "ENVIADO" }, include: { cliente: true } });
  for (const p of enviados) {
    if (p.enviadoEn && diasHasta(p.enviadoEn) <= -7) {
      await avisar({
        usuarioId,
        tipo: "PRESUPUESTO",
        titulo: `Sin respuesta al presupuesto ${p.numero}`,
        detalle: `Lo enviaste a ${p.cliente.nombre} hace más de una semana. Buen momento para hacer seguimiento.`,
        enlace: `/presupuestos/${p.id}`,
        clave: `seguimiento-${p.id}`,
      });
    }
  }
}
