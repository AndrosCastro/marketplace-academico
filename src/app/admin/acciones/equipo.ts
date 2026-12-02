"use server";
// Equipo del panel (solo el dueño): crear cuentas con contraseña temporal, cambiar roles,
// desactivar y reiniciar el autenticador. Nadie puede crear otro dueño ni cambiarse su propio rol.
import bcrypt from "bcryptjs";
import { randomInt } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { equipoPara } from "@/lib/equipo/sesion";
import { auditar } from "@/lib/equipo/auditoria";
import { puedeAsignarRol } from "@/lib/equipo/permisos";
import { correoSchema } from "@/lib/validacion";
import { type EstadoForm, str } from "@/lib/form";

const SIN_PERMISO: EstadoForm = { error: "Solo el dueño puede administrar el equipo." };
const rolAsignable = z.enum(["ADMIN", "MODERADOR"]);

/** Contraseña temporal legible (se dicta en persona) que la cuenta debe cambiar al entrar. */
function contraseniaTemporal(): string {
  const A = "ABCDEFGHJKMNPQRSTUVWXYZ", a = "abcdefghjkmnpqrstuvwxyz", n = "23456789";
  const p = (s: string, k: number) => Array.from({ length: k }, () => s[randomInt(s.length)]).join("");
  return `${p(A, 2)}${p(a, 4)}-${p(n, 4)}`;
}

export async function crearCuentaEquipo(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const yo = await equipoPara("equipo");
  if (!yo) return SIN_PERMISO;
  const d = z
    .object({ nombre: z.string().trim().min(3, "Nombre de al menos 3 letras.").max(100), correo: correoSchema, rol: rolAsignable })
    .safeParse({ nombre: str(fd, "nombre"), correo: str(fd, "correo"), rol: str(fd, "rol") });
  if (!d.success) return { error: d.error.issues[0]!.message };
  if (!puedeAsignarRol(yo.rol, d.data.rol, false)) return SIN_PERMISO;
  const temporal = contraseniaTemporal();
  try {
    const e = await prisma.equipo.create({ data: { ...d.data, contrasenia: await bcrypt.hash(temporal, 12), debeCambiarContrasenia: true } });
    await auditar(yo.id, { accion: "EQUIPO_CUENTA_CREADA", entidad: "equipo", entidadId: e.id, resumen: `Creó la cuenta de ${e.nombre} (${e.rol})` });
  } catch {
    return { error: "Ya existe una cuenta del equipo con ese correo." };
  }
  revalidatePath("/admin/equipo");
  // Se muestra una sola vez. Debe entregarse EN PERSONA, nunca por chat.
  return { ok: `Cuenta creada. Contraseña temporal (entrégala en persona): ${temporal} — debe entrar por /admin/login, no por el login de estudiantes.` };
}

export async function cambiarRolEquipo(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const yo = await equipoPara("equipo");
  if (!yo) return SIN_PERMISO;
  const id = z.string().cuid().safeParse(str(fd, "id"));
  const rol = rolAsignable.safeParse(str(fd, "rol"));
  if (!id.success || !rol.success) return { error: "Datos inválidos." };
  const antes = await prisma.equipo.findUnique({ where: { id: id.data } });
  if (!antes) return { error: "La cuenta no existe." };
  if (antes.rol === "DUENO" || !puedeAsignarRol(yo.rol, rol.data, antes.id === yo.id)) return { error: "No se puede cambiar el rol de esta cuenta." };
  await prisma.equipo.update({ where: { id: antes.id }, data: { rol: rol.data } });
  await auditar(yo.id, { accion: "EQUIPO_ROL_CAMBIADO", entidad: "equipo", entidadId: antes.id, resumen: `Cambió el rol de ${antes.nombre}`, antes: { rol: antes.rol }, despues: { rol: rol.data } });
  revalidatePath("/admin/equipo");
  return { ok: "Rol actualizado (aplica desde su siguiente clic)." };
}

export async function cambiarEstadoEquipo(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const yo = await equipoPara("equipo");
  if (!yo) return SIN_PERMISO;
  const id = z.string().cuid().safeParse(str(fd, "id"));
  if (!id.success || id.data === yo.id) return { error: "No puedes desactivar tu propia cuenta." };
  const activo = str(fd, "activo") === "true";
  const e = await prisma.equipo.findUnique({ where: { id: id.data } });
  if (!e || e.rol === "DUENO") return { error: "No se puede desactivar esta cuenta." };
  await prisma.$transaction([
    prisma.equipo.update({ where: { id: e.id }, data: { activo } }),
    ...(activo ? [] : [prisma.equipoSesion.deleteMany({ where: { equipoId: e.id } })]),
  ]);
  await auditar(yo.id, { accion: activo ? "EQUIPO_CUENTA_ACTIVADA" : "EQUIPO_CUENTA_DESACTIVADA", entidad: "equipo", entidadId: e.id, resumen: `${activo ? "Activó" : "Desactivó"} a ${e.nombre}`, antes: { activo: !activo }, despues: { activo } });
  revalidatePath("/admin/equipo");
  return { ok: activo ? "Cuenta activada." : "Cuenta desactivada y sesiones cerradas." };
}

/** Borra el autenticador (QR nuevo al entrar), cierra sus sesiones y la desbloquea de los intentos fallidos. */
export async function reiniciarAutenticador(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const yo = await equipoPara("equipo");
  if (!yo) return SIN_PERMISO;
  const id = z.string().cuid().safeParse(str(fd, "id"));
  if (!id.success) return { error: "Datos inválidos." };
  const e = await prisma.equipo.findUnique({ where: { id: id.data } });
  if (!e) return { error: "La cuenta no existe." };
  await prisma.$transaction([
    prisma.equipo.update({ where: { id: e.id }, data: { totpSecreto: null, totpActivo: false, totpUltimoPaso: null } }),
    prisma.codigoRespaldo.deleteMany({ where: { equipoId: e.id } }),
    prisma.equipoSesion.deleteMany({ where: { equipoId: e.id } }),
    prisma.intentoAcceso.deleteMany({ where: { clave: { in: [`panel:totp:${e.id}`, `panel:correo:${e.correo}`] } } }),
  ]);
  await auditar(yo.id, { accion: "EQUIPO_AUTENTICADOR_REINICIADO", entidad: "equipo", entidadId: e.id, resumen: `Reinició el autenticador de ${e.nombre}` });
  revalidatePath("/admin/equipo");
  return { ok: "Autenticador reiniciado: al entrar verá un QR nuevo. También quedó desbloqueada." };
}
