// Inicio del panel: números clave, accesos rápidos, aviso de cambios del equipo (dueño) y últimos cambios.
import Link from "next/link";
import { prisma } from "@/lib/db";
import { requerirEquipo } from "@/lib/equipo/sesion";
import { puede, NOMBRE_ROL } from "@/lib/equipo/permisos";
import { hace } from "@/lib/formato";
import { Aviso } from "@/components/ui";
import { Encabezado, Caja, Dato, SinDatos } from "./piezas";

export const metadata = { title: "Inicio" };

export default async function InicioPanel({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const yo = await requerirEquipo("panel");
  const sp = await searchParams;
  const semana = new Date(Date.now() - 7 * 86400_000);
  const [enRevision, reportes, nuevos, activos, ultimos, yoDb] = await Promise.all([
    prisma.servicio.count({ where: { estado: "EN_REVISION" } }),
    prisma.reporte.count({ where: { estado: "ABIERTO" } }),
    prisma.usuario.count({ where: { fechaRegistro: { gte: semana } } }),
    prisma.servicio.count({ where: { estado: "ACTIVO" } }),
    prisma.bitacora.findMany({
      where: { equipoId: { not: null }, accion: { notIn: ["PANEL_LOGIN", "PANEL_LOGOUT"] } },
      orderBy: { fecha: "desc" },
      take: 6,
      include: { equipo: { select: { nombre: true } } },
    }),
    prisma.equipo.findUniqueOrThrow({ where: { id: yo.id }, select: { bitacoraVistaEn: true } }),
  ]);

  // Aviso para el dueño: cambios de OTRAS personas desde su última visita a la bitácora.
  let avisos: { nombre: string; cantidad: number; ultimo: Date; resumenes: string[] }[] = [];
  if (puede(yo.rol, "bitacora")) {
    const desde = yoDb.bitacoraVistaEn ?? semana;
    const filas = await prisma.bitacora.findMany({
      // equipoId <> yo (en SQL, esto también excluye los eventos de estudiantes, que tienen equipoId nulo)
      where: { equipoId: { not: yo.id }, fecha: { gt: desde }, accion: { notIn: ["PANEL_LOGIN", "PANEL_LOGOUT", "PANEL_LOGIN_FALLIDO", "PANEL_CODIGO_FALLIDO"] } },
      orderBy: { fecha: "desc" },
      include: { equipo: { select: { nombre: true } } },
    });
    const grupos = new Map<string, (typeof avisos)[number]>();
    for (const f of filas) {
      const n = f.equipo?.nombre ?? "—";
      const g = grupos.get(n) ?? { nombre: n, cantidad: 0, ultimo: f.fecha, resumenes: [] };
      g.cantidad++;
      if (g.resumenes.length < 3 && f.detalle) g.resumenes.push(f.detalle);
      grupos.set(n, g);
    }
    avisos = [...grupos.values()];
  }

  return (
    <>
      <Encabezado sup={NOMBRE_ROL[yo.rol]} titulo={`Hola, ${yo.nombre.split(" ")[0]}`} desc="Resumen de lo que necesita atención en studia." />
      {sp.error === "sin-permiso" && (
        <div className="mb-5">
          <Aviso tipo="error">Tu rol no tiene acceso a esa sección.</Aviso>
        </div>
      )}

      {avisos.length > 0 && (
        <section className="mb-6 rounded-2xl border border-mango-400 bg-mango-300/25 p-5" aria-label="Cambios del equipo">
          <p className="font-display text-lg font-bold">Cambios del equipo desde tu última revisión</p>
          <ul className="mt-3 space-y-3">
            {avisos.map((a) => (
              <li key={a.nombre} className="text-sm">
                <strong>{a.nombre}</strong> hizo {a.cantidad} {a.cantidad === 1 ? "cambio" : "cambios"} · el último {hace(a.ultimo)}
                <ul className="mt-1 list-disc pl-5 text-tinta/70">
                  {a.resumenes.map((r, i) => (
                    <li key={i}>{r}</li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
          <Link href="/admin/bitacora" className="mt-3 inline-block text-sm font-bold text-bosque-700 hover:underline">
            Ver todos los cambios →
          </Link>
        </section>
      )}

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <Dato etiqueta="En revisión" valor={enRevision} nota="servicios esperando moderación" />
        <Dato etiqueta="Reportes abiertos" valor={reportes} nota="por integridad u otros motivos" />
        <Dato etiqueta="Miembros nuevos" valor={nuevos} nota="en los últimos 7 días" />
        <Dato etiqueta="Servicios activos" valor={activos} nota="visibles en el catálogo" />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1fr_380px]">
        <Caja titulo="Últimos cambios del equipo">
          {ultimos.length === 0 ? (
            <SinDatos>Todavía no hay cambios registrados.</SinDatos>
          ) : (
            <ul className="divide-y divide-tinta/10">
              {ultimos.map((u) => (
                <li key={u.id} className="flex flex-wrap items-baseline justify-between gap-2 py-3 text-sm">
                  <span>
                    <strong>{u.equipo?.nombre ?? "—"}</strong> · {u.detalle ?? u.accion}
                  </span>
                  <span className="text-xs text-tinta/50">{hace(u.fecha)}</span>
                </li>
              ))}
            </ul>
          )}
        </Caja>
        <Caja titulo="Accesos rápidos">
          <div className="grid gap-2">
            <Link href="/admin/moderacion" className="btn-primario justify-between">
              Revisar servicios <span>{enRevision}</span>
            </Link>
            <Link href="/admin/reportes" className="btn-secundario justify-between">
              Atender reportes <span>{reportes}</span>
            </Link>
            {puede(yo.rol, "catalogo") && (
              <Link href="/admin/catalogo" className="btn-secundario">
                Editar catálogo académico
              </Link>
            )}
            {puede(yo.rol, "equipo") && (
              <Link href="/admin/equipo" className="btn-secundario">
                Equipo y roles
              </Link>
            )}
          </div>
        </Caja>
      </div>
    </>
  );
}
