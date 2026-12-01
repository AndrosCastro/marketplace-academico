// Compara dos versiones de un registro y devuelve solo lo que cambió: { campo: [antes, después] }.
// Los campos secretos (contraseñas, códigos, tokens) se guardan como "•••" en la bitácora.

const SECRETOS = /contrasen|password|secreto|secret|token|codigo|hash/i;

type Valor = string | number | boolean | null;

function normalizar(v: unknown): Valor {
  if (v === undefined || v === null) return null;
  if (v instanceof Date) return v.toISOString();
  if (typeof v === "object" && "toString" in (v as object)) return String(v); // Decimal de Prisma
  return v as Valor;
}

export function diferencias(antes: Record<string, unknown>, despues: Record<string, unknown>): Record<string, [Valor, Valor]> {
  const out: Record<string, [Valor, Valor]> = {};
  for (const k of new Set([...Object.keys(antes), ...Object.keys(despues)])) {
    const a = normalizar(antes[k]);
    const d = normalizar(despues[k]);
    if (a === d) continue;
    out[k] = SECRETOS.test(k) ? ["•••", "•••"] : [a, d];
  }
  return out;
}
