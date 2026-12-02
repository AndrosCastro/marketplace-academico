// Inicio de sesión de estudiantes (RF-02). Si ya hay sesión, va directo al destino seguro (rutaSegura).
import Link from "next/link";
import { redirect } from "next/navigation";
import { usuarioActual } from "@/lib/sesion";
import { rutaSegura } from "@/lib/form";
import { FormLogin } from "@/components/forms/AuthForms";
import { PantallaAuth } from "@/components/PantallaAuth";
import { Aviso } from "@/components/ui";

export const metadata = { title: "Iniciar sesión" };

export default async function Login({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const next = rutaSegura(sp.next);
  if (await usuarioActual()) redirect(next);
  return (
    <PantallaAuth titulo="Bienvenido de vuelta" sub="Inicia sesión para solicitar y publicar servicios.">
      {sp.registrado && (
        <div className="mb-4">
          <Aviso>¡Cuenta creada! Ya puedes iniciar sesión.</Aviso>
        </div>
      )}
      {sp.next && (
        <div className="mb-4">
          <Aviso tipo="info">Inicia sesión para continuar.</Aviso>
        </div>
      )}
      <FormLogin next={next} />
      <p className="mt-6 border-t border-tinta/10 pt-4 text-center text-xs text-tinta/55">
        ¿Eres del equipo de studia?{" "}
        <Link href="/admin/login" className="font-semibold text-bosque-700 hover:underline">
          Entra al panel del equipo
        </Link>
      </p>
    </PantallaAuth>
  );
}
