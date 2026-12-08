"use server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { fail } from "@/lib/action";
import { num, str } from "@/lib/format";

export async function saveMaterial(id: string | null, fd: FormData) {
  const supabase = await createClient();
  const row = {
    name: str(fd.get("name"))!,
    category: str(fd.get("category")) ?? "Otros",
    unit: str(fd.get("unit")) ?? "unidad",
    unit_cost: num(fd.get("unit_cost")) ?? 0,
    stock: num(fd.get("stock")) ?? 0,
    min_stock: num(fd.get("min_stock")) ?? 0,
    supplier: str(fd.get("supplier")),
  };
  const { error } = id ? await supabase.from("materials").update(row).eq("id", id) : await supabase.from("materials").insert(row);
  if (error) return fail(error);
  revalidatePath("/insumos");
  revalidatePath("/catalogo", "layout");
}

export async function deleteMaterial(id: string) {
  const supabase = await createClient();
  const { error } = await supabase.from("materials").delete().eq("id", id);
  if (error) return fail("Este insumo está en la receta de un producto. Quítalo de la receta primero.");
  revalidatePath("/insumos");
}
