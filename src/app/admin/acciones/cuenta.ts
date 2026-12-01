"use server";
// Mi cuenta del panel: cambiar contraseña, generar nuevos códigos de respaldo y cerrar otras sesiones.
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db";
import { equipoPara } from "@/lib/equipo/sesion";
import { auditar } from "@/lib/equipo/auditoria";
import { generarCodigosRespaldo, sha256 } from "@/lib/equipo/cifrado";
import { contraseniaSchema } from "@/lib/validacion";
import { type EstadoForm, str } from "@/lib/form";

export async function cambiarMiContrasenia(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const yo = await equipoPara("panel");
  if (!yo) return { error: "Tu sesión terminó. Vuelve a entrar." };
  const e = await prisma.equipo.findUniqueOrThrow({ where: { id: yo.id } });
  if (!(await bcrypt.compare(str(fd, "actual") ?? "", e.contrasenia))) return { error: "La contraseña actual no es correcta." };
  const nueva = contraseniaSchema.safeParse(str(fd, "nueva"));
  if (!nueva.success) return { error: nueva.error.issues[0]!.message };
  if (nueva.data !== str(fd, "confirmacion")) return { error: "Las contraseñas no coinciden." };
  await prisma.$transaction([
    prisma.equipo.update({ where: { id: yo.id }, data: { contrasenia: await bcrypt.hash(nueva.data, 12) } }),
    prisma.equipoSesion.deleteMany({ where: { equipoId: yo.id, NOT: { id: yo.sesionId } } }),
  ]);
  await auditar(yo.id, { accion: "PANEL_CONTRASENIA_CAMBIADA", entidad: "equipo", entidadId: yo.id });
  return { ok: "Contraseña actualizada. Se cerraron tus otras sesiones." };
}

export async function nuevosCodigosRespaldo(_: EstadoForm): Promise<EstadoForm> {
  const yo = await equipoPara("panel");
  if (!yo) return { error: "Tu sesión terminó. Vuelve a entrar." };
  const codigos = generarCodigosRespaldo();
  await prisma.$transaction([
    prisma.codigoRespaldo.deleteMany({ where: { equipoId: yo.id } }),
    prisma.codigoRespaldo.createMany({ data: codigos.map((c) => ({ equipoId: yo.id, hash: sha256(c) })) }),
  ]);
  await auditar(yo.id, { accion: "PANEL_CODIGOS_REGENERADOS", entidad: "equipo", entidadId: yo.id });
  return { ok: codigos.join("  ·  ") };
}

export async function cerrarOtrasSesiones(_: EstadoForm): Promise<EstadoForm> {
  const yo = await equipoPara("panel");
  if (!yo) return { error: "Tu sesión terminó. Vuelve a entrar." };
  const r = await prisma.equipoSesion.deleteMany({ where: { equipoId: yo.id, NOT: { id: yo.sesionId } } });
  await auditar(yo.id, { accion: "PANEL_SESIONES_CERRADAS", entidad: "equipo", entidadId: yo.id, resumen: `Cerró ${r.count} sesiones en otros dispositivos` });
  return { ok: `Listo: se cerraron ${r.count} sesiones en otros dispositivos.` };
}
