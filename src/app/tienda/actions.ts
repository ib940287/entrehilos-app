"use server";
import { createClient } from "@/lib/supabase/server";

export type CartProduct = {
  id: string; name: string; price: number; image_url: string | null; line: string;
  stock: Record<string, number>;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Datos actuales (precio, foto, stock por talla) de las piezas del carrito. */
export async function cartProducts(ids: string[]): Promise<CartProduct[]> {
  const clean = [...new Set(ids)].filter((id) => UUID.test(id)).slice(0, 50);
  if (!clean.length) return [];
  const supabase = await createClient();
  const { data } = await supabase
    .from("products")
    .select("id,name,price,image_url,line,product_stock(size,qty)")
    .in("id", clean)
    .eq("is_public", true)
    .eq("active", true);
  return (data ?? []).map((p) => ({
    id: p.id, name: p.name, price: Number(p.price), image_url: p.image_url, line: p.line,
    stock: Object.fromEntries(((p.product_stock ?? []) as { size: string; qty: number }[]).map((s) => [s.size, s.qty])),
  }));
}
