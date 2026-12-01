// Middleware: política de seguridad de contenido (CSP) con nonce por petición
// y redirección temprana de rutas privadas (estudiantes y panel) cuando no hay cookie de sesión.
// La verificación real de la sesión se hace en el servidor (src/lib/sesion.ts).
import { NextResponse, type NextRequest } from "next/server";

const RUTAS_PRIVADAS = ["/perfil", "/mis-servicios", "/solicitudes", "/servicios/nuevo", "/favoritos"];
const PROD = process.env.NODE_ENV === "production";
const COOKIE = PROD ? "__Host-mk_sesion" : "mk_sesion"; // estudiantes
const COOKIE_PANEL = PROD ? "__Host-studia_panel" : "studia_panel"; // equipo del panel
const ACCESO_PANEL = ["/admin/login", "/admin/verificar", "/admin/configurar-2fa", "/admin/cambiar-contrasena"];

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  const esPrivada =
    RUTAS_PRIVADAS.some((r) => pathname === r || pathname.startsWith(r + "/")) || /^\/servicios\/[^/]+\/editar$/.test(pathname);
  // Panel: sin cookie del equipo, directo al inicio de sesión del panel (la de estudiante no sirve).
  const esPanel = pathname === "/admin" || pathname.startsWith("/admin/");
  if (esPanel && !ACCESO_PANEL.includes(pathname) && !req.cookies.get(COOKIE_PANEL)) {
    const url = req.nextUrl.clone();
    url.pathname = "/admin/login";
    url.search = "";
    return NextResponse.redirect(url);
  }

  if (esPrivada && !req.cookies.get(COOKIE)) {
    const url = req.nextUrl.clone();
    url.pathname = "/login";
    url.search = `?next=${encodeURIComponent(pathname)}`;
    return NextResponse.redirect(url);
  }

  const nonce = btoa(crypto.randomUUID());
  const dev = process.env.NODE_ENV !== "production";
  const csp = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");

  const reqHeaders = new Headers(req.headers);
  reqHeaders.set("x-nonce", nonce);
  reqHeaders.set("Content-Security-Policy", csp);

  const res = NextResponse.next({ request: { headers: reqHeaders } });
  res.headers.set("Content-Security-Policy", csp);
  // Las páginas privadas no deben quedar en caché (CP-05: volver atrás tras cerrar sesión)
  if (esPrivada || esPanel) res.headers.set("Cache-Control", "no-store, max-age=0");
  // El panel nunca debe aparecer en buscadores.
  if (esPanel) res.headers.set("X-Robots-Tag", "noindex, nofollow");
  return res;
}

export const config = {
  matcher: [
    {
      source: "/((?!_next/static|_next/image|favicon.ico|icon.svg|robots.txt).*)",
      missing: [{ type: "header", key: "next-router-prefetch" }],
    },
  ],
};
