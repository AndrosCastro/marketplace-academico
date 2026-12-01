"use server";
// Moderación (RN-11, integridad académica): aprobar o rechazar servicios en revisión,
// atender reportes y pausar o reactivar servicios. Cada acción: permiso → validación → base → bitácora.
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { equipoPara } from "@/lib/equipo/sesion";
import { auditar } from "@/lib/equipo/auditoria";
import { type EstadoForm, str } from "@/lib/form";

const SIN_PERMISO: EstadoForm = { error: "No tienes permiso para hacer esto." };
const idServicio = z.string().cuid();

function refrescar() {
  for (const r of ["/admin", "/admin/moderacion", "/admin/reportes", "/admin/servicios", "/servicios", "/mis-servicios"]) revalidatePath(r);
}

export async function aprobarServicio(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const yo = await equipoPara("moderacion");
  if (!yo) return SIN_PERMISO;
  const id = idServicio.safeParse(str(fd, "id"));
  if (!id.success) return { error: "Servicio inválido." };
  const antes = await prisma.servicio.findUnique({ where: { id: id.data }, select: { titulo: true, estado: true } });
  if (!antes) return { error: "El servicio ya no existe." };
  // Condicionado al estado: si otro moderador ya lo resolvió, no se pisa su decisión.
  const r = await prisma.servicio.updateMany({
    where: { id: id.data, estado: "EN_REVISION" },
    data: { estado: "ACTIVO", motivoRechazo: null, revisadoPorId: yo.id, fechaRevision: new Date() },
  });
  if (r.count === 0) return { error: "Otro moderador ya revisó este servicio." };
  await auditar(yo.id, {
    accion: "SERVICIO_APROBADO",
    entidad: "servicio",
    entidadId: id.data,
    resumen: `Aprobó «${antes.titulo}»`,
    antes: { estado: antes.estado },
    despues: { estado: "ACTIVO" },
  });
  refrescar();
  return { ok: "Servicio aprobado: ya aparece en el catálogo." };
}

const rechazoSchema = z.object({
  id: idServicio,
  motivo: z.string().trim().min(5, "Explica el motivo (mínimo 5 caracteres).").max(300, "Máximo 300 caracteres."),
});

export async function rechazarServicio(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const yo = await equipoPara("moderacion");
  if (!yo) return SIN_PERMISO;
  const d = rechazoSchema.safeParse({ id: str(fd, "id"), motivo: str(fd, "motivo") });
  if (!d.success) return { error: d.error.issues[0]!.message };
  const antes = await prisma.servicio.findUnique({ where: { id: d.data.id }, select: { titulo: true, estado: true } });
  if (!antes) return { error: "El servicio ya no existe." };
  const r = await prisma.servicio.updateMany({
    where: { id: d.data.id, estado: "EN_REVISION" },
    data: { estado: "RECHAZADO", motivoRechazo: d.data.motivo, revisadoPorId: yo.id, fechaRevision: new Date() },
  });
  if (r.count === 0) return { error: "Otro moderador ya revisó este servicio." };
  await auditar(yo.id, {
    accion: "SERVICIO_RECHAZADO",
    entidad: "servicio",
    entidadId: d.data.id,
    resumen: `Rechazó «${antes.titulo}»: ${d.data.motivo}`,
    antes: { estado: antes.estado },
    despues: { estado: "RECHAZADO", motivoRechazo: d.data.motivo },
  });
  refrescar();
  return { ok: "Servicio rechazado. El estudiante verá el motivo en «Mis servicios»." };
}

/** Pausar (retirar del catálogo) o reactivar un servicio desde el panel. */
export async function cambiarEstadoDesdePanel(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const yo = await equipoPara("moderacion");
  if (!yo) return SIN_PERMISO;
  const id = idServicio.safeParse(str(fd, "id"));
  const nuevo = z.enum(["ACTIVO", "RETIRADO"]).safeParse(str(fd, "estado"));
  if (!id.success || !nuevo.success) return { error: "Datos inválidos." };
  const antes = await prisma.servicio.findUnique({ where: { id: id.data }, select: { titulo: true, estado: true } });
  if (!antes) return { error: "El servicio ya no existe." };
  await prisma.servicio.update({ where: { id: id.data }, data: { estado: nuevo.data } });
  await auditar(yo.id, {
    accion: nuevo.data === "RETIRADO" ? "SERVICIO_PAUSADO" : "SERVICIO_REACTIVADO",
    entidad: "servicio",
    entidadId: id.data,
    resumen: `${nuevo.data === "RETIRADO" ? "Pausó" : "Reactivó"} «${antes.titulo}»`,
    antes: { estado: antes.estado },
    despues: { estado: nuevo.data },
  });
  refrescar();
  return { ok: nuevo.data === "RETIRADO" ? "Servicio pausado." : "Servicio reactivado." };
}

const reporteSchema = z.object({
  id: z.string().cuid(),
  decision: z.enum(["PAUSAR_SERVICIO", "SUSPENDER_VENDEDOR", "DESCARTAR"]),
});

export async function resolverReporte(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const yo = await equipoPara("moderacion");
  if (!yo) return SIN_PERMISO;
  const d = reporteSchema.safeParse({ id: str(fd, "id"), decision: str(fd, "decision") });
  if (!d.success) return { error: "Datos inválidos." };
  const rep = await prisma.reporte.findUnique({ where: { id: d.data.id }, include: { servicio: { select: { titulo: true, proveedorId: true } } } });
  if (!rep || rep.estado !== "ABIERTO") return { error: "Este reporte ya fue atendido." };

  const ahora = new Date();
  const cierre = { estado: d.data.decision === "DESCARTAR" ? ("DESCARTADO" as const) : ("RESUELTO" as const), resueltoPorId: yo.id, fechaResolucion: ahora };
  if (d.data.decision === "DESCARTAR") {
    await prisma.reporte.update({ where: { id: rep.id }, data: cierre });
  } else {
    await prisma.$transaction([
      d.data.decision === "PAUSAR_SERVICIO"
        ? prisma.servicio.update({ where: { id: rep.servicioId }, data: { estado: "RETIRADO" } })
        : prisma.usuario.update({ where: { id: rep.servicio.proveedorId }, data: { activo: false } }),
      // Al actuar, se cierran todos los reportes abiertos de ese servicio.
      prisma.reporte.updateMany({ where: { servicioId: rep.servicioId, estado: "ABIERTO" }, data: cierre }),
      ...(d.data.decision === "SUSPENDER_VENDEDOR" ? [prisma.sesion.deleteMany({ where: { usuarioId: rep.servicio.proveedorId } })] : []),
    ]);
  }
  const textos = { PAUSAR_SERVICIO: "pausó el servicio", SUSPENDER_VENDEDOR: "suspendió al vendedor", DESCARTAR: "descartó el reporte" };
  await auditar(yo.id, {
    accion: `REPORTE_${d.data.decision}`,
    entidad: "reporte",
    entidadId: rep.id,
    resumen: `Reporte de «${rep.servicio.titulo}»: ${textos[d.data.decision]}`,
  });
  refrescar();
  return { ok: "Reporte atendido." };
}
