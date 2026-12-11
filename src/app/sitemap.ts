import type { MetadataRoute } from "next";
import { publicProducts } from "./tienda/shop-data";
import { publicUgc } from "@/lib/ugc";
import { SITE_URL, absUrl, productPath } from "@/lib/seo";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [products, ugc] = await Promise.all([publicProducts(), publicUgc()]);
  const now = new Date();
  const kinds = [...new Set(products.filter((p) => p.line === "coleccion").map((p) => p.kind))];
  return [
    { url: `${SITE_URL}/`, lastModified: now, changeFrequency: "daily", priority: 1 },
    { url: `${SITE_URL}/?ver=coleccion`, lastModified: now, changeFrequency: "weekly", priority: 0.8 },
    ...(products.some((p) => p.line !== "coleccion") ? [{ url: `${SITE_URL}/?ver=custom`, lastModified: now, changeFrequency: "weekly" as const, priority: 0.8 }] : []),
    ...(ugc.photos.length || ugc.reviews.length
      ? [{ url: `${SITE_URL}/clientas`, lastModified: now, changeFrequency: "weekly" as const, priority: 0.7, images: ugc.photos.slice(0, 50).map((p) => absUrl(p.image_url)) }]
      : []),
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
