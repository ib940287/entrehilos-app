"use server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { fail } from "@/lib/action";
import { num, str } from "@/lib/format";
import { uploadFile } from "@/lib/storage";

export async function createExpense(fd: FormData) {
  const supabase = await createClient();
  const scope = str(fd.get("scope")) ?? "general";
  const amount = num(fd.get("amount")) ?? 0;
  const quantity = num(fd.get("quantity"));
  const material_id = scope === "insumo" ? str(fd.get("material_id")) : null;
  const receipt_url = await uploadFile(supabase, "receipts", fd.get("receipt"));
  const { error } = await supabase.from("expenses").insert({
    date: str(fd.get("date")) ?? undefined,
    concept: str(fd.get("concept"))!,
    supplier: str(fd.get("supplier")),
    category: str(fd.get("category")) ?? "Otros",
    amount,
    quantity,
    scope,
    drop_id: str(fd.get("drop_id")),
    product_id: scope === "producto" ? str(fd.get("product_id")) : null,
    material_id,
    order_id: scope === "pedido" ? str(fd.get("order_id")) : null,
    paid_by: str(fd.get("paid_by")) ?? "EntreHilos",
    reimbursed: false,
    receipt_url,
    notes: str(fd.get("notes")),
  });
  if (error) return fail(error);

  // Compra de insumo: suma al stock y actualiza su costo unitario con el precio nuevo
  if (material_id && quantity && fd.get("update_material") === "on") {
    const { data: m } = await supabase.from("materials").select("stock").eq("id", material_id).single();
    await supabase
      .from("materials")
      .update({ stock: Number(m?.stock ?? 0) + quantity, unit_cost: amount / quantity, supplier: str(fd.get("supplier")) ?? undefined })
      .eq("id", material_id);
    revalidatePath("/insumos");
    revalidatePath("/catalogo", "layout");
  }
  revalidatePath("/gastos");
  revalidatePath("/");
}

export async function deleteExpense(id: string) {
  const supabase = await createClient();
  {
    const { error: err } = await supabase.from("expenses").delete().eq("id", id);
    if (err) return fail(err);
  }
  revalidatePath("/gastos");
}

export async function markReimbursed(ids: string[]) {
  const supabase = await createClient();
  {
    const { error: err } = await supabase.from("expenses").update({ reimbursed: true }).in("id", ids);
    if (err) return fail(err);
  }
  revalidatePath("/gastos");
  revalidatePath("/");
}
