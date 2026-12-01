// Categorías de servicio: nombre, ícono, orden y visibilidad (administrador y dueño).
import { prisma } from "@/lib/db";
import { requerirEquipo } from "@/lib/equipo/sesion";
import { guardarCategoria } from "../../acciones/catalogo";
import { Encabezado, Caja } from "../piezas";
import { FormAccion, Boton } from "../ui";

export const metadata = { title: "Categorías" };

export default async function Categorias() {
  await requerirEquipo("categorias");
  const categorias = await prisma.categoria.findMany({ orderBy: [{ orden: "asc" }, { nombre: "asc" }], include: { _count: { select: { servicios: true } } } });
  return (
    <>
      <Encabezado sup="Catálogo" titulo="Categorías" desc="El orden define cómo aparecen en el sitio. Ocultar una categoría la quita de los filtros, pero sus servicios siguen existiendo." />
      <Caja titulo="Nueva categoría" className="mb-6">
        <FormAccion accion={guardarCategoria} className="grid gap-2 sm:grid-cols-[80px_1fr_100px_auto]">
          <input name="icono" required maxLength={8} placeholder="🎨" className="campo text-center" aria-label="Ícono (emoji)" />
          <input name="nombre" required minLength={3} maxLength={60} placeholder="Nombre de la categoría" className="campo" aria-label="Nombre" />
          <input name="orden" type="number" min={0} max={999} defaultValue={50} className="campo" aria-label="Orden" />
          <Boton>Crear</Boton>
        </FormAccion>
      </Caja>
      <div className="tarjeta divide-y divide-tinta/10">
        {categorias.map((c) => (
          <FormAccion key={c.id} accion={guardarCategoria} className="grid items-center gap-2 px-4 py-3 sm:grid-cols-[70px_1fr_90px_auto_auto]">
            <input type="hidden" name="id" value={c.id} />
            <input name="icono" defaultValue={c.icono} required maxLength={8} className="campo text-center" aria-label={`Ícono de ${c.nombre}`} />
            <div>
              <input name="nombre" defaultValue={c.nombre} required minLength={3} maxLength={60} className="campo" aria-label={`Nombre de ${c.nombre}`} />
              <p className="mt-1 text-xs text-tinta/50">{c._count.servicios} servicios</p>
            </div>
            <input name="orden" type="number" min={0} max={999} defaultValue={c.orden} className="campo" aria-label={`Orden de ${c.nombre}`} />
            <label className="flex items-center gap-2 text-sm font-medium">
              <input type="checkbox" name="visible" defaultChecked={c.visible} className="h-4 w-4 accent-[var(--color-bosque-700)]" /> Visible
            </label>
            <Boton clase="btn-secundario">Guardar</Boton>
          </FormAccion>
        ))}
      </div>
    </>
  );
}
