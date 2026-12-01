// Catálogo académico: universidades → carreras → materias. Se agregan, activan/desactivan o eliminan.
// Eliminar solo funciona si no tiene "hijos" (la base lo impide con ON DELETE RESTRICT); si no, se desactiva.
import { prisma } from "@/lib/db";
import { requerirEquipo } from "@/lib/equipo/sesion";
import { crearUniversidad, crearCarrera, crearMateria, alternarActivo, eliminarDelCatalogo } from "../../acciones/catalogo";
import { Encabezado, Caja } from "../piezas";
import { FormAccion, Boton } from "../ui";

export const metadata = { title: "Catálogo académico" };

function Acciones({ tipo, id, activa }: { tipo: "universidad" | "carrera" | "materia"; id: number; activa: boolean }) {
  return (
    <span className="flex shrink-0 gap-1.5">
      <FormAccion accion={alternarActivo}>
        <input type="hidden" name="tipo" value={tipo} />
        <input type="hidden" name="id" value={id} />
        <input type="hidden" name="activa" value={activa ? "false" : "true"} />
        <Boton clase="btn-secundario px-2.5 py-1 text-xs">{activa ? "Desactivar" : "Activar"}</Boton>
      </FormAccion>
      <FormAccion accion={eliminarDelCatalogo} confirmar={`¿Eliminar esta ${tipo}? No se puede deshacer.`}>
        <input type="hidden" name="tipo" value={tipo} />
        <input type="hidden" name="id" value={id} />
        <Boton clase="btn-peligro px-2.5 py-1 text-xs">Eliminar</Boton>
      </FormAccion>
    </span>
  );
}

export default async function CatalogoAcademico() {
  await requerirEquipo("catalogo");
  const universidades = await prisma.universidad.findMany({
    orderBy: { siglas: "asc" },
    include: {
      carreras: {
        orderBy: { nombre: "asc" },
        include: { materias: { orderBy: { nombre: "asc" }, include: { _count: { select: { servicios: true } } } } },
      },
    },
  });

  return (
    <>
      <Encabezado
        sup="Catálogo"
        titulo="Universidades, carreras y materias"
        desc="Con esto los estudiantes filtran servicios por materia. Desactivar oculta un elemento de los filtros sin perder el historial."
      />

      <Caja titulo="Agregar universidad" className="mb-6">
        <FormAccion accion={crearUniversidad} className="grid gap-2 sm:grid-cols-[2fr_1fr_1fr_auto]">
          <input name="nombre" required minLength={3} maxLength={120} placeholder="Nombre (ej. Universidad Tecnológica de Honduras)" className="campo" aria-label="Nombre de la universidad" />
          <input name="siglas" required minLength={2} maxLength={12} placeholder="Siglas (UTH)" className="campo" aria-label="Siglas" />
          <input name="dominio" maxLength={60} placeholder="Dominio de correo (uth.hn)" className="campo" aria-label="Dominio de correo" />
          <Boton>Agregar</Boton>
        </FormAccion>
      </Caja>

      <div className="space-y-5">
        {universidades.map((u) => (
          <details key={u.id} className="tarjeta group overflow-hidden" open={universidades.length <= 2}>
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4 [&::-webkit-details-marker]:hidden">
              <span className="min-w-0">
                <span className="font-display text-lg font-bold">
                  {u.siglas} · {u.nombre}
                </span>
                <span className="ml-2 text-xs text-tinta/55">
                  {u.carreras.length} carreras {u.dominioCorreo && `· @${u.dominioCorreo}`}
                </span>
                {!u.activa && <span className="chip ml-2 bg-zinc-200 text-zinc-700">Inactiva</span>}
              </span>
              <Acciones tipo="universidad" id={u.id} activa={u.activa} />
            </summary>
            <div className="space-y-4 border-t border-tinta/10 bg-papel/50 px-5 py-4">
              {u.carreras.map((c) => (
                <div key={c.id} className="rounded-xl bg-superficie p-4 ring-1 ring-tinta/10">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-semibold">
                      🎓 {c.nombre} {!c.activa && <span className="chip ml-1 bg-zinc-200 text-zinc-700">Inactiva</span>}
                    </p>
                    <Acciones tipo="carrera" id={c.id} activa={c.activa} />
                  </div>
                  <ul className="mt-3 space-y-1.5">
                    {c.materias.map((m) => (
                      <li key={m.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg px-2 py-1 text-sm hover:bg-bosque-50/60">
                        <span>
                          📚 {m.nombre} {m.codigo && <span className="text-xs text-tinta/50">({m.codigo})</span>}
                          <span className="ml-1 text-xs text-tinta/50">· {m._count.servicios} servicios</span>
                          {!m.activa && <span className="chip ml-1 bg-zinc-200 text-zinc-700">Inactiva</span>}
                        </span>
                        <Acciones tipo="materia" id={m.id} activa={m.activa} />
                      </li>
                    ))}
                  </ul>
                  <FormAccion accion={crearMateria} className="mt-3 flex flex-wrap gap-2">
                    <input type="hidden" name="carreraId" value={c.id} />
                    <input name="nombre" required minLength={3} maxLength={120} placeholder="Nueva materia" className="campo min-w-0 flex-1 py-2" aria-label={`Nueva materia de ${c.nombre}`} />
                    <input name="codigo" maxLength={20} placeholder="Código" className="campo w-28 py-2" aria-label="Código de la materia" />
                    <Boton clase="btn-secundario py-2">+ Materia</Boton>
                  </FormAccion>
                </div>
              ))}
              <FormAccion accion={crearCarrera} className="flex flex-wrap gap-2">
                <input type="hidden" name="universidadId" value={u.id} />
                <input name="nombre" required minLength={3} maxLength={120} placeholder={`Nueva carrera de ${u.siglas}`} className="campo min-w-0 flex-1" aria-label={`Nueva carrera de ${u.siglas}`} />
                <Boton clase="btn-secundario">+ Carrera</Boton>
              </FormAccion>
            </div>
          </details>
        ))}
      </div>
    </>
  );
}
