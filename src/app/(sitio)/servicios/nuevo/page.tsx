// Publicar servicio (RF-04) con categoría y materia del catálogo académico.
import { prisma } from "@/lib/db";
import { requerirUsuario } from "@/lib/sesion";
import { FormServicio } from "@/components/forms/ServicioForms";
import { arbolAcademico } from "@/lib/catalogo-academico";
import { Titulo } from "@/components/ui";

export const metadata = { title: "Publicar servicio" };

export default async function NuevoServicio() {
  await requerirUsuario("/servicios/nuevo");
  const [categorias, arbol] = await Promise.all([
    prisma.categoria.findMany({ where: { visible: true }, orderBy: [{ orden: "asc" }, { nombre: "asc" }], select: { id: true, nombre: true, icono: true } }),
    arbolAcademico(),
  ]);
  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <Titulo sup="Publicar" desc="Cuéntale a la comunidad qué sabes hacer. Podrás editarlo o retirarlo cuando quieras.">
        Publica tu servicio
      </Titulo>
      <div className="tarjeta p-6 sm:p-8">
        <FormServicio categorias={categorias} arbol={arbol} />
      </div>
    </div>
  );
}
