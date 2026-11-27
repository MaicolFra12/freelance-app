// Pruebas de los cálculos fiscales. Ejecuta: npm test
// El caso "ejemplo" es el que se explica paso a paso en la documentación.
import { test } from "node:test";
import assert from "node:assert/strict";
import { calcularTrimestres, minoracion130, plazoTrimestre, trimestreEnPlazo } from "./impuestos";
import { tipoNif, controlCif } from "./nif";
import { revisarFactura, hayBloqueos } from "./validacionFactura";

const f = (mes: number, base: number, iva = 21, irpf = 15) => ({
  fecha: new Date(2026, mes, 10), base, cuotaIva: (base * iva) / 100, cuotaIrpf: (base * irpf) / 100,
});
const g = (mes: number, base: number, pctIvaDeducible = 100, iva = 21, deducible = true) => ({
  fecha: new Date(2026, mes, 12), base, cuotaIva: (base * iva) / 100, deducible, pctIvaDeducible,
});
const perfil = { retencion70: false, rendimientoAnterior: 20000 };

test("ejemplo: 1.000 € facturados y 100 € de gasto con factura completa", () => {
  const [q] = calcularTrimestres(2026, 1, [f(0, 1000)], [g(0, 100)], perfil);
  assert.equal(q.rendimiento, 900);
  assert.equal(q.iva303, 189); // 210 − 21
  assert.equal(q.c03, 900);
  assert.equal(q.c04, 180); // 20 %
  assert.equal(q.pago130, 30); // 180 − 150 de retenciones
  assert.equal(q.reserva, 219);
  assert.equal(q.queda, 720); // 900 − 150 − 30: lo que de verdad queda
});

test("ticket sin tus datos: el IVA no se deduce y suma como gasto en el IRPF", () => {
  const [q] = calcularTrimestres(2026, 1, [f(0, 1000)], [g(0, 100, 0)], perfil);
  assert.equal(q.ivaDeducible, 0);
  assert.equal(q.iva303, 210);
  assert.equal(q.gastos, 121);
  assert.equal(q.pago130, 25.8); // 20 % de 879 = 175,80 − 150
});

test("turismo: solo se deduce el 50 % del IVA", () => {
  const [q] = calcularTrimestres(2026, 1, [], [g(1, 100, 50)], perfil);
  assert.equal(q.ivaDeducible, 10.5);
  assert.equal(q.gastos, 110.5);
});

test("gasto no deducible: no cuenta ni en IVA ni en IRPF", () => {
  const [q] = calcularTrimestres(2026, 1, [], [g(1, 100, 100, 21, false)], perfil);
  assert.equal(q.ivaDeducible, 0);
  assert.equal(q.gastos, 0);
});

test("regla del 70 %: no obligado al modelo 130", () => {
  const [q] = calcularTrimestres(2026, 1, [f(0, 1000)], [g(0, 100)], { retencion70: true, rendimientoAnterior: 20000 });
  assert.equal(q.obligado130, false);
  assert.equal(q.pago130, 0);
  assert.equal(q.iva303, 189); // el 303 sigue siendo obligatorio
});

test("minoración de la casilla 13 según el rendimiento del año anterior", () => {
  assert.equal(minoracion130(null), 0);
  assert.equal(minoracion130(0), 100);
  assert.equal(minoracion130(9000), 100);
  assert.equal(minoracion130(9500), 75);
  assert.equal(minoracion130(10500), 50);
  assert.equal(minoracion130(12000), 25);
  assert.equal(minoracion130(12000.01), 0);
  // Sin retenciones: 20 % de 900 = 180 − 100 de minoración = 80
  const [q] = calcularTrimestres(2026, 1, [f(0, 1000, 21, 0)], [g(0, 100)], { retencion70: false, rendimientoAnterior: 0 });
  assert.equal(q.minoracion, 100);
  assert.equal(q.pago130, 80);
  // La minoración nunca deja el pago en negativo
  const [q2] = calcularTrimestres(2026, 1, [f(0, 1000)], [g(0, 100)], { retencion70: false, rendimientoAnterior: 0 });
  assert.equal(q2.minoracion, 30);
  assert.equal(q2.pago130, 0);
});

