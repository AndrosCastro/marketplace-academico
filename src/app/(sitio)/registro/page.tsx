// Registro de cuenta (RF-01) con universidad opcional (o detectada por el dominio del correo).
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { usuarioActual } from "@/lib/sesion";
import { FormRegistro } from "@/components/forms/AuthForms";
import { PantallaAuth } from "@/components/PantallaAuth";

export const metadata = { title: "Crear cuenta" };

export default async function Registro() {
  if (await usuarioActual()) redirect("/servicios");
  const dominios = (process.env.ALLOWED_EMAIL_DOMAINS ?? "")
    .split(",")
    .map((d) => d.trim())
    .filter(Boolean);
  const universidades = await prisma.universidad.findMany({ where: { activa: true }, orderBy: { siglas: "asc" }, select: { id: true, siglas: true, nombre: true } });
  return (
    <PantallaAuth titulo="Crea tu cuenta" sub="Una sola cuenta para ofrecer y contratar servicios (RN-01).">
      <FormRegistro dominios={dominios} universidades={universidades} />
    </PantallaAuth>
  );
}
