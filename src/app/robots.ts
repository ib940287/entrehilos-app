import type { MetadataRoute } from "next";

// Solo la tienda es pública; el app interno de socios no se indexa.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/login", "/pedidos", "/clientes", "/catalogo", "/insumos", "/gastos", "/cubo", "/drops", "/simulador", "/ajustes", "/popup", "/pagar/", "/api/"] },
  };
}