test("130 acumulado: se restan los pagos de trimestres anteriores", () => {
  const qs = calcularTrimestres(2026, 2, [f(0, 1000, 21, 0), f(4, 1000, 21, 0)], [], perfil);
  assert.equal(qs[0].pago130, 200);
  assert.equal(qs[1].c04, 400);
  assert.equal(qs[1].c05, 200);
  assert.equal(qs[1].pago130, 200);
});

test("130: un trimestre con pérdidas da 0 y no genera pago", () => {
  const qs = calcularTrimestres(2026, 2, [f(4, 1000, 21, 0)], [g(0, 500)], perfil);
  assert.equal(qs[0].c03, -500);
  assert.equal(qs[0].pago130, 0);
  assert.equal(qs[1].c03, 500); // acumulado: 1.000 − 500
  assert.equal(qs[1].pago130, 100);
});

test("303 negativo: queda a compensar y se descuenta en el trimestre siguiente", () => {
  const qs = calcularTrimestres(2026, 2, [f(4, 1000)], [g(0, 200)], perfil);
  assert.equal(qs[0].iva303, 0);
  assert.equal(qs[0].ivaACompensar, 42);
  assert.equal(qs[0].reserva, 0); // nunca resta de la reserva
  assert.equal(qs[1].compensadoDeAntes, 42);
  assert.equal(qs[1].iva303, 168); // 210 − 42
  assert.equal(qs[1].ivaACompensar, 0);
});

test("plazos de presentación", () => {
  assert.deepEqual(plazoTrimestre(2026, 1).fin, new Date(2026, 3, 20));
  assert.deepEqual(plazoTrimestre(2026, 4).fin, new Date(2027, 0, 30));
  assert.deepEqual(trimestreEnPlazo(new Date(2026, 3, 15)), { anio: 2026, t: 1 });
  assert.deepEqual(trimestreEnPlazo(new Date(2027, 0, 30)), { anio: 2026, t: 4 });
  assert.equal(trimestreEnPlazo(new Date(2026, 3, 21)), null);
  assert.equal(trimestreEnPlazo(new Date(2026, 10, 18)), null);
});

test("validación de NIF", () => {
  assert.equal(tipoNif("12345678Z"), "fisica");
  assert.equal(tipoNif("12345678A"), "desconocido");
  assert.equal(tipoNif("X1234567L"), "fisica");
  assert.equal(tipoNif("B" + "8765432" + controlCif("8765432").digito), "juridica");
  assert.equal(tipoNif("es b-" + "8765432" + controlCif("8765432").digito), "juridica");
  assert.equal(tipoNif("Q" + "2826000" + controlCif("2826000").letra), "juridica");
  assert.equal(tipoNif(""), "vacio");
  assert.equal(tipoNif("DE123456789"), "desconocido");
});

test("revisión de factura antes de emitirla", () => {
  const emisor = { nombre: "Álex", nif: "12345678Z", direccion: "Madrid" };
  const ok = revisarFactura({ emisor, cliente: { id: 1, nombre: "Empresa", nif: "B" + "8765432" + controlCif("8765432").digito, direccion: "Madrid" }, iva: 21, irpf: 15, motivoExencion: "" });
  assert.equal(ok.length, 0);
  const sinNif = revisarFactura({ emisor, cliente: { id: 1, nombre: "Empresa", nif: "", direccion: "" }, iva: 21, irpf: 15, motivoExencion: "" });
  assert.equal(hayBloqueos(sinNif), true);
  const exenta = revisarFactura({ emisor, cliente: { id: 1, nombre: "E", nif: "12345678Z", direccion: "M" }, iva: 0, irpf: 0, motivoExencion: "" });
  assert.equal(hayBloqueos(exenta), true);
  const particularConRetencion = revisarFactura({ emisor, cliente: { id: 1, nombre: "Ana", nif: "12345678Z", direccion: "M" }, iva: 21, irpf: 15, motivoExencion: "" });
  assert.equal(hayBloqueos(particularConRetencion), false);
  assert.equal(particularConRetencion.length, 1);
});
