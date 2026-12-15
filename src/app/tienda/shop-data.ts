import "server-only";
import { unstable_cache } from "next/cache";
import { createClient } from "@supabase/supabase-js";
import { soldOut, type ShopProduct } from "./ProductCard";

export const KIND_PLURAL: Record<string, string> = {
  tshirt: "T-shirts", tank: "Tank tops", camisa: "Camisas", tote: "Totes", cartera: "Carteras", accesorio: "Accesorios", otro: "Otros",
};

/** Secciones fijas de la tienda por tipo de pieza, en este orden (salen aunque estén vacías). */
export const SHOP_KINDS = ["tshirt", "tank", "cartera", "accesorio"];
/** Tipos cuya sección junta colección y custom/a pedido ("carteras son carteras"). */
const ANY_LINE_KINDS = ["cartera", "accesorio"];

/** Piezas de un tipo para su sección de la tienda. */
export function piecesOfKind(all: ShopRow[], kind: string) {
  return all.filter((p) => p.kind === kind && (ANY_LINE_KINDS.includes(kind) || p.line === "coleccion"));
}

/** Secciones por tipo: las fijas y después cualquier otro tipo que tenga piezas (camisas, totes…). */
export function shopKinds(all: ShopRow[]) {
  const extra = [...new Set(all.map((p) => p.kind))].filter((k) => !SHOP_KINDS.includes(k) && k !== "otro" && piecesOfKind(all, k).length > 0);
  return [...SHOP_KINDS, ...extra];
}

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
    const query = (cols: string) => supabase.from("products").select(cols).eq("is_public", true).eq("active", true).order("created_at", { ascending: false });
    let { data, error } = await query(`${SHOP_SELECT},preorder,preorder_date`);
    // Si la base todavía no tiene las columnas de pre-order (migración 0027), la tienda sigue igual que antes.
    if (error) ({ data, error } = await query(SHOP_SELECT));
    if (error) throw new Error(error.message); // no guardar en caché una lista vacía por un error
    return ((data ?? []) as unknown as ShopRow[]).map((p) => ({ ...p, price: Number(p.price) }));
  },
  ["shop-products"],
  { revalidate: 60, tags: [SHOP_TAG] },
);

/** Todas las piezas públicas y activas: primero las que tienen foto, las agotadas al final. */
export async function publicProducts(): Promise<ShopRow[]> {
  const rows = await fetchPublic().catch(() => [] as ShopRow[]);
  const score = (p: ShopRow) => (soldOut(p) ? 2 : 0) + (p.image_url ? 0 : 1);
  return [...rows].sort((a, b) => score(a) - score(b));
}
