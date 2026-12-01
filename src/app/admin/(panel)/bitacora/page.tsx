// Bitácora (solo el dueño): quién hizo qué y cuándo, con el "antes → después" de cada cambio.
// Filtros combinables "Qué" y "Quién". Lo ocurrido desde tu última visita lleva la etiqueta NUEVO.
import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { requerirEquipo } from "@/lib/equipo/sesion";
import { fechaHora } from "@/lib/formato";
import { Encabezado, SinDatos } from "../piezas";

export const metadata = { title: "Bitácora" };

const ACCESOS = ["PANEL_LOGIN", "PANEL_LOGOUT", "PANEL_LOGIN_FALLIDO", "PANEL_CODIGO_FALLIDO", "LOGIN", "LOGOUT", "LOGIN_FALLIDO"];
const FILTROS: Record<string, { texto: string; where: Prisma.BitacoraWhereInput }> = {
  todo: { texto: "Todo", where: {} },
  cambios: { texto: "Solo cambios", where: { equipoId: { not: null }, accion: { notIn: ACCESOS } } },
  moderacion: { texto: "Moderación", where: { entidad: { in: ["servicio", "reporte"] } } },
  catalogo: { texto: "Catálogo", where: { entidad: { in: ["universidad", "carrera", "materia", "categoria"] } } },
  equipo: { texto: "Equipo", where: { accion: { startsWith: "EQUIPO_" } } },
  ajustes: { texto: "Ajustes y miembros", where: { entidad: { in: ["ajuste", "miembro"] } } },
  accesos: { texto: "Inicios de sesión", where: { accion: { in: ACCESOS } } },
  estudiantes: { texto: "Estudiantes", where: { usuarioId: { not: null } } },
};

const esAlerta = (a: string) => /FALLIDO|DENEGADO|RECHAZADO|SUSPENDIDO|DESACTIVADA/.test(a);

export default async function Bitacora({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const yo = await requerirEquipo("bitacora");
  const sp = await searchParams;
  const que = sp.que && sp.que in FILTROS ? sp.que : "cambios";
  const quien = sp.quien ?? "";

  const [eventos, equipo, yoDb] = await Promise.all([
    prisma.bitacora.findMany({
      where: { ...FILTROS[que]!.where, ...(quien ? { equipoId: quien } : {}) },
      orderBy: { fecha: "desc" },
      take: 120,
      include: { equipo: { select: { nombre: true } }, usuario: { select: { nombre: true } } },
    }),
    prisma.equipo.findMany({ select: { id: true, nombre: true }, orderBy: { nombre: "asc" } }),
    prisma.equipo.findUniqueOrThrow({ where: { id: yo.id }, select: { bitacoraVistaEn: true } }),
  ]);
  const vistaAntes = yoDb.bitacoraVistaEn ?? new Date(Date.now() - 7 * 86400_000);
  // Marca la visita: la etiqueta NUEVO y el aviso del Inicio se reinician desde ahora.
  await prisma.equipo.update({ where: { id: yo.id }, data: { bitacoraVistaEn: new Date() } });

  const enlace = (q: string, p: string) => `/admin/bitacora?que=${q}${p ? `&quien=${p}` : ""}`;

  return (
    <>
      <Encabezado sup="Seguridad" titulo="Bitácora" desc="Registro inmutable: la base de datos impide editarlo o borrarlo. Las contraseñas y códigos nunca se guardan; aparecen como •••." />
      <div className="tarjeta mb-5 space-y-3 p-4">
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Qué">
          <span className="w-14 text-xs font-bold tracking-wider text-tinta/50 uppercase">Qué</span>
          {Object.entries(FILTROS).map(([k, f]) => (
            <Link key={k} href={enlace(k, quien)} aria-current={k === que ? "true" : undefined} className={`chip ${k === que ? "bg-bosque-700 text-sobre-marca" : "bg-bosque-50 text-tinta hover:bg-bosque-100"}`}>
              {f.texto}
            </Link>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Quién">
          <span className="w-14 text-xs font-bold tracking-wider text-tinta/50 uppercase">Quién</span>
          <Link href={enlace(que, "")} className={`chip ${!quien ? "bg-bosque-700 text-sobre-marca" : "bg-bosque-50 text-tinta hover:bg-bosque-100"}`}>
            Todas las personas
          </Link>
          {equipo.map((e) => (
            <Link key={e.id} href={enlace(que, e.id)} className={`chip ${quien === e.id ? "bg-bosque-700 text-sobre-marca" : "bg-bosque-50 text-tinta hover:bg-bosque-100"}`}>
              {e.nombre} {e.id === yo.id && "(tú)"}
            </Link>
          ))}
        </div>
      </div>

      {eventos.length === 0 ? (
        <SinDatos>No hay registros con esos filtros.</SinDatos>
      ) : (
        <ul className="tarjeta divide-y divide-tinta/10">
          {eventos.map((e) => {
            const cambios = (e.cambios ?? null) as Record<string, [unknown, unknown]> | null;
            const nuevo = e.fecha > vistaAntes && e.equipoId !== yo.id;
            return (
              <li key={e.id} className="px-5 py-3 text-sm">
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <span className="font-mono text-xs text-tinta/50">{fechaHora(e.fecha)}</span>
                  {nuevo && <span className="chip bg-mango-400 py-0.5 text-[10px] text-oscuro">NUEVO</span>}
                  <span className={`font-mono text-xs font-bold ${esAlerta(e.accion) ? "text-red-700" : "text-bosque-700"}`}>{e.accion}</span>
                  <span className="font-semibold">
                    {e.equipo?.nombre ?? (e.usuario ? `${e.usuario.nombre} (estudiante)` : e.usuarioId === null && e.equipoId === null ? "—" : "Cuenta eliminada")}
                  </span>
                  {e.detalle && <span className="text-tinta/70">{e.detalle}</span>}
                </div>
                {cambios && Object.keys(cambios).length > 0 && (
                  <details className="mt-1.5">
                    <summary className="cursor-pointer text-xs font-semibold text-bosque-700">Ver qué cambió</summary>
                    <table className="mt-2 text-xs">
                      <tbody>
                        {Object.entries(cambios).map(([campo, [a, d]]) => (
                          <tr key={campo}>
                            <td className="py-0.5 pr-3 font-semibold">{campo}</td>
                            <td className="py-0.5 pr-2 text-red-700 line-through">{String(a ?? "—")}</td>
                            <td className="py-0.5 pr-2">→</td>
                            <td className="py-0.5 text-exito-800">{String(d ?? "—")}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </details>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
