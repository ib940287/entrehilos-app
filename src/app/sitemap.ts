import type { MetadataRoute } from "next";
import { piecesOfKind, publicProducts, shopKinds } from "./tienda/shop-data";
import { kindPath, viewPath } from "@/lib/landings";
import { publicUgc } from "@/lib/ugc";
import { SITE_URL, absUrl, productPath } from "@/lib/seo";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [products, ugc] = await Promise.all([publicProducts(), publicUgc()]);
  const now = new Date();
  // Secciones por tipo de pieza que tienen algo publicado (t-shirts, tank tops, carteras…).
  const kinds = shopKinds(products).filter((k) => piecesOfKind(products, k).length > 0);
  return [
    { url: `${SITE_URL}/`, lastModified: now, changeFrequency: "daily", priority: 1 },
    { url: absUrl(viewPath("coleccion")), lastModified: now, changeFrequency: "weekly", priority: 0.8 },
    { url: absUrl(viewPath("custom")), lastModified: now, changeFrequency: "weekly", priority: 0.8 },
    { url: absUrl(viewPath("regalos")), lastModified: now, changeFrequency: "weekly", priority: 0.8 },
    { url: absUrl(viewPath("todo")), lastModified: now, changeFrequency: "weekly", priority: 0.6 },
    { url: `${SITE_URL}/cambios-y-devoluciones`, lastModified: now, changeFrequency: "yearly", priority: 0.3 },
    ...(ugc.photos.length || ugc.reviews.length
      ? [{ url: `${SITE_URL}/clientas`, lastModified: now, changeFrequency: "weekly" as const, priority: 0.7, images: ugc.photos.slice(0, 50).map((p) => absUrl(p.image_url)) }]
      : []),
    ...kinds.map((k) => ({ url: absUrl(kindPath(k)), lastModified: now, changeFrequency: "weekly" as const, priority: 0.8 })),
    ...products.map((p) => ({
      url: absUrl(productPath(p)),
      lastModified: new Date(p.created_at),
      changeFrequency: "weekly" as const,
      priority: 0.9,
      ...(p.image_url && { images: [absUrl(p.image_url)] }),
    })),
  ];
}
