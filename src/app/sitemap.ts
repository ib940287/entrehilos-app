import type { MetadataRoute } from "next";
import { publicProducts } from "./tienda/shop-data";
import { SITE_URL, absUrl, productPath } from "@/lib/seo";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const products = await publicProducts();
  const now = new Date();
  const kinds = [...new Set(products.filter((p) => p.line === "coleccion").map((p) => p.kind))];
  return [
    { url: `${SITE_URL}/`, lastModified: now, changeFrequency: "daily", priority: 1 },
    { url: `${SITE_URL}/?ver=coleccion`, lastModified: now, changeFrequency: "weekly", priority: 0.8 },
    ...(products.some((p) => p.line !== "coleccion") ? [{ url: `${SITE_URL}/?ver=custom`, lastModified: now, changeFrequency: "weekly" as const, priority: 0.8 }] : []),
    ...kinds.map((k) => ({ url: `${SITE_URL}/?tipo=${k}`, lastModified: now, changeFrequency: "weekly" as const, priority: 0.7 })),
    ...products.map((p) => ({
      url: absUrl(productPath(p)),
      lastModified: new Date(p.created_at),
      changeFrequency: "weekly" as const,
      priority: 0.9,
      ...(p.image_url && { images: [absUrl(p.image_url)] }),
    })),
  ];
}
