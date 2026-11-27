// Validación de NIF españoles: DNI, NIE y CIF (con su dígito o letra de control).
// Solo comprueba el formato; no consulta si el NIF existe en la AEAT.

export type TipoNif = "vacio" | "fisica" | "juridica" | "desconocido";

const LETRAS_DNI = "TRWAGMYFPDXBNJZSQVHLCKE";

export const normalizarNif = (nif: string) =>
  (nif || "").toUpperCase().replace(/[\s.\-]/g, "").replace(/^ES(?=[0-9A-Z]{9}$)/, "");

function dniValido(n: string) {
  const m = /^(\d{8})([A-Z])$/.exec(n);
  return !!m && LETRAS_DNI[Number(m[1]) % 23] === m[2];
}

function nieValido(n: string) {
  const m = /^([XYZ])(\d{7})([A-Z])$/.exec(n);
  if (!m) return false;
  const num = Number("XYZ".indexOf(m[1]) + m[2]);
  return LETRAS_DNI[num % 23] === m[3];
}

// NIF de persona física de tipos especiales (K, L, M): misma letra de control que el DNI.
function klmValido(n: string) {
  const m = /^([KLM])(\d{7})([A-Z])$/.exec(n);
  return !!m && LETRAS_DNI[Number(m[2]) % 23] === m[3];
}

export function controlCif(siete: string) {
  let suma = 0;
  for (let i = 0; i < 7; i++) {
    const d = Number(siete[i]);
    if (i % 2 === 0) {
      const x = d * 2;
      suma += Math.floor(x / 10) + (x % 10);
    } else suma += d;
  }
  const c = (10 - (suma % 10)) % 10;
  return { digito: String(c), letra: "JABCDEFGHI"[c] };
}

function cifValido(n: string) {
  const m = /^([ABCDEFGHJNPQRSUVW])(\d{7})([0-9A-J])$/.exec(n);
  if (!m) return false;
  const { digito, letra } = controlCif(m[2]);
  if ("PQRSNW".includes(m[1])) return m[3] === letra; // siempre letra
  if ("ABEH".includes(m[1])) return m[3] === digito; // siempre dígito
  return m[3] === digito || m[3] === letra;
}

export function tipoNif(nif: string): TipoNif {
  const n = normalizarNif(nif);
  if (!n) return "vacio";
  if (dniValido(n) || nieValido(n) || klmValido(n)) return "fisica";
  if (cifValido(n)) return "juridica";
  return "desconocido";
}
