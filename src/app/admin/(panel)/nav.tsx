"use client";
// Menú lateral del panel. Recibe del servidor solo las secciones que el rol puede ver;
// cada página vuelve a revisar el permiso (ocultar un enlace no es seguridad).
import Link from "next/link";
import { usePathname } from "next/navigation";

export type Seccion = { href: string; texto: string; icono: string; contador?: number };

export function MenuPanel({ secciones }: { secciones: Seccion[] }) {
  const ruta = usePathname();
  return (
    <nav aria-label="Secciones del panel" className="flex gap-1 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible lg:pb-0">
      {secciones.map((s) => {
        const activa = s.href === "/admin" ? ruta === "/admin" : ruta.startsWith(s.href);
        return (
          <Link
            key={s.href}
            href={s.href}
            aria-current={activa ? "page" : undefined}
            className={`flex shrink-0 items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-semibold whitespace-nowrap transition ${
              activa ? "bg-bosque-700 text-sobre-marca shadow-sm" : "text-tinta/75 hover:bg-bosque-50 hover:text-tinta"
            }`}
          >
            <span aria-hidden className="w-5 text-center">
              {s.icono}
            </span>
            <span className="flex-1">{s.texto}</span>
            {s.contador ? (
              <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${activa ? "bg-sobre-marca/20" : "bg-mango-400 text-oscuro"}`}>{s.contador}</span>
            ) : null}
          </Link>
        );
      })}
    </nav>
  );
}
