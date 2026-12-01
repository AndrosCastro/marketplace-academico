// Miembros (estudiantes): buscar, ver su actividad y suspender o reactivar la cuenta.
import Link from "next/link";
import { prisma } from "@/lib/db";
import { requerirEquipo } from "@/lib/equipo/sesion";
import { fecha } from "@/lib/formato";
import { cambiarEstadoMiembro } from "../../acciones/sitio";
import { Encabezado, SinDatos } from "../piezas";
import { FormAccion, Boton } from "../ui";

export const metadata = { title: "Miembros" };

export default async function Miembros({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requerirEquipo("miembros");
  const q = ((await searchParams).q ?? "").trim().slice(0, 80);
  const miembros = await prisma.usuario.findMany({
    where: q ? { OR: [{ nombre: { contains: q, mode: "insensitive" } }, { correo: { contains: q, mode: "insensitive" } }] } : {},
    orderBy: { fechaRegistro: "desc" },
    take: 60,
    select: {
      id: true,
      nombre: true,
      correo: true,
      activo: true,
      fechaRegistro: true,
      reputacion: true,
      universidad: { select: { siglas: true } },
      _count: { select: { servicios: true, solicitudes: true, reportes: true } },
    },
  });
  return (
    <>
      <Encabezado sup="Comunidad" titulo="Miembros" desc="Suspender cierra todas las sesiones del estudiante al instante y le impide entrar." />
      <form className="tarjeta mb-5 flex gap-2 p-3" role="search">
        <label htmlFor="q" className="sr-only">
          Buscar miembro
        </label>
        <input id="q" name="q" defaultValue={q} placeholder="Nombre o correo…" className="campo flex-1" maxLength={80} />
        <button className="btn-primario">Buscar</button>
      </form>
      {miembros.length === 0 ? (
        <SinDatos>No hay miembros con esa búsqueda.</SinDatos>
      ) : (
        <div className="tarjeta overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="border-b border-tinta/10 text-xs tracking-wider text-tinta/55 uppercase">
              <tr>
                <th className="px-5 py-3">Miembro</th>
                <th className="px-3 py-3">Actividad</th>
                <th className="px-3 py-3">Estado</th>
                <th className="px-5 py-3 text-right">Acción</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-tinta/5">
              {miembros.map((m) => (
                <tr key={m.id}>
                  <td className="px-5 py-3">
                    <Link href={`/usuarios/${m.id}`} className="font-semibold hover:text-bosque-700">
                      {m.nombre}
                    </Link>
                    <p className="text-xs text-tinta/55">
                      {m.correo} {m.universidad && `· ${m.universidad.siglas}`} · desde {fecha(m.fechaRegistro)}
                    </p>
                  </td>
                  <td className="px-3 py-3 text-xs text-tinta/70">
                    {m._count.servicios} servicios · {m._count.solicitudes} solicitudes · ★ {m.reputacion?.toString() ?? "—"}
                  </td>
                  <td className="px-3 py-3">
                    <span className={`chip ${m.activo ? "bg-exito-100 text-exito-800" : "bg-red-100 text-red-700"}`}>{m.activo ? "Activa" : "Suspendida"}</span>
                  </td>
                  <td className="px-5 py-3 text-right">
                    <FormAccion accion={cambiarEstadoMiembro} confirmar={m.activo ? `¿Suspender a ${m.nombre}? Se cerrarán sus sesiones.` : undefined}>
                      <input type="hidden" name="id" value={m.id} />
                      <input type="hidden" name="activo" value={m.activo ? "false" : "true"} />
                      <Boton clase={`${m.activo ? "btn-peligro" : "btn-secundario"} px-3 py-1.5 text-xs`}>{m.activo ? "Suspender" : "Reactivar"}</Boton>
                    </FormAccion>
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
