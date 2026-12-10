"use server";
import { headers } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { cuboConfigured } from "@/lib/cubo";
import { startShopCheckout, type CheckoutInput } from "@/lib/shop";
import { siteOrigin } from "@/lib/site";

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

/** La clienta toca "Pagar": valida el carrito y devuelve la página de pago de CuboPago. */
export async function startCheckout(input: CheckoutInput): Promise<{ url: string } | { error: string }> {
  const admin = createAdminClient();
  if (!admin || !cuboConfigured()) return { error: "El pago con tarjeta todavía no está activo. Escríbenos por Instagram para completar tu compra." };
  return startShopCheckout(admin, input, siteOrigin(await headers()));
}
