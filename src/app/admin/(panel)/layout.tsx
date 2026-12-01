// Esqueleto del panel: menú por rol a la izquierda y contenido a la derecha.
// requerirEquipo() exige sesión completa (contraseña + autenticador) antes de mostrar nada.
import Link from "next/link";
import { prisma } from "@/lib/db";
import { requerirEquipo } from "@/lib/equipo/sesion";
import { puede, NOMBRE_ROL, type Permiso } from "@/lib/equipo/permisos";
import { salirDelPanel } from "../acciones/acceso";
import { LogoStudia } from "@/components/Logo";
import { SelectorTema } from "@/components/SelectorTema";
import { cookies } from "next/headers";
import { MenuPanel, type Seccion } from "./nav";

export const metadata = { title: { default: "Panel", template: "%s · Panel studia" }, robots: { index: false, follow: false } };

const SECCIONES: (Seccion & { permiso: Permiso })[] = [
  { href: "/admin", texto: "Inicio", icono: "🏠", permiso: "panel" },
  { href: "/admin/moderacion", texto: "Moderación", icono: "🛡️", permiso: "moderacion" },
  { href: "/admin/reportes", texto: "Reportes", icono: "⚑", permiso: "moderacion" },
  { href: "/admin/servicios", texto: "Servicios", icono: "📚", permiso: "moderacion" },
  { href: "/admin/catalogo", texto: "Catálogo académico", icono: "🎓", permiso: "catalogo" },
  { href: "/admin/categorias", texto: "Categorías", icono: "🏷️", permiso: "categorias" },
  { href: "/admin/miembros", texto: "Miembros", icono: "👥", permiso: "miembros" },
  { href: "/admin/ajustes", texto: "Ajustes", icono: "⚙️", permiso: "ajustes" },
  { href: "/admin/equipo", texto: "Equipo y roles", icono: "🔑", permiso: "equipo" },
  { href: "/admin/bitacora", texto: "Bitácora", icono: "📝", permiso: "bitacora" },
  { href: "/admin/cuenta", texto: "Mi cuenta", icono: "👤", permiso: "panel" },
];

export default async function LayoutPanel({ children }: { children: React.ReactNode }) {
  const yo = await requerirEquipo("panel");
  const [enRevision, reportes] = await Promise.all([
    prisma.servicio.count({ where: { estado: "EN_REVISION" } }),
    prisma.reporte.count({ where: { estado: "ABIERTO" } }),
  ]);
  const contadores: Record<string, number> = { "/admin/moderacion": enRevision, "/admin/reportes": reportes };
  const secciones = SECCIONES.filter((s) => puede(yo.rol, s.permiso)).map(({ permiso: _p, ...s }) => ({ ...s, contador: contadores[s.href] }));
  const t = (await cookies()).get("tema")?.value;
  const tema = t === "claro" || t === "oscuro" ? t : "sistema";

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-30 border-b border-tinta/10 bg-papel/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <Link href="/admin" aria-label="Inicio del panel">
              <LogoStudia compacto />
            </Link>
            <span className="chip hidden bg-tinta text-papel sm:inline-flex">Panel</span>
          </div>
          <div className="flex items-center gap-2">
            <SelectorTema inicial={tema} />
            <div className="hidden text-right leading-tight sm:block">
              <p className="text-sm font-bold">{yo.nombre}</p>
              <p className="text-xs text-tinta/55">{NOMBRE_ROL[yo.rol]}</p>
            </div>
            <Link href="/" className="btn-secundario hidden md:inline-flex">
              Ver sitio
            </Link>
            <form action={salirDelPanel}>
              <button className="btn-secundario">Salir</button>
            </form>
          </div>
        </div>
      </header>
      <div className="mx-auto grid w-full max-w-7xl flex-1 gap-6 px-4 py-6 sm:px-6 lg:grid-cols-[230px_1fr] lg:py-8">
        <aside className="min-w-0 lg:sticky lg:top-24 lg:self-start">
          <MenuPanel secciones={secciones} />
        </aside>
        <main id="contenido" className="min-w-0">
          {children}
        </main>
      </div>
    </div>
  );
}
