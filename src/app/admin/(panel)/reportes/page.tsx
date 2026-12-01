// Reportes de publicaciones. Los de "examen o tarea" (integridad académica) aparecen primero.
import Link from "next/link";
import { prisma } from "@/lib/db";
import { requerirEquipo } from "@/lib/equipo/sesion";
import { hace } from "@/lib/formato";
import { TIPO_REPORTE, PRIORIDAD_REPORTE as PRIORIDAD } from "@/lib/reportes";
import { resolverReporte } from "../../acciones/moderacion";
import { Encabezado, Caja, SinDatos } from "../piezas";
import { FormAccion, Boton } from "../ui";

export const metadata = { title: "Reportes" };

export default async function Reportes() {
  await requerirEquipo("moderacion");
  const [abiertos, cerrados] = await Promise.all([
    prisma.reporte.findMany({
      where: { estado: "ABIERTO" },
      include: {
        servicio: { select: { id: true, titulo: true, estado: true, proveedor: { select: { nombre: true } } } },
        reportante: { select: { nombre: true } },
      },
    }),
    prisma.reporte.findMany({
      where: { estado: { not: "ABIERTO" } },
      orderBy: { fechaResolucion: "desc" },
      take: 8,
      include: { servicio: { select: { titulo: true } }, resueltoPor: { select: { nombre: true } } },
    }),
  ]);
  abiertos.sort((a, b) => PRIORIDAD[a.tipo]! - PRIORIDAD[b.tipo]! || a.fecha.getTime() - b.fecha.getTime());

  return (
    <>
      <Encabezado sup="Moderación" titulo="Reportes" desc="Atiende primero los de integridad académica. Al actuar, se cierran todos los reportes abiertos de ese servicio." />
      {abiertos.length === 0 ? (
        <SinDatos>No hay reportes abiertos.</SinDatos>
      ) : (
        <ul className="space-y-4">
          {abiertos.map((r) => (
            <li key={r.id} className="tarjeta p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <span className={`chip ${r.tipo === "EXAMEN_O_TAREA" ? "bg-red-100 text-red-700" : "bg-mango-300/60 text-oscuro"}`}>{TIPO_REPORTE[r.tipo]}</span>
                  <Link href={`/servicios/${r.servicio.id}`} className="mt-2 block font-display text-lg font-bold hover:text-bosque-700">
                    {r.servicio.titulo}
                  </Link>
                  <p className="text-xs text-tinta/55">
                    De {r.servicio.proveedor.nombre} · reportado por {r.reportante.nombre} · {hace(r.fecha)}
                  </p>
                  <p className="mt-2 text-sm text-tinta/80">“{r.motivo}”</p>
                </div>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                {[
                  ["PAUSAR_SERVICIO", "Pausar servicio", "btn-peligro", "¿Retirar este servicio del catálogo?"],
                  ["SUSPENDER_VENDEDOR", "Suspender al vendedor", "btn-peligro", "¿Suspender la cuenta del vendedor? Se cerrarán sus sesiones."],
                  ["DESCARTAR", "Descartar", "btn-secundario", ""],
                ].map(([decision, texto, clase, confirmar]) => (
                  <FormAccion key={decision} accion={resolverReporte} confirmar={confirmar || undefined}>
                    <input type="hidden" name="id" value={r.id} />
                    <input type="hidden" name="decision" value={decision} />
                    <Boton clase={clase}>{texto}</Boton>
                  </FormAccion>
                ))}
              </div>
            </li>
          ))}
        </ul>
      )}
      {cerrados.length > 0 && (
        <Caja titulo="Atendidos recientemente" className="mt-8">
          <ul className="divide-y divide-tinta/10 text-sm">
            {cerrados.map((r) => (
              <li key={r.id} className="flex flex-wrap justify-between gap-2 py-2.5">
                <span>
                  {r.servicio.titulo} · <span className="text-tinta/60">{TIPO_REPORTE[r.tipo]}</span>
                </span>
                <span className="text-xs text-tinta/55">
                  {r.estado === "RESUELTO" ? "Resuelto" : "Descartado"} por {r.resueltoPor?.nombre ?? "—"} {r.fechaResolucion && hace(r.fechaResolucion)}
                </span>
              </li>
            ))}
          </ul>
        </Caja>
      )}
    </>
  );
}
