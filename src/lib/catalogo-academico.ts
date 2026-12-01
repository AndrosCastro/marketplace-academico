// Árbol del catálogo académico (solo lo activo): universidad → carreras → materias.
// Se usa en los filtros del catálogo, al publicar un servicio y en el registro.
import "server-only";
import { prisma } from "@/lib/db";

export type ArbolAcademico = { id: number; siglas: string; nombre: string; carreras: { id: number; nombre: string; materias: { id: number; nombre: string }[] }[] }[];

export async function arbolAcademico(): Promise<ArbolAcademico> {
  return prisma.universidad.findMany({
    where: { activa: true },
    orderBy: { siglas: "asc" },
    select: {
      id: true,
      siglas: true,
      nombre: true,
      carreras: {
        where: { activa: true },
        orderBy: { nombre: "asc" },
        select: { id: true, nombre: true, materias: { where: { activa: true }, orderBy: { nombre: "asc" }, select: { id: true, nombre: true } } },
      },
    },
  });
}
