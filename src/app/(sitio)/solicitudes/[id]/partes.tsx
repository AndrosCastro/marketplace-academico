// Partes de la pantalla «Detalle de solicitud»: guía por estado, línea de tiempo, chat y tarjeta de la otra persona.
// Están separadas de page.tsx para que cada archivo tenga una sola responsabilidad.
import Link from "next/link";
import { etiquetaEstado, FLUJO_PRINCIPAL, chatHabilitado, contactoVisible, type Estado } from "@/lib/estados";
import { fecha, fechaHora, tamanoArchivo } from "@/lib/formato";
import { ACCEPT_ATTR, esImagen } from "@/lib/archivos";
import { ImagenChat } from "@/components/ImagenChat";
import { Avatar } from "@/components/ui";
import { FormChat } from "@/components/forms/SolicitudForms";

type Rol = "CLIENTE" | "PROVEEDOR";

/** Qué le toca hacer a cada parte en cada estado (recuadro amarillo). */
export const GUIA: Record<Estado, Record<Rol, string>> = {
  PENDIENTE: { CLIENTE: "Esperando que el proveedor acepte tu solicitud.", PROVEEDOR: "Revisa la solicitud y acéptala o recházala." },
  ACEPTADA: {
    CLIENTE: "¡Aceptada! Realiza el pago por adelantado por el medio acordado en el chat.",
    PROVEEDOR: "Coordina el pago con el cliente por el chat y confírmalo cuando lo recibas.",
  },
  PAGO_CONFIRMADO: { CLIENTE: "Pago confirmado. El proveedor ya puede iniciar el trabajo.", PROVEEDOR: "Pago confirmado: realiza el trabajo y márcalo como entregado." },
  ENTREGADA: { CLIENTE: "El proveedor entregó el trabajo. Confirma la recepción si todo está conforme.", PROVEEDOR: "Esperando que el cliente confirme la recepción." },
  COMPLETADA: { CLIENTE: "Servicio completado. ¡Califica tu experiencia!", PROVEEDOR: "Servicio completado. ¡Buen trabajo!" },
  RECHAZADA: { CLIENTE: "El proveedor rechazó esta solicitud.", PROVEEDOR: "Rechazaste esta solicitud." },
  CANCELADA: { CLIENTE: "Cancelaste esta solicitud.", PROVEEDOR: "El cliente canceló esta solicitud." },
};

/** Línea de tiempo de los 5 estados del flujo principal (RF-11). Los estados finales se muestran aparte. */
export function LineaTiempo({ estado, fechas }: { estado: Estado; fechas: Partial<Record<Estado, Date | null>> }) {
  const actual = FLUJO_PRINCIPAL.indexOf(estado);
  if (actual < 0) {
    return <p className="mt-6 rounded-xl bg-zinc-100 px-4 py-3 text-sm font-medium text-zinc-700">Estado final: {etiquetaEstado(estado)}</p>;
  }
  return (
    <ol className="mt-8 grid grid-cols-5 gap-1">
      {FLUJO_PRINCIPAL.map((e, i) => {
        const hecho = i <= actual;
        return (
          <li key={e} className="flex flex-col items-center text-center">
            <div className="flex w-full items-center">
              <span className={`h-1 flex-1 ${i === 0 ? "invisible" : hecho ? "bg-bosque-500" : "bg-tinta/10"}`} />
              <span
                className={`grid h-8 w-8 shrink-0 place-items-center rounded-full text-xs font-bold ${
                  i === actual ? "bg-mango-400 text-oscuro ring-4 ring-mango-300/40" : hecho ? "bg-bosque-600 text-white" : "bg-tinta/10 text-tinta/50"
                }`}
              >
                {hecho && i !== actual ? "✓" : i + 1}
              </span>
              <span className={`h-1 flex-1 ${i === FLUJO_PRINCIPAL.length - 1 ? "invisible" : i < actual ? "bg-bosque-500" : "bg-tinta/10"}`} />
            </div>
            <span className={`mt-2 text-[11px] leading-tight font-semibold sm:text-xs ${hecho ? "text-tinta" : "text-tinta/45"}`}>{etiquetaEstado(e)}</span>
            {fechas[e] && <span className="text-[10px] text-tinta/45">{fecha(fechas[e]!)}</span>}
          </li>
        );
      })}
    </ol>
  );
}

type Mensaje = { id: string; contenido: string | null; fechaEnvio: Date; remitenteId: string; archivoNombre: string | null; archivoTamano: number | null; archivoTipo: string | null };

