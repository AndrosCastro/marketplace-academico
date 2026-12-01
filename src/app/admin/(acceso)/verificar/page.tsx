// Paso 2 del panel: código de 6 dígitos de Microsoft Authenticator (o un código de respaldo).
import { redirect } from "next/navigation";
import { equipoActual } from "@/lib/equipo/sesion";
import { FormCodigo } from "../formularios";

export default async function VerificarCodigo() {
  const e = await equipoActual();
  if (!e) redirect("/admin/login");
  if (e.etapa === "COMPLETA") redirect("/admin");
  if (!e.totpActivo) redirect("/admin/configurar-2fa");
  return (
    <>
      <p className="mb-1 text-xs font-bold tracking-[0.18em] text-bosque-700 uppercase">Verificación en dos pasos</p>
      <h1 className="font-display text-3xl font-bold">Hola, {e.nombre.split(" ")[0]}</h1>
      <p className="mt-1 mb-6 text-sm text-tinta/60">
        Abre <strong>Microsoft Authenticator</strong> y escribe el código de la cuenta <strong>studia</strong> ({e.correo}).
      </p>
      <FormCodigo />
    </>
  );
}
