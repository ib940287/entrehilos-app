import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { ShopProduct } from "./ProductCard";

export const KIND_PLURAL: Record<string, string> = {
  tshirt: "T-shirts", tank: "Tank tops", camisa: "Camisas", tote: "Totes", cartera: "Carteras", otro: "Otros",
};

export const SHOP_SELECT = "id,name,kind,line,price,image_url,stock,description,sizes,created_at";

export type ShopRow = ShopProduct & { kind: string; description: string | null; sizes: string[]; created_at: string };

/** Todas las piezas públicas y activas: primero las que tienen foto, las agotadas al final. */
export async function publicProducts(): Promise<ShopRow[]> {
  const supabase = await createClient();
  const { data } = await supabase.from("products").select(SHOP_SELECT).eq("is_public", true).eq("active", true).order("created_at", { ascending: false });
  const rows = (data ?? []).map((p) => ({ ...p, price: Number(p.price) })) as ShopRow[];
  const score = (p: ShopRow) => (p.line === "coleccion" && (p.stock ?? 0) <= 0 ? 2 : 0) + (p.image_url ? 0 : 1);
  return rows.sort((a, b) => score(a) - score(b));
}
