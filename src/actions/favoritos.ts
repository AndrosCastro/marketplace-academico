"use server";
// Favoritos: guardar o quitar un servicio de la lista personal. No se puede guardar uno propio
// (se revisa aquí y la base de datos también lo impide con el trigger trg_favorito_no_propio).
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requerirUsuario } from "@/lib/sesion";
import { type EstadoForm, str } from "@/lib/form";

export async function alternarFavorito(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const u = await requerirUsuario();
  const id = z.string().cuid().safeParse(str(fd, "servicioId"));
  if (!id.success) return { error: "Servicio inválido." };
  const s = await prisma.servicio.findUnique({ where: { id: id.data }, select: { proveedorId: true, estado: true } });
  if (!s) return { error: "El servicio ya no existe." };
  if (s.proveedorId === u.id) return { error: "No puedes guardar tu propio servicio." };

  const clave = { usuarioId_servicioId: { usuarioId: u.id, servicioId: id.data } };
  const existe = await prisma.favorito.findUnique({ where: clave });
  if (existe) await prisma.favorito.delete({ where: clave });
  else if (s.estado === "ACTIVO") await prisma.favorito.create({ data: { usuarioId: u.id, servicioId: id.data } });
  else return { error: "Este servicio no está disponible." };

  revalidatePath(`/servicios/${id.data}`);
  revalidatePath("/favoritos");
  return { ok: existe ? "Quitado de favoritos." : "Guardado en favoritos." };
}
