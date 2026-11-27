// Cifrado de contraseñas con scrypt (incluido en Node.js, sin dependencias nativas).
// Se guarda "scrypt$sal$huella": la sal es aleatoria, así dos contraseñas iguales dan huellas distintas.
import crypto from "crypto";
import { promisify } from "util";

export const LONGITUD_MINIMA = 10;
const scrypt = promisify(crypto.scrypt) as (pw: string, salt: Buffer, len: number, opts: crypto.ScryptOptions) => Promise<Buffer>;
const PARAMS = { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };

export async function hashContrasena(contrasena: string) {
  const sal = crypto.randomBytes(16);
  const clave = await scrypt(contrasena, sal, 64, PARAMS);
  return `scrypt$${sal.toString("base64")}$${clave.toString("base64")}`;
}

export async function verificarContrasena(contrasena: string, guardado: string) {
  const [alg, salB64, claveB64] = guardado.split("$");
  if (alg !== "scrypt" || !salB64 || !claveB64) return false;
  const esperada = Buffer.from(claveB64, "base64");
  if (esperada.length < 32) return false;
  const calculada = await scrypt(contrasena, Buffer.from(salB64, "base64"), esperada.length, PARAMS);
  return crypto.timingSafeEqual(esperada, calculada); // compara en tiempo constante
}

export function validarContrasenaNueva(contrasena: string) {
  if (contrasena.length < LONGITUD_MINIMA) return `La contraseña debe tener al menos ${LONGITUD_MINIMA} caracteres.`;
  if (contrasena.length > 200) return "La contraseña es demasiado larga.";
  return null;
}

