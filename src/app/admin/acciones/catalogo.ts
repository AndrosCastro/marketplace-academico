"use server";
// Catálogo académico: universidades → carreras → materias, y categorías de servicio.
// La base impide borrar una universidad con carreras o una carrera con materias (ON DELETE RESTRICT).
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { equipoPara } from "@/lib/equipo/sesion";
import { auditar } from "@/lib/equipo/auditoria";
import { type EstadoForm, str } from "@/lib/form";

const SIN_PERMISO: EstadoForm = { error: "No tienes permiso para hacer esto." };
const nombre = z.string().trim().min(3, "El nombre debe tener al menos 3 caracteres.").max(120, "Máximo 120 caracteres.");
const idNum = z.coerce.number().int().positive();

function refrescar() {
  revalidatePath("/admin/catalogo");
  revalidatePath("/admin/categorias");
  revalidatePath("/servicios");
}

/** Traduce los errores de la base a mensajes amables (nombre repetido o registro en uso). */
function errorBase(e: unknown, enUso: string): EstadoForm {
  const code = (e as { code?: string })?.code;
  if (code === "P2002") return { error: "Ya existe un registro con ese nombre." };
  if (code === "P2003" || code === "P2014") return { error: enUso };
  return { error: "No se pudo guardar. Intenta de nuevo." };
}

export async function crearUniversidad(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const yo = await equipoPara("catalogo");
  if (!yo) return SIN_PERMISO;
  const d = z
    .object({
      nombre,
      siglas: z.string().trim().toUpperCase().min(2, "Siglas de 2 a 12 letras.").max(12, "Siglas de 2 a 12 letras."),
      dominio: z
        .string()
        .trim()
        .toLowerCase()
        .max(60)
        .regex(/^$|^[a-z0-9.-]+\.[a-z]{2,}$/, "Dominio inválido (ej. uth.hn)."),
    })
    .safeParse({ nombre: str(fd, "nombre"), siglas: str(fd, "siglas"), dominio: str(fd, "dominio") ?? "" });
  if (!d.success) return { error: d.error.issues[0]!.message };
  try {
    const u = await prisma.universidad.create({ data: { nombre: d.data.nombre, siglas: d.data.siglas, dominioCorreo: d.data.dominio || null } });
    await auditar(yo.id, { accion: "UNIVERSIDAD_CREADA", entidad: "universidad", entidadId: u.id, resumen: `Agregó ${u.siglas} · ${u.nombre}` });
  } catch (e) {
    return errorBase(e, "");
  }
  refrescar();
  return { ok: "Universidad agregada." };
}

export async function crearCarrera(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const yo = await equipoPara("catalogo");
  if (!yo) return SIN_PERMISO;
  const d = z.object({ universidadId: idNum, nombre }).safeParse({ universidadId: str(fd, "universidadId"), nombre: str(fd, "nombre") });
  if (!d.success) return { error: d.error.issues[0]!.message };
  try {
    const c = await prisma.carrera.create({ data: d.data, include: { universidad: { select: { siglas: true } } } });
    await auditar(yo.id, { accion: "CARRERA_CREADA", entidad: "carrera", entidadId: c.id, resumen: `Agregó ${c.nombre} (${c.universidad.siglas})` });
  } catch (e) {
    return errorBase(e, "La universidad no existe.");
  }
  refrescar();
  return { ok: "Carrera agregada." };
}

export async function crearMateria(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const yo = await equipoPara("catalogo");
  if (!yo) return SIN_PERMISO;
  const d = z
    .object({ carreraId: idNum, nombre, codigo: z.string().trim().toUpperCase().max(20).optional() })
    .safeParse({ carreraId: str(fd, "carreraId"), nombre: str(fd, "nombre"), codigo: str(fd, "codigo") || undefined });
  if (!d.success) return { error: d.error.issues[0]!.message };
  try {
    const m = await prisma.materia.create({ data: { carreraId: d.data.carreraId, nombre: d.data.nombre, codigo: d.data.codigo || null } });
    await auditar(yo.id, { accion: "MATERIA_CREADA", entidad: "materia", entidadId: m.id, resumen: `Agregó la materia ${m.nombre}` });
  } catch (e) {
    return errorBase(e, "La carrera no existe.");
  }
  refrescar();
  return { ok: "Materia agregada." };
}

const TIPOS = { universidad: "universidad", carrera: "carrera", materia: "materia" } as const;
type Tipo = keyof typeof TIPOS;

