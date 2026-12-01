"use server";
// Miembros (estudiantes) y ajustes del sitio. Solo administrador y dueño.
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { equipoPara } from "@/lib/equipo/sesion";
import { auditar } from "@/lib/equipo/auditoria";
import { leerAjustes } from "@/lib/ajustes";
import { type EstadoForm, str } from "@/lib/form";

const SIN_PERMISO: EstadoForm = { error: "No tienes permiso para hacer esto." };

export async function cambiarEstadoMiembro(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const yo = await equipoPara("miembros");
  if (!yo) return SIN_PERMISO;
  const id = z.string().cuid().safeParse(str(fd, "id"));
  if (!id.success) return { error: "Miembro inválido." };
  const activo = str(fd, "activo") === "true";
  const m = await prisma.usuario.update({ where: { id: id.data }, data: { activo }, select: { nombre: true } });
  // Al suspender, se cierran sus sesiones al instante.
  if (!activo) await prisma.sesion.deleteMany({ where: { usuarioId: id.data } });
  await auditar(yo.id, {
    accion: activo ? "MIEMBRO_REACTIVADO" : "MIEMBRO_SUSPENDIDO",
    entidad: "miembro",
    entidadId: id.data,
    resumen: `${activo ? "Reactivó" : "Suspendió"} a ${m.nombre}`,
    antes: { activo: !activo },
    despues: { activo },
  });
  revalidatePath("/admin/miembros");
  return { ok: activo ? "Cuenta reactivada." : "Cuenta suspendida y sesiones cerradas." };
}

const ajustesSchema = z.object({
  moderacion_previa: z.enum(["true", "false"]),
  max_publicaciones_dia: z.coerce.number().int().min(1, "Mínimo 1.").max(200, "Máximo 200."),
  whatsapp_soporte: z
    .string()
    .trim()
    .max(20)
    .regex(/^$|^\+?[0-9 -]{8,20}$/, "Número inválido (ej. +504 9999-9999)."),
});

export async function guardarAjustes(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const yo = await equipoPara("ajustes");
  if (!yo) return SIN_PERMISO;
  const d = ajustesSchema.safeParse({
    moderacion_previa: str(fd, "moderacion_previa") === "on" ? "true" : "false",
    max_publicaciones_dia: str(fd, "max_publicaciones_dia"),
    whatsapp_soporte: str(fd, "whatsapp_soporte") ?? "",
  });
  if (!d.success) return { error: d.error.issues[0]!.message };
  const antes = await leerAjustes();
  const nuevos = { ...d.data, max_publicaciones_dia: String(d.data.max_publicaciones_dia) };
  await prisma.$transaction(
    Object.entries(nuevos).map(([clave, valor]) => prisma.ajuste.upsert({ where: { clave }, update: { valor }, create: { clave, valor } })),
  );
  await auditar(yo.id, { accion: "AJUSTES_GUARDADOS", entidad: "ajuste", resumen: "Actualizó los ajustes del sitio", antes, despues: nuevos });
  revalidatePath("/admin/ajustes");
  return { ok: "Ajustes guardados." };
}