/** Chat privado de la solicitud (RF-16, RN-12). Los archivos pasan por una ruta que revisa permisos; las imágenes se ven sin descargarlas. */
export function ChatSolicitud({ solicitudId, estado, mensajes, yoId, otraNombre }: { solicitudId: string; estado: Estado; mensajes: Mensaje[]; yoId: string; otraNombre: string }) {
  return (
    <section className="tarjeta flex flex-col overflow-hidden">
      <div className="flex items-center justify-between border-b border-tinta/10 px-6 py-4">
        <h2 className="font-display text-xl font-semibold">Chat de la solicitud</h2>
        <span className="text-xs text-tinta/50">🔒 Solo ustedes dos pueden verlo</span>
      </div>
      <div className="fondo-grano max-h-[480px] min-h-48 space-y-3 overflow-y-auto bg-papel/70 px-4 py-5 sm:px-6">
        {mensajes.length === 0 && <p className="py-10 text-center text-sm text-tinta/50">Aún no hay mensajes. ¡Saluda y coordina los detalles!</p>}
        {mensajes.map((m) => {
          const mio = m.remitenteId === yoId;
          return (
            <div key={m.id} className={`flex ${mio ? "justify-end" : "justify-start"}`}>
              <div className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm shadow-xs ${mio ? "rounded-br-sm bg-bosque-700 text-sobre-marca" : "rounded-bl-sm bg-superficie ring-1 ring-tinta/10"}`}>
                {!mio && <p className="mb-0.5 text-xs font-bold text-bosque-700">{otraNombre}</p>}
                {m.contenido && <p className="whitespace-pre-line break-words">{m.contenido}</p>}
                {m.archivoNombre && esImagen(m.archivoTipo) && (
                  <ImagenChat id={m.id} nombre={m.archivoNombre} tamano={tamanoArchivo(m.archivoTamano ?? 0)} />
                )}
                {m.archivoNombre && !esImagen(m.archivoTipo) && (
                  <a
                    href={`/api/archivos/${m.id}`}
                    className={`mt-1.5 flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold ${mio ? "bg-sobre-marca/15 hover:bg-sobre-marca/25" : "bg-bosque-50 hover:bg-bosque-100"}`}
                  >
                    📄 <span className="truncate">{m.archivoNombre}</span>
                    <span className="opacity-70">{tamanoArchivo(m.archivoTamano ?? 0)}</span>
                  </a>
                )}
                <p className={`mt-1 text-right text-[10px] ${mio ? "text-sobre-marca/70" : "text-tinta/45"}`}>{fechaHora(m.fechaEnvio)}</p>
              </div>
            </div>
          );
        })}
      </div>
      <div className="border-t border-tinta/10 bg-superficie p-4">
        {chatHabilitado(estado) ? (
          <FormChat solicitudId={solicitudId} accept={ACCEPT_ATTR} />
        ) : (
          <p className="text-center text-sm text-tinta/55">El chat está en solo lectura porque la solicitud terminó.</p>
        )}
      </div>
    </section>
  );
}

type Persona = { id: string; nombre: string; carrera: string | null; contacto: string | null };

/** Tarjeta de la otra persona. El WhatsApp solo aparece con el pago confirmado (RNF-03). */
export function TarjetaContraparte({ rol, otra, estado }: { rol: Rol; otra: Persona; estado: Estado }) {
  return (
    <div className="tarjeta p-6">
      <p className="mb-3 text-xs font-bold tracking-widest text-tinta/50 uppercase">{rol === "CLIENTE" ? "Proveedor" : "Cliente"}</p>
      <Link href={`/usuarios/${otra.id}`} className="flex items-center gap-3 hover:text-bosque-700">
        <Avatar id={otra.id} nombre={otra.nombre} tam={48} />
        <div>
          <p className="font-bold">{otra.nombre}</p>
          {otra.carrera && <p className="text-xs text-tinta/60">{otra.carrera}</p>}
        </div>
      </Link>
      <div className="mt-4 rounded-xl border border-tinta/10 p-3 text-sm">
        {!contactoVisible(estado) ? (
          <p className="text-tinta/55">🔒 El contacto externo se muestra cuando el pago está confirmado (RNF-03).</p>
        ) : otra.contacto ? (
          <>
            <p className="text-xs font-semibold text-tinta/55">WhatsApp / teléfono</p>
            <p className="font-bold">{otra.contacto}</p>
            <a href={`https://wa.me/${otra.contacto.replace(/\D/g, "")}`} target="_blank" rel="noopener noreferrer" className="mt-1 inline-block text-xs font-semibold text-bosque-700 hover:underline">
              Abrir WhatsApp ↗
            </a>
          </>
        ) : (
          <p className="text-tinta/55">Esta persona no registró un contacto externo. Usen el chat.</p>
        )}
      </div>
    </div>
  );
}