/** Activa o desactiva (oculta de los filtros) sin borrar: así no se pierde el historial de servicios. */
export async function alternarActivo(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const yo = await equipoPara("catalogo");
  if (!yo) return SIN_PERMISO;
  const tipo = z.enum(["universidad", "carrera", "materia"]).safeParse(str(fd, "tipo"));
  const id = idNum.safeParse(str(fd, "id"));
  if (!tipo.success || !id.success) return { error: "Datos inválidos." };
  const activa = str(fd, "activa") === "true";
  const t: Tipo = tipo.data;
  const modelo = { universidad: prisma.universidad, carrera: prisma.carrera, materia: prisma.materia }[t] as unknown as {
    update: (a: { where: { id: number }; data: { activa: boolean } }) => Promise<{ nombre: string }>;
  };
  const r = await modelo.update({ where: { id: id.data }, data: { activa } });
  await auditar(yo.id, { accion: activa ? "CATALOGO_ACTIVADO" : "CATALOGO_DESACTIVADO", entidad: t, entidadId: id.data, resumen: `${activa ? "Activó" : "Desactivó"} ${t} «${r.nombre}»`, antes: { activa: !activa }, despues: { activa } });
  refrescar();
  return { ok: activa ? "Activado." : "Desactivado." };
}

export async function eliminarDelCatalogo(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const yo = await equipoPara("catalogo");
  if (!yo) return SIN_PERMISO;
  const tipo = z.enum(["universidad", "carrera", "materia"]).safeParse(str(fd, "tipo"));
  const id = idNum.safeParse(str(fd, "id"));
  if (!tipo.success || !id.success) return { error: "Datos inválidos." };
  const t: Tipo = tipo.data;
  const mensajes = {
    universidad: "No se puede borrar: tiene carreras. Desactívala en su lugar.",
    carrera: "No se puede borrar: tiene materias. Desactívala en su lugar.",
    materia: "No se puede borrar: hay servicios de esa materia. Desactívala en su lugar.",
  };
  try {
    const modelo = { universidad: prisma.universidad, carrera: prisma.carrera, materia: prisma.materia }[t] as unknown as {
      delete: (a: { where: { id: number } }) => Promise<{ nombre: string }>;
    };
    const r = await modelo.delete({ where: { id: id.data } });
    await auditar(yo.id, { accion: "CATALOGO_ELIMINADO", entidad: t, entidadId: id.data, resumen: `Eliminó ${t} «${r.nombre}»` });
  } catch (e) {
    return errorBase(e, mensajes[t]);
  }
  refrescar();
  return { ok: "Eliminado." };
}

// ---------------------------------------------------------------- Categorías (admin+)
const categoriaSchema = z.object({
  nombre: z.string().trim().min(3, "Nombre de 3 a 60 caracteres.").max(60, "Nombre de 3 a 60 caracteres."),
  icono: z.string().trim().min(1, "Elige un ícono (emoji).").max(8),
  orden: z.coerce.number().int().min(0).max(999),
});

const aSlug = (t: string) =>
  t
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);

export async function guardarCategoria(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const yo = await equipoPara("categorias");
  if (!yo) return SIN_PERMISO;
  const d = categoriaSchema.safeParse({ nombre: str(fd, "nombre"), icono: str(fd, "icono"), orden: str(fd, "orden") ?? "0" });
  if (!d.success) return { error: d.error.issues[0]!.message };
  const id = str(fd, "id");
  try {
    if (id) {
      const antes = await prisma.categoria.findUniqueOrThrow({ where: { id: Number(id) } });
      const despues = await prisma.categoria.update({ where: { id: Number(id) }, data: { ...d.data, visible: str(fd, "visible") === "on" } });
      await auditar(yo.id, { accion: "CATEGORIA_EDITADA", entidad: "categoria", entidadId: id, resumen: `Editó la categoría ${despues.nombre}`, antes, despues });
    } else {
      const c = await prisma.categoria.create({ data: { ...d.data, slug: aSlug(d.data.nombre) } });
      await auditar(yo.id, { accion: "CATEGORIA_CREADA", entidad: "categoria", entidadId: c.id, resumen: `Creó la categoría ${c.nombre}` });
    }
  } catch (e) {
    return errorBase(e, "");
  }
  refrescar();
  return { ok: "Categoría guardada." };
}
