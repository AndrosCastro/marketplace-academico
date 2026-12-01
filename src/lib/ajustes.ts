// Ajustes del sitio editables desde el panel (tabla "ajustes"). Si no existen, se usan los valores por defecto.
import "server-only";
import { prisma } from "@/lib/db";

export const AJUSTES_POR_DEFECTO = {
  moderacion_previa: "false", // "true" = cada servicio nuevo o editado espera aprobación
  max_publicaciones_dia: "20", // límite contra spam
  whatsapp_soporte: "", // número de soporte que se muestra en Normas
} as const;

export type ClaveAjuste = keyof typeof AJUSTES_POR_DEFECTO;

export async function leerAjustes(): Promise<Record<ClaveAjuste, string>> {
  const filas = await prisma.ajuste.findMany();
  const out = { ...AJUSTES_POR_DEFECTO } as Record<ClaveAjuste, string>;
  for (const f of filas) if (f.clave in out) out[f.clave as ClaveAjuste] = f.valor;
  return out;
}

export async function moderacionPreviaActiva(): Promise<boolean> {
  const a = await prisma.ajuste.findUnique({ where: { clave: "moderacion_previa" } });
  return (a?.valor ?? AJUSTES_POR_DEFECTO.moderacion_previa) === "true";
}
