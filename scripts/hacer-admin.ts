// Rescate: da permiso de administrador a una cuenta desde la terminal.
// Uso: npm run hacer-admin -- tu@email.com
import { PrismaClient } from "@prisma/client";

const email = (process.argv[2] || "").trim().toLowerCase();
const db = new PrismaClient();

async function main() {
  if (!email) { console.log("Uso: npm run hacer-admin -- tu@email.com"); return; }
  const u = await db.usuario.findUnique({ where: { email } });
  if (!u) { console.log(`❌ No existe ninguna cuenta con el email ${email}`); return; }
  await db.usuario.update({ where: { id: u.id }, data: { rol: "ADMIN", activo: true, bloqueadoHasta: null, intentosFallidos: 0 } });
  console.log(`✅ ${u.nombre} (${email}) ahora es administrador.`);
}
main().finally(() => db.$disconnect());
