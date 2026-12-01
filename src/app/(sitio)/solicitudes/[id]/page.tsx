// Detalle de solicitud: estado, acciones según el rol, pago, contacto y chat (CU-03, CU-10, CU-11, CU-04)
import Link from "next/link";
import { prisma } from "@/lib/db";
import { requerirUsuario, bitacora } from "@/lib/sesion";
import { accionesDisponibles, chatHabilitado, type Estado } from "@/lib/estados";
import { fecha, fechaHora, lempiras } from "@/lib/formato";
import { BadgeEstado, Aviso, Vacio } from "@/components/ui";
import { AccionesSolicitud, FormPago, FormResena, AutoRefresco } from "@/components/forms/SolicitudForms";
import { GUIA, LineaTiempo, ChatSolicitud, TarjetaContraparte } from "./partes";

export const metadata = { title: "Detalle de solicitud" };

export default async function DetalleSolicitud({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const u = await requerirUsuario(`/solicitudes/${id}`);

  const s = await prisma.solicitud.findUnique({
    where: { id },
    include: {
      cliente: { select: { id: true, nombre: true, carrera: true, contacto: true } },
      servicio: {
        select: { id: true, titulo: true, unidadPrecio: true, proveedor: { select: { id: true, nombre: true, carrera: true, contacto: true } } },
      },
      resena: true,
      mensajes: {
        orderBy: { fechaEnvio: "asc" },
        take: 300,
        select: { id: true, contenido: true, fechaEnvio: true, remitenteId: true, archivoNombre: true, archivoTamano: true, archivoTipo: true },
      },
    },
  });

  // RN-12 / CP-18: un usuario ajeno no ve la solicitud (mismo mensaje si no existe, para no revelar nada)
  const rol = s ? (s.clienteId === u.id ? "CLIENTE" : s.servicio.proveedor.id === u.id ? "PROVEEDOR" : null) : null;
  if (!s || !rol) {
    if (s) await bitacora(u.id, "ACCESO_DENEGADO", `ver solicitud ${id}`);
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
        <Vacio titulo="Acceso denegado">
          Esta solicitud no existe o no participas en ella.{" "}
          <Link href="/solicitudes" className="font-semibold text-bosque-700 underline">
            Ir a mis solicitudes
          </Link>
        </Vacio>
      </div>
    );
  }

  const estado = s.estado as Estado;
  const otra = rol === "CLIENTE" ? s.servicio.proveedor : s.cliente;
  const acciones = accionesDisponibles(estado, rol);
  const fechasPaso: Partial<Record<Estado, Date | null>> = {
    PENDIENTE: s.fechaSolicitud,
    PAGO_CONFIRMADO: s.fechaPagoConfirmado,
    ENTREGADA: s.fechaEntrega,
    COMPLETADA: s.fechaFinalizacion,
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      {chatHabilitado(estado) && estado !== "COMPLETADA" && <AutoRefresco />}
      <Link href="/solicitudes" className="text-sm font-medium text-tinta/55 hover:text-tinta">
        ← Mis solicitudes
      </Link>

      <div className="mt-4 mb-6 space-y-2">
        {sp.creada && <Aviso>¡Solicitud enviada! El proveedor la verá en sus solicitudes recibidas.</Aviso>}
        {sp.ya && <Aviso tipo="info">Ya tienes una solicitud abierta para este servicio.</Aviso>}
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <div className="space-y-6">
          {/* Cabecera */}
          <section className="tarjeta p-6 sm:p-8">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-bold tracking-widest text-tinta/50 uppercase">{rol === "CLIENTE" ? "Solicitud enviada" : "Solicitud recibida"}</p>
                <Link href={`/servicios/${s.servicio.id}`} className="mt-1 block font-display text-2xl font-semibold hover:text-bosque-700 sm:text-3xl">
                  {s.servicio.titulo}
                </Link>
                <p className="mt-1 text-sm text-tinta/60">
                  {lempiras(s.precioAcordado)} {s.servicio.unidadPrecio === "HORA" ? "/ hora" : "/ servicio"} · Solicitada el {fecha(s.fechaSolicitud)}
                  {s.modalidad && ` · ${s.modalidad === "PRESENCIAL" ? "Presencial" : "Videoconferencia"}`}
                </p>
              </div>
              <BadgeEstado estado={estado} />
            </div>

            <LineaTiempo estado={estado} fechas={fechasPaso} />

            <div className="mt-6 rounded-xl bg-mango-300/25 px-4 py-3 text-sm font-medium text-tinta">👉 {GUIA[estado][rol]}</div>

            {s.mensajeInicial && (
              <div className="mt-5">
                <p className="text-xs font-bold tracking-widest text-tinta/50 uppercase">Lo que necesita el cliente</p>
                <p className="mt-1 whitespace-pre-line text-sm text-tinta/80">{s.mensajeInicial}</p>
              </div>
            )}

            <div className="mt-6 space-y-4">
              {acciones.includes("CONFIRMAR_PAGO") && <FormPago solicitudId={s.id} />}
              <AccionesSolicitud solicitudId={s.id} acciones={acciones} />
            </div>
          </section>

          <ChatSolicitud solicitudId={s.id} estado={estado} mensajes={s.mensajes} yoId={u.id} otraNombre={otra.nombre} />
        </div>

        {/* Lateral */}
        <aside className="space-y-5 lg:sticky lg:top-24 lg:self-start">
          <TarjetaContraparte rol={rol} otra={otra} estado={estado} />

          {s.fechaPagoConfirmado && (
            <div className="tarjeta p-6 text-sm">
              <p className="mb-2 text-xs font-bold tracking-widest text-tinta/50 uppercase">Pago</p>
              <p>
                <strong>Confirmado</strong> el {fechaHora(s.fechaPagoConfirmado)}
              </p>
              <p className="text-tinta/65">Medio: {s.metodoPago === "EFECTIVO" ? "Efectivo" : "Transferencia"}</p>
              {s.notaPago && <p className="text-tinta/65">Nota: {s.notaPago}</p>}
            </div>
          )}

          {estado === "COMPLETADA" && (
            <div className="tarjeta p-6">
              <p className="mb-3 font-display text-xl font-semibold">Calificación</p>
              {s.resena ? (
                <div>
                  <p className="text-2xl text-mango-500">
                    {"★".repeat(s.resena.calificacion)}
                    <span className="text-tinta/15">{"★".repeat(5 - s.resena.calificacion)}</span>
                  </p>
                  {s.resena.comentario && <p className="mt-2 text-sm text-tinta/80">“{s.resena.comentario}”</p>}
                  <p className="mt-2 text-xs text-tinta/50">Publicada el {fecha(s.resena.fechaResena)}</p>
                </div>
              ) : rol === "CLIENTE" ? (
                <FormResena solicitudId={s.id} />
              ) : (
                <p className="text-sm text-tinta/60">El cliente aún no ha calificado.</p>
              )}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
