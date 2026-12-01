// Consultas reutilizables para tarjetas de servicio. Nunca seleccionan correo, contraseña ni contacto (RNF-03).
import type { Prisma } from "@prisma/client";
import type { ServicioTarjeta } from "@/components/ui";

// Selección mínima para tarjetas: nunca incluye correo, contraseña ni contacto (RNF-03).
export const seleccionTarjeta = {
  id: true,
  titulo: true,
  descripcion: true,
  precio: true,
  unidadPrecio: true,
  modalidad: true,
  categoria: { select: { nombre: true, icono: true } },
  materia: { select: { nombre: true, carrera: { select: { universidad: { select: { siglas: true } } } } } },
  proveedor: { select: { id: true, nombre: true, reputacion: true, totalResenas: true } },
} satisfies Prisma.ServicioSelect;

type FilaTarjeta = Prisma.ServicioGetPayload<{ select: typeof seleccionTarjeta }>;

export function aTarjeta(s: FilaTarjeta): ServicioTarjeta {
  const { materia, ...resto } = s;
  return {
    ...resto,
    materia: materia ? { nombre: materia.nombre, siglas: materia.carrera.universidad.siglas } : null,
    precio: Number(s.precio),
    proveedor: { ...s.proveedor, reputacion: s.proveedor.reputacion === null ? null : Number(s.proveedor.reputacion) },
  };
}

export const num = (d: Prisma.Decimal | null | undefined) => (d === null || d === undefined ? null : Number(d));
