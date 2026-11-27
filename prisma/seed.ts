// Datos de ejemplo para probar la app y grabar el vídeo del TFM.
// Ejecuta: npm run setup (o npm run db:reset para empezar de cero)
import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();
const r2 = (n: number) => Math.round(n * 100) / 100;
const hace = (dias: number) => new Date(Date.now() - dias * 86400000);
const dentro = (dias: number) => new Date(Date.now() + dias * 86400000);

async function main() {
  const yaHay = await db.cliente.count();
  if (yaHay > 0) {
    console.log("La base de datos ya tiene datos. Usa `npm run db:reset` para reiniciarla.");
    return;
  }

  await db.ajustes.upsert({
    where: { id: 1 },
    update: {},
    create: {
      id: 1,
      nombre: "Álex Romero García",
      nif: "12345678Z",
      direccion: "Calle de Alcalá 100, 3º B\n28009 Madrid",
      email: "hola@alexromero.dev",
      iban: "ES00 0000 0000 0000 0000 0000",
      tarifaHora: 40,
      retencion70: false,
      rendimientoAnterior: 15000,
      servicios: [
        "Web corporativa en WordPress (hasta 5 páginas): 1.200 €",
        "Tienda online WooCommerce: desde 2.500 €",
        "Landing page: 450 €",
        "Mantenimiento web mensual: 60 €/mes",
        "Automatización de procesos con Make o n8n: 45 €/hora",
        "Formación en herramientas de IA (sesión de 2 h): 180 €",
      ].join("\n"),
    },
  });

  const [trigal, norte, sonrisa, vecinal] = await Promise.all([
    db.cliente.create({ data: { nombre: "Panadería El Trigal S.L.", nif: "B87654323", email: "laura@eltrigal.es", direccion: "Calle Mayor 12\n28032 Madrid" } }),
    db.cliente.create({ data: { nombre: "Estudio Norte Arquitectura", nif: "B11223344", email: "info@estudionorte.es", direccion: "Paseo de la Castellana 45\n28046 Madrid" } }),
    db.cliente.create({ data: { nombre: "Clínica Dental Sonrisa", nif: "B55667786", email: "gerencia@clinicasonrisa.es", direccion: "Av. de Guadalajara 8\n28032 Madrid" } }),
    db.cliente.create({ data: { nombre: "Asociación Vecinal Valdebernardo", nif: "G99887762", email: "junta@avvaldebernardo.org", direccion: "Bulevar José Prat 20\n28032 Madrid" } }),
  ]);

  const pWeb = await db.proyecto.create({
    data: {
      nombre: "Web y pedidos online de El Trigal",
      descripcion: "Web corporativa con carta de productos y formulario de pedidos para recoger en tienda.",
      clienteId: trigal.id,
      fechaLimite: dentro(5),
      tareas: {
        create: [
          { titulo: "Reunión de arranque y briefing", columna: "HECHO", orden: 0 },
          { titulo: "Diseño de la página de inicio", columna: "HECHO", orden: 1 },
          { titulo: "Maquetar carta de productos", columna: "EN_CURSO", orden: 2, fechaLimite: dentro(1) },
          { titulo: "Formulario de pedidos", columna: "PENDIENTE", orden: 3, fechaLimite: dentro(3) },
          { titulo: "Revisión con la clienta", columna: "PENDIENTE", orden: 4, fechaLimite: dentro(5) },
        ],
      },
    },
  });
  const pAuto = await db.proyecto.create({
    data: {
      nombre: "Automatización de citas Clínica Sonrisa",
      descripcion: "Recordatorios automáticos de citas por email y WhatsApp con Make.",
      clienteId: sonrisa.id,
      fechaLimite: dentro(18),
      tareas: {
        create: [
          { titulo: "Mapear el proceso actual de citas", columna: "HECHO", orden: 0 },
          { titulo: "Escenario de Make: alta de cita", columna: "REVISION", orden: 1 },
          { titulo: "Plantillas de mensajes", columna: "EN_CURSO", orden: 2 },
          { titulo: "Pruebas con datos reales", columna: "PENDIENTE", orden: 3 },
        ],
      },
    },
  });
  await db.proyecto.create({
    data: {
      nombre: "Rediseño portfolio Estudio Norte",
      clienteId: norte.id,
      estado: "TERMINADO",
      fechaLimite: hace(40),
      tareas: { create: [{ titulo: "Galería de proyectos", columna: "HECHO" }, { titulo: "Optimización de imágenes", columna: "HECHO" }] },
    },
  });

  const emisor = JSON.stringify({ nombre: "Álex Romero García", nif: "12345678Z", direccion: "Calle de Alcalá 100, 3º B\n28009 Madrid", email: "hola@alexromero.dev", iban: "ES00 0000 0000 0000 0000 0000" });
  const snap = (c: any) => JSON.stringify({ nombre: c.nombre, nif: c.nif, direccion: c.direccion, email: c.email });
  const contador: Record<number, number> = {};

  async function factura(cliente: any, dias: number, lineas: { concepto: string; cantidad: number; precio: number }[], pagadaDias: number | null, proyectoId?: number, irpf = 15) {
    const fecha = hace(dias);
    const anio = fecha.getFullYear();
    contador[anio] = (contador[anio] ?? 0) + 1;
    const base = r2(lineas.reduce((s, l) => s + l.cantidad * l.precio, 0));
    const cuotaIva = r2(base * 0.21);
    const cuotaIrpf = r2((base * irpf) / 100);
    return db.factura.create({
      data: {
        numero: `F${anio}-${String(contador[anio]).padStart(4, "0")}`,
        fecha,
        vencimiento: new Date(fecha.getTime() + 30 * 86400000),
        concepto: lineas[0].concepto,
        iva: 21, irpf, base, cuotaIva, cuotaIrpf, total: r2(base + cuotaIva - cuotaIrpf),
        estado: pagadaDias === null ? "EMITIDA" : "PAGADA",
        pagadaEn: pagadaDias === null ? null : hace(pagadaDias),
        emisorSnapshot: emisor,
        clienteSnapshot: snap(cliente),
        clienteId: cliente.id,
        proyectoId: proyectoId ?? null,
        lineas: { create: lineas },
      },
    });
  }

  // Facturas ordenadas de más antigua a más reciente para que la numeración sea correlativa
  await factura(norte, 230, [{ concepto: "Diseño de portfolio web", cantidad: 1, precio: 1400 }], 210);
  await factura(vecinal, 200, [{ concepto: "Formación en herramientas de IA", cantidad: 2, precio: 180 }], 190, undefined, 0);
  await factura(sonrisa, 170, [{ concepto: "Mantenimiento web", cantidad: 3, precio: 60 }], 160);
  await factura(norte, 140, [{ concepto: "Ampliación galería de proyectos", cantidad: 12, precio: 40 }], 120);
  await factura(trigal, 110, [{ concepto: "Landing page campaña de verano", cantidad: 1, precio: 450 }], 95);
  await factura(sonrisa, 80, [{ concepto: "Mantenimiento web", cantidad: 3, precio: 60 }, { concepto: "Configuración de copias de seguridad", cantidad: 2, precio: 40 }], 70);
  await factura(norte, 60, [{ concepto: "Rediseño portfolio: entrega final", cantidad: 1, precio: 1600 }], 25);
  await factura(trigal, 45, [{ concepto: "Web El Trigal: primer pago (50 %)", cantidad: 1, precio: 750 }], 40, pWeb.id);
  await factura(sonrisa, 38, [{ concepto: "Automatización de citas: análisis", cantidad: 8, precio: 45 }], null, pAuto.id); // vencida
  await factura(vecinal, 12, [{ concepto: "Taller de IA para la junta vecinal", cantidad: 1, precio: 180 }], null, undefined, 0);
  await factura(sonrisa, 6, [{ concepto: "Mantenimiento web", cantidad: 3, precio: 60 }], null);

  // Presupuestos en distintas fases del recorrido
  await db.presupuesto.create({
    data: {
      numero: `P${new Date().getFullYear()}-001`, titulo: "Tienda online para El Trigal", estado: "ENVIADO",
      fecha: hace(9), enviadoEn: hace(9), validoHasta: dentro(21), clienteId: trigal.id, iva: 21, irpf: 15,
      notas: "Plazo estimado: 4 semanas desde la aceptación.",
      lineas: { create: [{ concepto: "Tienda WooCommerce con pasarela de pago", cantidad: 1, precio: 2500 }, { concepto: "Carga inicial de 40 productos", cantidad: 6, precio: 40 }] },
    },
  });
  await db.presupuesto.create({
    data: {
      numero: `P${new Date().getFullYear()}-002`, titulo: "Automatización de facturas para Estudio Norte", estado: "ACEPTADO",
      fecha: hace(4), enviadoEn: hace(4), aceptadoEn: hace(1), validoHasta: dentro(26), clienteId: norte.id, iva: 21, irpf: 15,
      lineas: { create: [{ concepto: "Escenario de Make: lectura de facturas recibidas", cantidad: 10, precio: 45 }, { concepto: "Documentación y formación", cantidad: 1, precio: 180 }] },
    },
  });
  await db.presupuesto.create({
    data: {
      numero: `P${new Date().getFullYear()}-003`, titulo: "Web de la Asociación Vecinal", estado: "BORRADOR",
      fecha: hace(1), validoHasta: dentro(29), clienteId: vecinal.id, iva: 21, irpf: 0,
      lineas: { create: [{ concepto: "Web en WordPress con agenda de actividades", cantidad: 1, precio: 1200 }] },
    },
  });

  // Gastos habituales de un freelance
  const gastos = [
    { dias: 200, proveedor: "Adobe Systems Software Ireland", categoria: "Software y suscripciones", base: 49.58 },
    { dias: 150, proveedor: "PcComponentes", categoria: "Equipos informáticos", base: 742.98 },
    { dias: 120, proveedor: "Make (Celonis)", categoria: "Software y suscripciones", base: 16.53 },
    { dias: 90, proveedor: "Raiola Networks", categoria: "Software y suscripciones", base: 79.0 },
    { dias: 60, proveedor: "Movistar", categoria: "Telefonía e internet", base: 37.19 },
    { dias: 30, proveedor: "Gestoría Vicálvaro", categoria: "Asesoría y gestoría", base: 60.0 },
    { dias: 20, proveedor: "Renfe Viajeros", categoria: "Transporte y viajes", base: 22.73, iva: 10 },
    { dias: 8, proveedor: "Anthropic", categoria: "Software y suscripciones", base: 18.0 },
    // Casos con IVA no deducible o parcial, para ver los avisos y el cálculo correcto
    { dias: 15, proveedor: "Restaurante La Plaza", categoria: "Comidas con clientes", base: 40.91, iva: 10, justificante: "TICKET", pct: 0 },
    { dias: 12, proveedor: "Estación de servicio Repsol", categoria: "Vehículo (combustible y mantenimiento)", base: 49.59, pct: 50 },
  ];
  for (const g of gastos) {
    const iva = g.iva ?? 21;
    await db.gasto.create({
      data: {
        fecha: hace(g.dias), proveedor: g.proveedor, categoria: g.categoria, base: g.base, ivaPct: iva,
        cuotaIva: r2((g.base * iva) / 100), total: r2(g.base * (1 + iva / 100)),
        justificante: (g as any).justificante ?? "FACTURA", pctIvaDeducible: (g as any).pct ?? 100,
      },
    });
  }

  console.log("Datos de demostración creados.");
}

main().finally(() => db.$disconnect());
