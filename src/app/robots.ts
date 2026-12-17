import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/seo";

// Solo la tienda es pública; el app interno de socios no se indexa.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/login", "/pedidos", "/clientes", "/catalogo", "/insumos", "/gastos", "/cubo", "/drops", "/simulador", "/ajustes", "/resenas", "/suscriptores", "/popup", "/pagar/", "/api/", "/tienda/carrito", "/tienda/checkout", "/tienda/gracias", "/pedido/", "/tienda/pedido"] },
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
