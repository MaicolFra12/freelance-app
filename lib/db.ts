import { PrismaClient } from "@prisma/client";

// Reutiliza la conexión en desarrollo para no abrir una nueva en cada recarga.
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };
export const db = globalForPrisma.prisma ?? new PrismaClient();
if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db;

// Ajustes del usuario (una fila por usuario). Se crea la primera vez que se piden.
export async function getAjustes(usuarioId: number) {
  const a = await db.ajustes.findUnique({ where: { usuarioId } });
  if (a) return a;
  // Si dos peticiones llegan a la vez, una puede fallar al crear; se relee.
  return db.ajustes.create({ data: { usuarioId } }).catch(() => db.ajustes.findUniqueOrThrow({ where: { usuarioId } }));
}
