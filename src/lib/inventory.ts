import type { SupabaseClient } from "@supabase/supabase-js";

/** Suma (+1) o descuenta (-1) del inventario los insumos de la receta de un producto. */
export async function consumeMaterials(supabase: SupabaseClient, productId: string, qty: number, sign: 1 | -1) {
  const { data: recipe } = await supabase
    .from("product_materials")
    .select("qty, materials(id, stock)")
    .eq("product_id", productId);
  for (const r of recipe ?? []) {
    const m = r.materials as unknown as { id: string; stock: number } | null;
    if (!m) continue;
    await supabase.from("materials").update({ stock: Number(m.stock) + sign * Number(r.qty) * qty }).eq("id", m.id);
  }
}

/** Piezas que entran directo a "En bordado": descuenta los insumos de su receta. */
export async function consumeForItems(supabase: SupabaseClient, items: { product_id: string | null; qty: number }[]) {
  for (const i of items) if (i.product_id) await consumeMaterials(supabase, i.product_id, i.qty, -1);
}
