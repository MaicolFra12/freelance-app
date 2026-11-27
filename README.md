# Faro · Gestión con IA para freelance

Prototipo del TFM (Máster en IA e Innovación, Founderz). Aplicación web local para que un profesional autónomo gestione proyectos, presupuestos, facturas y gastos, con dos funciones de IA como núcleo:

1. **Lector de gastos**: sube la foto o el PDF de un ticket y la IA extrae proveedor, NIF, fecha, base, IVA, total y categoría.
2. **Generador de presupuestos**: pega el email de un cliente y la IA propone partidas y precios según tu tarifa y tu catálogo.

Cada uso de la IA queda registrado (qué propuso y qué guardaste al final) para medir su precisión y comparar versiones de los prompts.

## Puesta en marcha

Necesitas Node.js 20 o superior (https://nodejs.org) y una clave de la API de Claude (https://console.anthropic.com).

```bash
# 1. Instalar dependencias (descarga también el motor de base de datos)
npm install

# 2. Crear el archivo de configuración
cp .env.example .env        # en Windows: copy .env.example .env
#    Abre .env y pega tu clave en ANTHROPIC_API_KEY

# 3. Crear la base de datos con datos de demostración
npm run setup

# 4. Arrancar la app
npm run dev
```

Abre http://localhost:3000. Para borrar todo y volver a los datos de ejemplo: `npm run db:reset`.

## Qué incluye esta versión

| Sección | Qué hace |
|---|---|
| Panel | Facturado, gastos y rendimiento del trimestre; cuánto apartar para Hacienda (estimación de modelos 303 y 130); por cobrar; proyectos; avisos; gráfico de 12 meses |
| Proyectos | Tablero Kanban por proyecto (arrastrar o elegir columna), avance, fecha de entrega, margen |
| Presupuestos | Recorrido Borrador → Enviado → Aceptado → Facturado → Cobrado; embudo con importes; tasa de aceptación; generación con IA |
| Facturas | Numeración correlativa por serie y año, datos fiscales congelados al emitir, IVA y retención de IRPF, vencimientos, descarga en PDF |
| Gastos | Lectura de tickets con IA, revisión antes de guardar, categorías, deducibilidad, imputación a proyecto |
| Avisos | Facturas por vencer y vencidas, proyectos y tareas próximos, presupuestos sin respuesta, cobros |
| Registro de IA | Precisión por versión de prompt, tiempos, tokens, campos corregidos y exportación a CSV |

Al aceptar un presupuesto se crea automáticamente su proyecto con una tarea por partida.

## Arquitectura

```
Navegador (React)
   │  formularios y acciones del servidor
   ▼
Next.js 14 (App Router)
   ├── app/actions.ts      → lógica de negocio (crear, emitir, cobrar…)
   ├── lib/ai.ts           → llamadas a Claude con salida estructurada
   ├── lib/reminders.ts    → motor de avisos
   ├── lib/resumen.ts      → cálculos fiscales trimestrales
   └── lib/evaluacion.ts   → precisión de la IA
   ▼
Prisma + SQLite (prisma/faro.db)      API de Claude
```

**Salida estructurada.** La IA no responde con texto libre: se le da una "herramienta" con los campos exactos (`registrar_gasto`, `crear_presupuesto`) y se le obliga a usarla. Es como darle un formulario en blanco en lugar de pedirle una redacción: siempre devuelve los mismos campos.

**Persona en el circuito.** Nada de lo que propone la IA se guarda sin que el usuario lo revise y confirme. La app muestra la confianza de la lectura y lo que la IA ha dado por hecho.

## Cómo iterar los prompts (para el TFM)

1. Abre `lib/ai.ts` y añade una versión nueva, por ejemplo `"gasto-v2"`, en `PROMPTS_GASTO`.
2. Cambia `VERSION_GASTO = "gasto-v2"`.
3. Pasa el mismo lote de tickets de prueba y compara las versiones en **Registro de IA**.
4. Exporta el CSV y llévalo a la tabla de iteraciones del documento.

## Cuentas y administración

- **Registro abierto** en `/registro`. Cada usuario ve solo sus datos: todas las consultas y acciones filtran por `usuarioId` y comprueban que el dato es suyo (`lib/auth.ts`, `app/actions.ts`).
- **La primera cuenta es la del administrador** y se queda con los datos que ya existían en la aplicación.
- **El administrador gestiona cuentas, no datos:** en `/admin` puede dar o quitar el permiso de administrador (siempre debe quedar uno), desactivar o reactivar cuentas y generar una contraseña temporal, que el usuario debe cambiar al entrar. No puede ver facturas, clientes ni gastos de nadie. Cada acción queda en un registro.
- **Seguridad:** contraseñas con scrypt y sal (`lib/contrasenas.ts`); sesiones de 30 días en una cookie `httpOnly` y `sameSite=lax` (y `secure` en producción), de la que en la base de datos solo se guarda la huella SHA-256; bloqueo de 15 minutos tras 5 intentos fallidos; `middleware.ts` como primera barrera.
- **Rescate:** si te quedas sin administrador, `npm run hacer-admin -- tu@email.com`.
- **Pendiente para publicarla en internet:** verificación del email y recuperación de contraseña por correo (requieren un servicio de envío de emails), PostgreSQL en lugar de SQLite y HTTPS.

## Cálculos fiscales (estimación orientativa)

Todo el cálculo está en `lib/impuestos.ts`, separado de la base de datos para poder probarlo con `npm test`.

**Modelo 303 (IVA).** IVA de las facturas emitidas en el trimestre (cobradas o no) menos el IVA deducible de los gastos. Cada gasto indica su porcentaje de IVA deducible: 100 % con factura completa, 0 % en tickets sin tus datos (art. 97 LIVA) o atenciones a clientes (art. 96 LIVA), 50 % en turismos. Si sale negativo, el saldo se compensa en los trimestres siguientes del año.

**Modelo 130 (IRPF).** Sigue las casillas de las instrucciones de la AEAT, con importes acumulados desde el 1 de enero: 20 % del rendimiento neto (casilla 04), menos pagos anteriores (05) y retenciones (06), menos la minoración de la casilla 13 si el rendimiento del año anterior fue de 12.000 € o menos. No se calcula si en Ajustes indicas que al menos el 70 % de tus ingresos del año anterior tuvo retención. La parte del IVA que no se deduce cuenta como gasto.

**Reserva mínima.** 303 + 130. La barra del panel reparte el rendimiento en lo que te queda, lo ya retenido por tus clientes y la reserva del 130; el IVA no aparece porque nunca forma parte del rendimiento.

**Límites.** No contempla criterio de caja, operaciones intracomunitarias o con el extranjero, recargo de equivalencia, estimación objetiva (módulos) ni la declaración anual de la renta, que puede salir más alta que los pagos del 130. No sustituye a un asesor fiscal.

## Avisos antes de emitir una factura

`lib/validacionFactura.ts` revisa cada factura antes de emitirla, porque una factura emitida no se puede editar:

- **Bloquea:** faltan tus datos o los del cliente (nombre, NIF, dirección), o el IVA es 0 % sin motivo de exención.
- **Avisa:** NIF con formato no válido (`lib/nif.ts` comprueba DNI, NIE y CIF), retención aplicada a una persona física, empresa sin retención o un tipo de IVA poco habitual.

## Actualizar la base de datos tras cambiar el esquema

```bash
npm run db:actualizar   # añade las columnas nuevas sin borrar tus datos
npm run db:reset        # opcional: borra todo y vuelve a los datos de demostración
```

## Aspectos legales y límites

- Las facturas incluyen los datos que exige el RD 1619/2012 (número y serie, fecha, datos fiscales de ambas partes, descripción, base, tipo y cuota de IVA, retención y total) y no se pueden editar una vez emitidas.
- **No es un sistema Verifactu certificado**: falta el encadenamiento con huella, el código QR y la remisión a la AEAT. La obligación de usar software adaptado llega el 1 de julio de 2027 para autónomos.
- Los modelos 303 y 130 son estimaciones orientativas, no sustituyen a un asesor.
- Los tickets se guardan solo en la carpeta local `uploads/` y se envían a la API de Claude para su lectura.

## Próximas entregas

- Pago de facturas con Stripe (modo prueba) y aviso automático al cobrar.
- Conexión con Google: Gmail (crear presupuestos desde un correo), Calendar (entregas y tareas) y Drive (copia de facturas y tickets).
- Hoja de ruta: Calendly, Dropbox, Notion y Airtable.
