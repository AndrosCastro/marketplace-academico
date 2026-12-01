// Esqueleto raíz: fuentes de la marca, tema claro/oscuro y metadatos. Cada zona (sitio y panel) pone su propio layout.
import type { Metadata, Viewport } from "next";
import { DM_Sans, Bricolage_Grotesque } from "next/font/google";
import { cookies } from "next/headers";
import "./globals.css";

// Tipografía de la marca studia: DM Sans (textos) y Bricolage Grotesque (títulos y logo)
const texto = DM_Sans({ subsets: ["latin"], variable: "--font-texto", display: "swap" });
const titulo = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-titulo", display: "swap" });

export const metadata: Metadata = {
  title: { default: "studia · Marketplace Académico", template: "%s · studia" },
  applicationName: "studia",
  description:
    "Publica, encuentra y solicita servicios entre estudiantes: tutorías, programación, diseño, proyectos y más, con reputación verificada por reseñas.",
  robots: { index: true, follow: true },
};

export const viewport: Viewport = { themeColor: "#1B2236", width: "device-width", initialScale: 1 };

// Todas las páginas dependen de la sesión: se renderizan en el servidor en cada petición.
export const dynamic = "force-dynamic";

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const tema = (await cookies()).get("tema")?.value;
  const dataTheme = tema === "oscuro" ? "dark" : tema === "claro" ? "light" : undefined;
  return (
    <html lang="es" className={`${texto.variable} ${titulo.variable}`} data-theme={dataTheme} suppressHydrationWarning>
      <body className="flex min-h-dvh flex-col">
        {children}
      </body>
    </html>
  );
}
