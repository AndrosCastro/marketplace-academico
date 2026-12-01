// Paso 1 del panel: correo y contraseña del equipo (no sirven las cuentas de estudiante).
import { redirect } from "next/navigation";
import { equipoActual } from "@/lib/equipo/sesion";
import { FormLoginPanel } from "../formularios";

export default async function LoginPanel() {
  const e = await equipoActual();
  if (e?.etapa === "COMPLETA") redirect("/admin");
  return (
    <>
      <p className="mb-1 text-xs font-bold tracking-[0.18em] text-bosque-700 uppercase">Panel del equipo</p>
      <h1 className="font-display text-3xl font-bold">Iniciar sesión</h1>
      <p className="mt-1 mb-6 text-sm text-tinta/60">Después te pediremos el código de Microsoft Authenticator.</p>
      <FormLoginPanel />
    </>
  );
}
