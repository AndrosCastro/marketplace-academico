// Ajustes del sitio (administrador y dueño): moderación previa, límite diario y WhatsApp de soporte.
import { requerirEquipo } from "@/lib/equipo/sesion";
import { leerAjustes } from "@/lib/ajustes";
import { guardarAjustes } from "../../acciones/sitio";
import { Encabezado, Caja } from "../piezas";
import { FormAccion, Boton } from "../ui";

export const metadata = { title: "Ajustes" };

export default async function Ajustes() {
  await requerirEquipo("ajustes");
  const a = await leerAjustes();
  return (
    <>
      <Encabezado sup="Configuración" titulo="Ajustes del sitio" desc="Los cambios aplican de inmediato y quedan en la bitácora con el antes → después." />
      <Caja>
        <FormAccion accion={guardarAjustes} className="space-y-6">
          <label className="flex items-start gap-4 rounded-xl border border-tinta/10 p-4">
            <input type="checkbox" name="moderacion_previa" defaultChecked={a.moderacion_previa === "true"} className="mt-1 h-5 w-5 accent-[var(--color-bosque-700)]" />
            <span>
              <span className="block font-bold">Moderación previa de servicios</span>
              <span className="text-sm text-tinta/65">
                Si está activada, cada servicio nuevo o editado queda <strong>en revisión</strong> hasta que un moderador lo aprueba. Si está apagada,
                se publica al instante (comportamiento de la SRS, RF-04) y la moderación se hace con reportes.
              </span>
            </span>
          </label>
          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label htmlFor="max" className="etiqueta">
                Máximo de publicaciones por estudiante al día
              </label>
              <input id="max" name="max_publicaciones_dia" type="number" min={1} max={200} required defaultValue={a.max_publicaciones_dia} className="campo" />
              <p className="mt-1.5 text-xs text-tinta/55">Evita el spam. Entre 1 y 200.</p>
            </div>
            <div>
              <label htmlFor="wa" className="etiqueta">
                WhatsApp de soporte
              </label>
              <input id="wa" name="whatsapp_soporte" type="tel" maxLength={20} defaultValue={a.whatsapp_soporte} placeholder="+504 9999-9999" className="campo" />
              <p className="mt-1.5 text-xs text-tinta/55">Se muestra en «Normas y privacidad». Vacío = no se muestra.</p>
            </div>
          </div>
          <Boton pendiente="Guardando…">Guardar ajustes</Boton>
        </FormAccion>
      </Caja>
    </>
  );
}
