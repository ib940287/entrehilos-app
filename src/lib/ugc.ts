import "server-only";
import { unstable_cache } from "next/cache";
import { createClient } from "@supabase/supabase-js";
import { productPath } from "@/lib/seo";

/** Etiqueta de caché de fotos de clientas y reviews: el admin llama updateTag(UGC_TAG) al guardar. */
export const UGC_TAG = "clientas";

export type UgcPhoto = {
  id: string;
  image_url: string;
  width: number | null;
  height: number | null;
  customer_name: string | null;
  instagram: string | null;
  caption: string | null;
  product_id: string | null;
  product_name: string | null;
  featured: boolean;
};

/** Post o reel público de Instagram de una clienta, que se muestra como embed en "seen on u". */
export type UgcEmbed = {
  id: string;
  url: string;
  customer_name: string | null;
  instagram: string | null;
  product_name: string | null;
};

/** Link de Instagram → dirección del embed oficial (post o reel). Null si no es un post o reel. */
export function instagramEmbed(url: string | null | undefined) {
  const m = url?.match(/instagram\.com\/(?:[\w.]+\/)?(p|reels?|tv)\/([\w-]+)/i);
  if (!m) return null;
  const kind = m[1].toLowerCase() === "p" ? "p" : "reel";
  return { url: `https://www.instagram.com/${kind}/${m[2]}/`, embed: `https://www.instagram.com/${kind}/${m[2]}/embed/` };
}

export type UgcReview = {
  id: string;
  author_name: string;
  location: string | null;
  rating: number;
  body: string;
  product_id: string | null;
  product_name: string | null;
  photo_url: string | null;
  review_date: string;
  featured: boolean;
};

function anon() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

type Rel<T> = T | T[] | null;
const one = <T,>(r: Rel<T>): T | null => (Array.isArray(r) ? r[0] ?? null : r);

// La tienda lee como visitante (solo ve lo publicado) y guarda en caché 5 min o hasta que el admin guarde.
const fetchUgc = unstable_cache(
  async () => {
    const sb = anon();
    const [ph, rv] = await Promise.all([
      sb.from("customer_photos")
        .select("id,image_url,instagram_url,width,height,customer_name,instagram,caption,product_id,featured,product:products(name)")
        .eq("published", true)
        .order("featured", { ascending: false })
        .order("sort", { ascending: true })
        .order("created_at", { ascending: false }),
      sb.from("reviews")
        .select("id,author_name,location,rating,body,product_id,review_date,featured,product:products(name),photo:customer_photos(image_url)")
        .eq("published", true)
        .order("featured", { ascending: false })
        .order("review_date", { ascending: false }),
    ]);
    if (ph.error) throw new Error(ph.error.message);
    if (rv.error) throw new Error(rv.error.message);
    const rows = (ph.data ?? []).map(({ product, instagram_url, ...p }) => ({
      ...p,
      instagram_url: instagram_url as string | null,
      product_name: one(product as Rel<{ name: string }>)?.name ?? null,
    }));
    const photos: UgcPhoto[] = rows.filter((r) => r.image_url).map(({ instagram_url: _ig, ...r }) => ({ ...r, image_url: r.image_url as string }));
    const embeds: UgcEmbed[] = rows
      .filter((r) => !r.image_url && instagramEmbed(r.instagram_url))
      .map((r) => ({ id: r.id, url: r.instagram_url as string, customer_name: r.customer_name, instagram: r.instagram, product_name: r.product_name }));
    const reviews: UgcReview[] = (rv.data ?? []).map(({ product, photo, ...r }) => ({
      ...r,
      rating: Number(r.rating),
      product_name: one(product as Rel<{ name: string }>)?.name ?? null,
      photo_url: one(photo as Rel<{ image_url: string }>)?.image_url ?? null,
    }));
    return { photos, reviews, embeds };
  },
  ["ugc-v2"],
  { revalidate: 300, tags: [UGC_TAG] },
);

/** Fotos y reviews publicadas. Si la base falla, la tienda sigue funcionando sin estas secciones. */
export async function publicUgc() {
  return fetchUgc().catch(() => ({ photos: [] as UgcPhoto[], reviews: [] as UgcReview[], embeds: [] as UgcEmbed[] }));
}

export function averageRating(reviews: { rating: number }[]) {
  if (!reviews.length) return 0;
  return Math.round((reviews.reduce((s, r) => s + r.rating, 0) / reviews.length) * 10) / 10;
}

/** "@maria.pty" o "maria.pty" → "maria.pty" */
export function cleanHandle(s: string | null | undefined) {
  const h = s?.trim().replace(/^@+/, "").replace(/^https?:\/\/(www\.)?instagram\.com\//i, "").replace(/\/.*$/, "");
  return h || null;
}

/** Datos listos para la tienda: con link a la ficha de la pieza cuando es pública. */
export function galleryPhotos(photos: UgcPhoto[]) {
  return photos.map((p) => ({
    id: p.id, image_url: p.image_url, width: p.width, height: p.height,
    customer_name: p.customer_name, instagram: cleanHandle(p.instagram), caption: p.caption,
    product_name: p.product_name, product_href: p.product_name ? productPath({ name: p.product_name }) : null,
  }));
}

export function reviewViews(reviews: UgcReview[]) {
  return reviews.map((r) => ({
    id: r.id, author_name: r.author_name, location: r.location, rating: r.rating, body: r.body,
    product_name: r.product_name, product_href: r.product_name ? productPath({ name: r.product_name }) : null,
    photo_url: r.photo_url, review_date: r.review_date,
  }));
}
