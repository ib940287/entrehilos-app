import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Suma (delta > 0) o resta (delta < 0) piezas del stock de una talla.
 * Solo aplica a productos de la Colección; para custom made no hace nada.
 * Sin talla, usa la primera talla del producto.
 */
export async function adjustStock(supabase: SupabaseClient, productId: string, size: string | null, delta: number) {
  if (!delta) return;
  await supabase.rpc("adjust_stock", { p_product: productId, p_size: size, p_delta: delta });
}
