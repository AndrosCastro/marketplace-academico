// Layout del sitio público y del área del estudiante: barra de navegación, contenido y pie de página.
import Link from "next/link";
import { Navbar } from "@/components/Navbar";

export default function LayoutSitio({ children }: { children: React.ReactNode }) {
  return (
    <>
      <a href="#contenido" className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-superficie focus:px-3 focus:py-2">
        Saltar al contenido
      </a>
      <Navbar />
      <main id="contenido" className="flex-1">
        {children}
      </main>
      <footer className="mt-16 border-t border-tinta/10 bg-superficie/60">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-8 text-sm text-tinta/60 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p>
            <span className="font-display font-extrabold text-tinta">studia</span> · Marketplace Académico · Ingeniería de Software I · Universidad Tecnológica de Honduras
          </p>
          <div className="flex gap-4">
            <Link href="/normas" className="hover:text-tinta">
              Normas y privacidad
            </Link>
            <Link href="/servicios" className="hover:text-tinta">
              Catálogo
            </Link>
          </div>
        </div>
      </footer>
    </>
  );
}
