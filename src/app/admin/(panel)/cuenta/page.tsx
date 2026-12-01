// Mi cuenta del panel: cambiar contraseña, nuevos códigos de respaldo y cerrar sesión en otros dispositivos.
import { prisma } from "@/lib/db";
import { requerirEquipo } from "@/lib/equipo/sesion";
import { NOMBRE_ROL } from "@/lib/equipo/permisos";
import { cambiarMiContrasenia, nuevosCodigosRespaldo, cerrarOtrasSesiones } from "../../acciones/cuenta";
import { Encabezado, Caja } from "../piezas";
import { FormAccion, Boton } from "../ui";

export const metadata = { title: "Mi cuenta" };

export default async function MiCuenta() {
  const yo = await requerirEquipo("panel");
  const [libres, sesiones] = await Promise.all([
    prisma.codigoRespaldo.count({ where: { equipoId: yo.id, usadoEn: null } }),
    prisma.equipoSesion.count({ where: { equipoId: yo.id, etapa: "COMPLETA", expira: { gt: new Date() } } }),
  ]);
  return (
    <>
      <Encabezado sup={NOMBRE_ROL[yo.rol]} titulo="Mi cuenta" desc={`${yo.nombre} · ${yo.correo}`} />
      <div className="grid gap-6 xl:grid-cols-2">
        <Caja titulo="Cambiar contraseña">
          <FormAccion accion={cambiarMiContrasenia} className="space-y-3">
            {[
              ["actual", "Contraseña actual", "current-password"],
              ["nueva", "Nueva contraseña", "new-password"],
              ["confirmacion", "Confirmar nueva contraseña", "new-password"],
            ].map(([n, e, ac]) => (
              <div key={n}>
                <label htmlFor={`c-${n}`} className="etiqueta">
                  {e}
                </label>
                <input id={`c-${n}`} name={n} type="password" autoComplete={ac} required className="campo" />
              </div>
            ))}
            <Boton pendiente="Guardando…">Cambiar contraseña</Boton>
          </FormAccion>
        </Caja>
        <div className="space-y-6">
          <Caja titulo="Códigos de respaldo">
            <p className="mb-3 text-sm text-tinta/65">
              Te quedan <strong>{libres}</strong> de 8. Sirven para entrar si pierdes el celular. Generar nuevos invalida los anteriores; se muestran una sola vez.
            </p>
            <FormAccion accion={nuevosCodigosRespaldo} confirmar="¿Generar códigos nuevos? Los anteriores dejarán de servir.">
              <Boton clase="btn-secundario">Generar códigos nuevos</Boton>
            </FormAccion>
          </Caja>
          <Caja titulo="Sesiones">
            <p className="mb-3 text-sm text-tinta/65">
              Tienes <strong>{sesiones}</strong> {sesiones === 1 ? "sesión activa" : "sesiones activas"}. Si entraste desde un equipo prestado, cierra las demás.
            </p>
            <FormAccion accion={cerrarOtrasSesiones}>
              <Boton clase="btn-secundario">Cerrar sesión en otros dispositivos</Boton>
            </FormAccion>
          </Caja>
        </div>
      </div>
    </>
  );
}
