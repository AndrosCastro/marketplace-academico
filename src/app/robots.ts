// robots.txt: deja indexar el sitio público y excluye las zonas privadas y el panel.
import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: ["/", "/servicios"], disallow: ["/admin", "/perfil", "/solicitudes", "/mis-servicios", "/api/"] },
  };
}
