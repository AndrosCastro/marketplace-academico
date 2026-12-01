// Cola de moderación: servicios "en revisión" que esperan aprobación (RN-11, integridad académica).
// Rechazar exige un motivo (también lo exige la base de datos con un CHECK).
import Link from "next/link";
import { prisma } from "@/lib/db";
import { requerirEquipo } from "@/lib/equipo/sesion";
import { moderacionPreviaActiva } from "@/lib/ajustes";
import { lempiras, hace } from "@/lib/formato";
import { aprobarServicio, rechazarServicio } from "../../acciones/moderacion";
import { Encabezado, SinDatos } from "../piezas";
import { FormAccion, Boton } from "../ui";

export const metadata = { title: "Moderación" };

export default async function Moderacion() {
  await requerirEquipo("moderacion");
  const [cola, activa, recientes] = await Promise.all([
    prisma.servicio.findMany({
      where: { estado: "EN_REVISION" },
      orderBy: { fechaModificacion: "asc" }, // primero lo que lleva más tiempo esperando
      include: {
        categoria: { select: { nombre: true, icono: true } },
        materia: { select: { nombre: true, carrera: { select: { nombre: true, universidad: { select: { siglas: true } } } } } },
        proveedor: { select: { nombre: true, correo: true } },
      },
    }),
    moderacionPreviaActiva(),
    prisma.servicio.findMany({
      where: { estado: { in: ["ACTIVO", "RECHAZADO"] }, revisadoPorId: { not: null } },
      orderBy: { fechaRevision: "desc" },
      take: 5,
      select: { id: true, titulo: true, estado: true, motivoRechazo: true, fechaRevision: true, revisadoPor: { select: { nombre: true } } },
    }),
  ]);

  return (
    <>
      <Encabezado
        sup="Moderación"
        titulo="Servicios en revisión"
        desc={
          <>
            Moderación previa:{" "}
            <strong className={activa ? "text-exito-800" : "text-tinta"}>{activa ? "activada" : "desactivada"}</strong>. Con ella activada, cada
            servicio nuevo o editado espera aquí tu aprobación antes de aparecer en el catálogo.{" "}
            <Link href="/admin/ajustes" className="font-semibold text-bosque-700 underline">
              Cambiar en Ajustes
            </Link>
          </>
        }
      />

      {cola.length === 0 ? (
        <SinDatos>No hay servicios esperando revisión. 🎉</SinDatos>
      ) : (
        <ul className="space-y-4">
          {cola.map((s) => (
            <li key={s.id} className="tarjeta p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-tinta/55">
                    {s.categoria.icono} {s.categoria.nombre}
                    {s.materia && ` · 📚 ${s.materia.nombre} (${s.materia.carrera.universidad.siglas})`} · enviado {hace(s.fechaModificacion ?? s.fechaPublicacion)}
                  </p>
                  <h2 className="mt-1 font-display text-xl font-bold">{s.titulo}</h2>
                  <p className="text-sm text-tinta/60">
                    {s.proveedor.nombre} · {s.proveedor.correo} · {lempiras(s.precio)} / {s.unidadPrecio === "HORA" ? "hora" : "servicio"}
                  </p>
                </div>
                <span className="chip bg-mango-300 text-oscuro">En revisión</span>
              </div>
              <p className="mt-3 max-h-40 overflow-auto rounded-xl bg-bosque-50/50 p-3 text-sm whitespace-pre-line text-tinta/85">{s.descripcion}</p>
              <div className="mt-4 grid gap-3 md:grid-cols-[auto_1fr]">
                <FormAccion accion={aprobarServicio}>
                  <input type="hidden" name="id" value={s.id} />
                  <Boton pendiente="Aprobando…">✓ Aprobar</Boton>
                </FormAccion>
                <FormAccion accion={rechazarServicio} className="flex flex-wrap gap-2">
                  <input type="hidden" name="id" value={s.id} />
                  <label htmlFor={`motivo-${s.id}`} className="sr-only">
                    Motivo del rechazo
                  </label>
                  <input
                    id={`motivo-${s.id}`}
                    name="motivo"
                    required
                    minLength={5}
                    maxLength={300}
                    placeholder="Motivo del rechazo (obligatorio)"
                    className="campo min-w-0 flex-1"
                  />
                  <Boton clase="btn-peligro" pendiente="Rechazando…">
                    Rechazar
                  </Boton>
                </FormAccion>
              </div>
            </li>
          ))}
        </ul>
      )}

      {recientes.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-3 font-display text-lg font-bold">Revisados recientemente</h2>
          <ul className="tarjeta divide-y divide-tinta/10">
            {recientes.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-sm">
                <span>
                  <strong>{r.titulo}</strong>
                  {r.motivoRechazo && <span className="text-tinta/60"> — {r.motivoRechazo}</span>}
                </span>
                <span className="flex items-center gap-2 text-xs text-tinta/55">
                  <span className={`chip ${r.estado === "ACTIVO" ? "bg-exito-100 text-exito-800" : "bg-red-100 text-red-700"}`}>{r.estado === "ACTIVO" ? "Aprobado" : "Rechazado"}</span>
                  {r.revisadoPor?.nombre} · {r.fechaRevision && hace(r.fechaRevision)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
