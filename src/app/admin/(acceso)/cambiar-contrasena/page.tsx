// Las cuentas nuevas del equipo reciben una contraseña temporal: aquí se cambia por una definitiva.
import { redirect } from "next/navigation";
import { equipoActual } from "@/lib/equipo/sesion";
import { FormContraseniaInicial } from "../formularios";

export default async function CambiarContraseniaInicial() {
  const e = await equipoActual();
  if (!e) redirect("/admin/login");
  if (e.etapa !== "COMPLETA") redirect("/admin/verificar");
  if (!e.debeCambiarContrasenia) redirect("/admin");
  return (
    <>
      <p className="mb-1 text-xs font-bold tracking-[0.18em] text-bosque-700 uppercase">Último paso</p>
      <h1 className="font-display text-2xl font-bold">Crea tu contraseña definitiva</h1>
      <p className="mt-1 mb-6 text-sm text-tinta/60">Tu cuenta tiene una contraseña temporal. Cámbiala para continuar.</p>
      <FormContraseniaInicial />
    </>
  );
}
