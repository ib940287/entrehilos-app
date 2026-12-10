import type { createClient } from "@/lib/supabase/server";
import type { PickProduct } from "@/components/PopupProductPicker";

type Supa = Awaited<ReturnType<typeof createClient>>;

/** Productos que se pueden llevar a un pop-up (catálogo activo), con el nombre de su drop. */
export async function pickableProducts(supabase: Supa): Promise<PickProduct[]> {
  const { data } = await supabase
    .from("products")
    .select("id, name, kind, price, stock, image_url, drops(name)")
    .eq("active", true)
    .order("name");
  return (data ?? []).map((p) => ({
    id: p.id, name: p.name, kind: p.kind, price: Number(p.price), stock: p.stock, image_url: p.image_url,
    drop: (p.drops as unknown as { name: string } | null)?.name ?? null,
  }));
}
