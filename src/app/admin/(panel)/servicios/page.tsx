// Todos los servicios con búsqueda y filtro por estado. Desde aquí se pausan o reactivan.
import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { requerirEquipo } from "@/lib/equipo/sesion";
import { lempiras, fecha } from "@/lib/formato";
import { cambiarEstadoDesdePanel } from "../../acciones/moderacion";
import { Encabezado, SinDatos } from "../piezas";
import { FormAccion, Boton } from "../ui";

export const metadata = { title: "Servicios" };

const ESTADOS = { EN_REVISION: "En revisión", ACTIVO: "Activo", RECHAZADO: "Rechazado", RETIRADO: "Retirado" } as const;
const COLOR: Record<string, string> = {
  EN_REVISION: "bg-mango-300 text-oscuro",
  ACTIVO: "bg-exito-100 text-exito-800",
  RECHAZADO: "bg-red-100 text-red-700",
  RETIRADO: "bg-zinc-200 text-zinc-700",
};

export default async function ServiciosPanel({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requerirEquipo("moderacion");
  const sp = await searchParams;
  const q = (sp.q ?? "").trim().slice(0, 80);
  const estado = sp.estado && sp.estado in ESTADOS ? (sp.estado as keyof typeof ESTADOS) : undefined;
  const where: Prisma.ServicioWhereInput = {
    ...(q ? { OR: [{ titulo: { contains: q, mode: "insensitive" } }, { proveedor: { nombre: { contains: q, mode: "insensitive" } } }] } : {}),
    ...(estado ? { estado } : {}),
  };
  const servicios = await prisma.servicio.findMany({
    where,
    orderBy: { fechaPublicacion: "desc" },
    take: 100,
    select: { id: true, titulo: true, precio: true, estado: true, fechaPublicacion: true, proveedor: { select: { nombre: true } }, categoria: { select: { icono: true, nombre: true } } },
  });

  return (
    <>
      <Encabezado sup="Moderación" titulo="Servicios" desc="Busca por título o proveedor. Pausar retira el servicio del catálogo sin borrar su historial (RN-10)." />
      <form className="tarjeta mb-5 flex flex-wrap gap-2 p-3" role="search">
        <label htmlFor="q" className="sr-only">
          Buscar
        </label>
        <input id="q" name="q" defaultValue={q} placeholder="Título o proveedor…" className="campo min-w-0 flex-1" maxLength={80} />
        <label htmlFor="estado" className="sr-only">
          Estado
        </label>
        <select id="estado" name="estado" defaultValue={estado ?? ""} className="campo w-auto">
          <option value="">Todos los estados</option>
          {Object.entries(ESTADOS).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
        <button className="btn-primario">Filtrar</button>
      </form>

      {servicios.length === 0 ? (
        <SinDatos>No hay servicios con esos filtros.</SinDatos>
      ) : (
        <div className="tarjeta overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="border-b border-tinta/10 text-xs tracking-wider text-tinta/55 uppercase">
              <tr>
                <th className="px-5 py-3">Servicio</th>
                <th className="px-3 py-3">Precio</th>
                <th className="px-3 py-3">Estado</th>
                <th className="px-5 py-3 text-right">Acción</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-tinta/5">
              {servicios.map((s) => (
                <tr key={s.id}>
                  <td className="px-5 py-3">
                    <Link href={`/servicios/${s.id}`} className="font-semibold hover:text-bosque-700">
                      {s.titulo}
                    </Link>
                    <p className="text-xs text-tinta/55">
                      {s.categoria.icono} {s.categoria.nombre} · {s.proveedor.nombre} · {fecha(s.fechaPublicacion)}
                    </p>
                  </td>
                  <td className="px-3 py-3 font-semibold">{lempiras(s.precio)}</td>
                  <td className="px-3 py-3">
                    <span className={`chip ${COLOR[s.estado]}`}>{ESTADOS[s.estado]}</span>
                  </td>
                  <td className="px-5 py-3 text-right">
                    {(s.estado === "ACTIVO" || s.estado === "RETIRADO") && (
                      <FormAccion accion={cambiarEstadoDesdePanel} confirmar={s.estado === "ACTIVO" ? "¿Pausar este servicio? Saldrá del catálogo." : undefined}>
                        <input type="hidden" name="id" value={s.id} />
                        <input type="hidden" name="estado" value={s.estado === "ACTIVO" ? "RETIRADO" : "ACTIVO"} />
                        <Boton clase={`${s.estado === "ACTIVO" ? "btn-peligro" : "btn-secundario"} px-3 py-1.5 text-xs`}>{s.estado === "ACTIVO" ? "Pausar" : "Reactivar"}</Boton>
                      </FormAccion>
                    )}
                    {s.estado === "EN_REVISION" && (
                      <Link href="/admin/moderacion" className="text-xs font-semibold text-bosque-700 hover:underline">
                        Revisar →
                      </Link>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
