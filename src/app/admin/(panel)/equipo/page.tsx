// Equipo y roles (solo el dueño): crear cuentas, cambiar rol, desactivar y reiniciar el autenticador.
import { prisma } from "@/lib/db";
import { requerirEquipo } from "@/lib/equipo/sesion";
import { NOMBRE_ROL } from "@/lib/equipo/permisos";
import { hace } from "@/lib/formato";
import { crearCuentaEquipo, cambiarRolEquipo, cambiarEstadoEquipo, reiniciarAutenticador } from "../../acciones/equipo";
import { Encabezado, Caja } from "../piezas";
import { FormAccion, Boton } from "../ui";

export const metadata = { title: "Equipo y roles" };

const PERMISOS_TEXTO = [
  ["Dueño", "Todo: equipo, roles y bitácora."],
  ["Administrador", "Moderación, catálogo, categorías, miembros y ajustes."],
  ["Moderador", "Moderación, reportes y catálogo académico."],
];

export default async function EquipoPanel() {
  const yo = await requerirEquipo("equipo");
  const equipo = await prisma.equipo.findMany({
    orderBy: [{ rol: "asc" }, { creado: "asc" }],
    include: { sesiones: { where: { etapa: "COMPLETA" }, orderBy: { ultimoUso: "desc" }, take: 1, select: { ultimoUso: true } } },
  });
  return (
    <>
      <Encabezado sup="Seguridad" titulo="Equipo y roles" desc="Cada persona entra con su contraseña y su propio Microsoft Authenticator. La contraseña temporal se entrega en persona, nunca por chat." />
      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        {PERMISOS_TEXTO.map(([r, t]) => (
          <div key={r} className="tarjeta p-4 text-sm">
            <p className="font-bold">{r}</p>
            <p className="text-tinta/65">{t}</p>
          </div>
        ))}
      </div>

      <Caja titulo="Agregar persona al equipo" className="mb-6">
        <FormAccion accion={crearCuentaEquipo} className="grid gap-2 sm:grid-cols-[1fr_1fr_160px_auto]">
          <input name="nombre" required minLength={3} maxLength={100} placeholder="Nombre completo" className="campo" aria-label="Nombre completo" />
          <input name="correo" type="email" required maxLength={150} placeholder="correo@ejemplo.com" className="campo" aria-label="Correo" />
          <select name="rol" className="campo" aria-label="Rol" defaultValue="MODERADOR">
            <option value="MODERADOR">Moderador</option>
            <option value="ADMIN">Administrador</option>
          </select>
          <Boton>Crear cuenta</Boton>
        </FormAccion>
      </Caja>

      <div className="space-y-3">
        {equipo.map((e) => {
          const soyYo = e.id === yo.id;
          return (
            <div key={e.id} className="tarjeta flex flex-wrap items-center justify-between gap-4 p-5">
              <div className="min-w-0">
                <p className="font-bold">
                  {e.nombre} {soyYo && <span className="text-tinta/50">(tú)</span>}
                </p>
                <p className="text-xs text-tinta/55">
                  {e.correo} · {e.totpActivo ? "🔐 Autenticador activo" : "⚠️ Sin autenticador"} ·{" "}
                  {e.sesiones[0] ? `última actividad ${hace(e.sesiones[0].ultimoUso)}` : "sin sesiones activas"}
                </p>
                <p className="mt-1 flex flex-wrap gap-1.5">
                  <span className="chip bg-bosque-100 text-bosque-800">{NOMBRE_ROL[e.rol]}</span>
                  {!e.activo && <span className="chip bg-red-100 text-red-700">Desactivada</span>}
                  {e.debeCambiarContrasenia && <span className="chip bg-mango-300 text-oscuro">Contraseña temporal</span>}
                </p>
              </div>
              {e.rol !== "DUENO" && !soyYo && (
                <div className="flex flex-wrap gap-2">
                  <FormAccion accion={cambiarRolEquipo}>
                    <input type="hidden" name="id" value={e.id} />
                    <input type="hidden" name="rol" value={e.rol === "ADMIN" ? "MODERADOR" : "ADMIN"} />
                    <Boton clase="btn-secundario px-3 py-1.5 text-xs">{e.rol === "ADMIN" ? "Quitar administrador" : "Hacer administrador"}</Boton>
                  </FormAccion>
                  <FormAccion accion={reiniciarAutenticador} confirmar={`¿Reiniciar el autenticador de ${e.nombre}? Verá un QR nuevo al entrar.`}>
                    <input type="hidden" name="id" value={e.id} />
                    <Boton clase="btn-secundario px-3 py-1.5 text-xs">Reiniciar autenticador</Boton>
                  </FormAccion>
                  <FormAccion accion={cambiarEstadoEquipo} confirmar={e.activo ? `¿Desactivar a ${e.nombre}? Se cerrarán sus sesiones.` : undefined}>
                    <input type="hidden" name="id" value={e.id} />
                    <input type="hidden" name="activo" value={e.activo ? "false" : "true"} />
                    <Boton clase={`${e.activo ? "btn-peligro" : "btn-secundario"} px-3 py-1.5 text-xs`}>{e.activo ? "Desactivar" : "Activar"}</Boton>
                  </FormAccion>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </>
  );
}
