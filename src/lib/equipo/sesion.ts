// Sesiones del panel (equipo). Separadas de las de estudiantes: otra cookie y otra tabla,
// así una sesión de estudiante NUNCA da acceso al panel.
// Inicio en dos pasos: contraseña → etapa MFA (10 min) → código del autenticador → etapa COMPLETA (12 h).
import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { randomBytes } from "node:crypto";
import { prisma } from "@/lib/db";
import { sha256 } from "./cifrado";
import { puede, type Permiso, type RolEquipo } from "./permisos";

const PROD = process.env.NODE_ENV === "production";
export const COOKIE_PANEL = PROD ? "__Host-studia_panel" : "studia_panel";
const DURACION_MFA_MS = 10 * 60 * 1000;
const INACTIVIDAD_MS = 12 * 60 * 60 * 1000;

export type MiembroEquipo = {
  id: string;
  nombre: string;
  correo: string;
  rol: RolEquipo;
  totpActivo: boolean;
  debeCambiarContrasenia: boolean;
  etapa: "MFA" | "COMPLETA";
  sesionId: string;
};

async function ponerCookie(token: string, maxAgeS: number) {
  (await cookies()).set(COOKIE_PANEL, token, { httpOnly: true, secure: PROD, sameSite: "lax", path: "/", maxAge: maxAgeS });
}

/** Primer paso superado (contraseña correcta): sesión en etapa MFA. */
export async function crearSesionMfa(equipoId: string) {
  const token = randomBytes(32).toString("base64url");
  await prisma.equipoSesion.create({
    data: { tokenHash: sha256(token), equipoId, etapa: "MFA", expira: new Date(Date.now() + DURACION_MFA_MS) },
  });
  await ponerCookie(token, DURACION_MFA_MS / 1000);
}

/** Segundo paso superado: se reemplaza por una sesión COMPLETA con un token NUEVO (evita fijación de sesión). */
export async function elevarSesion(sesionId: string, equipoId: string) {
  await prisma.equipoSesion.deleteMany({ where: { id: sesionId } });
  const token = randomBytes(32).toString("base64url");
  await prisma.equipoSesion.create({
    data: { tokenHash: sha256(token), equipoId, etapa: "COMPLETA", expira: new Date(Date.now() + INACTIVIDAD_MS) },
  });
  await ponerCookie(token, INACTIVIDAD_MS / 1000);
}

export async function cerrarSesionPanel() {
  const c = await cookies();
  const t = c.get(COOKIE_PANEL)?.value;
  if (t) await prisma.equipoSesion.deleteMany({ where: { tokenHash: sha256(t) } });
  c.delete(COOKIE_PANEL);
}

/** Persona del equipo con sesión (cualquier etapa), o null. Se memoriza por petición. */
export const equipoActual = cache(async (): Promise<MiembroEquipo | null> => {
  const t = (await cookies()).get(COOKIE_PANEL)?.value;
  if (!t || t.length > 100) return null;
  const s = await prisma.equipoSesion.findUnique({ where: { tokenHash: sha256(t) }, include: { equipo: true } });
  if (!s) return null;
  if (s.expira.getTime() < Date.now() || !s.equipo.activo) {
    await prisma.equipoSesion.delete({ where: { id: s.id } }).catch(() => {});
    return null;
  }
  if (s.etapa === "COMPLETA" && Date.now() - s.ultimoUso.getTime() > 60_000) {
    await prisma.equipoSesion
      .update({ where: { id: s.id }, data: { ultimoUso: new Date(), expira: new Date(Date.now() + INACTIVIDAD_MS) } })
      .catch(() => {});
  }
  const e = s.equipo;
  return {
    id: e.id,
    nombre: e.nombre,
    correo: e.correo,
    rol: e.rol,
    totpActivo: e.totpActivo,
    debeCambiarContrasenia: e.debeCambiarContrasenia,
    etapa: s.etapa,
    sesionId: s.id,
  };
});

/**
 * Para PÁGINAS del panel: exige sesión completa, contraseña definitiva y el permiso.
 * Si falta algo, redirige al paso que corresponde.
 */
export async function requerirEquipo(permiso: Permiso = "panel"): Promise<MiembroEquipo> {
  const e = await equipoActual();
  if (!e) redirect("/admin/login");
  if (e.etapa === "MFA") redirect(e.totpActivo ? "/admin/verificar" : "/admin/configurar-2fa");
  if (e.debeCambiarContrasenia) redirect("/admin/cambiar-contrasena");
  if (!puede(e.rol, permiso)) redirect("/admin?error=sin-permiso");
  return e;
}

/** Para ACCIONES del panel: igual que requerirEquipo, pero devuelve null en vez de redirigir. */
export async function equipoPara(permiso: Permiso): Promise<MiembroEquipo | null> {
  const e = await equipoActual();
  if (!e || e.etapa !== "COMPLETA" || e.debeCambiarContrasenia || !puede(e.rol, permiso)) return null;
  return e;
}

/**
 * Devuelve el secreto del autenticador de una persona, creándolo (cifrado) la primera vez.
 * Si recarga la página de configuración, el QR no cambia. NUNCA exportar esto desde un archivo "use server".
 */
export async function secretoParaConfigurar(equipoId: string): Promise<string> {
  const { cifrar, descifrar, nuevoSecretoTotp } = await import("./cifrado");
  const e = await prisma.equipo.findUniqueOrThrow({ where: { id: equipoId } });
  if (e.totpSecreto) return descifrar(e.totpSecreto);
  const s = nuevoSecretoTotp();
  await prisma.equipo.update({ where: { id: equipoId }, data: { totpSecreto: cifrar(s) } });
  return s;
}
