// Layout de las pantallas de acceso al panel (login, código, autenticador): tarjeta centrada con la marca.
import Link from "next/link";
import { LogoStudia } from "@/components/Logo";

export const metadata = { title: "Panel del equipo", robots: { index: false, follow: false } };

export default function LayoutAcceso({ children }: { children: React.ReactNode }) {
  return (
    <main className="fondo-grano flex min-h-dvh flex-col items-center justify-center gap-6 px-4 py-10">
      <Link href="/" aria-label="Ir al sitio de studia">
        <LogoStudia />
      </Link>
      <div className="tarjeta w-full max-w-md p-7 sm:p-9">{children}</div>
      <p className="max-w-sm text-center text-xs text-tinta/50">Acceso exclusivo para el equipo de studia. Todas las acciones quedan registradas.</p>
    </main>
  );
}
