// Prueba rápida de conexión con Gemini. Ejecuta: npm run probar-ia
const clave = process.env.GEMINI_API_KEY;
const modelos = [...new Set([process.env.GEMINI_MODEL || "gemini-flash-lite-latest", process.env.GEMINI_MODEL_RESPALDO || "gemini-flash-latest"])];
if (!clave) { console.log("❌ No hay GEMINI_API_KEY en el archivo .env"); process.exit(1); }
for (const modelo of modelos) {
  console.log(`Probando ${modelo}… (puede tardar hasta 60 s)`);
  const inicio = Date.now();
  try {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${modelo}:generateContent`, {
      method: "POST",
      signal: AbortSignal.timeout(60_000),
      headers: { "Content-Type": "application/json", "x-goog-api-key": clave },
      body: JSON.stringify({ contents: [{ parts: [{ text: "Responde solo con la palabra: funciona" }] }] }),
    });
    const j = await r.json().catch(() => ({}));
    const seg = ((Date.now() - inicio) / 1000).toFixed(1);
    if (r.ok) console.log(`✅ ${modelo}: conexión correcta en ${seg} s. Gemini dice: ${j?.candidates?.[0]?.content?.parts?.[0]?.text?.trim()}`);
    else console.log(`❌ ${modelo}: error ${r.status} en ${seg} s: ${j?.error?.message ?? JSON.stringify(j).slice(0, 300)}`);
  } catch (e) {
    console.log(`❌ ${modelo}: no se pudo conectar (${e?.name === "TimeoutError" ? "sin respuesta en 60 s" : (e?.cause?.code || e?.message)})`);
  }
}
