import "server-only";
import { unstable_cache } from "next/cache";
import { createClient } from "@supabase/supabase-js";
import type { ShopProduct } from "./ProductCard";

export const KIND_PLURAL: Record<string, string> = {
  tshirt: "T-shirts", tank: "Tank tops", camisa: "Camisas", tote: "Totes", cartera: "Carteras", otro: "Otros",
};

export const SHOP_SELECT = "id,name,kind,line,price,image_url,stock,description,sizes,created_at,collection";

export type ShopRow = ShopProduct & { kind: string; description: string | null; sizes: string[]; created_at: string; collection: string | null };

/** Etiqueta de caché de la tienda: al editar productos se llama updateTag(SHOP_TAG). */
export const SHOP_TAG = "shop";

// La tienda lee como visitante (sin cookies), así la lista se puede guardar en caché y la página carga rápido.
const fetchPublic = unstable_cache(
  async (): Promise<ShopRow[]> => {
    const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data, error } = await supabase.from("products").select(SHOP_SELECT).eq("is_public", true).eq("active", true).order("created_at", { ascending: false });
    if (error) throw new Error(error.message); // no guardar en caché una lista vacía por un error
    return (data ?? []).map((p) => ({ ...p, price: Number(p.price) })) as ShopRow[];
  },
  ["shop-products"],
  { revalidate: 60, tags: [SHOP_TAG] },
);

/** Todas las piezas públicas y activas: primero las que tienen foto, las agotadas al final. */
export async function publicProducts(): Promise<ShopRow[]> {
  const rows = await fetchPublic().catch(() => [] as ShopRow[]);
  const score = (p: ShopRow) => (p.line === "coleccion" && (p.stock ?? 0) <= 0 ? 2 : 0) + (p.image_url ? 0 : 1);
  return [...rows].sort((a, b) => score(a) - score(b));
}
