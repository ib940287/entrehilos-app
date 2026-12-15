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
  let receipt_url: string | null;
  try {
    receipt_url = await uploadFile(supabase, "receipts", fd.get("receipt"));
  } catch (e) {
    return fail(`No se pudo subir el recibo: ${(e as Error).message}`);
  }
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
    paid_by: str(fd.get("paid_by")) ?? "entrehilos",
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
  revalidatePath("/admin");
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
  revalidatePath("/admin");
}

const UNIT_LABEL: Record<string, [string, string]> = {
  dia: ["día", "días"], semana: ["semana", "semanas"], mes: ["mes", "meses"], vez: ["vez", "veces"],
};

export async function saveRecurring(id: string | null, fd: FormData) {
  const supabase = await createClient();
  const amount = num(fd.get("amount"));
  if (!amount) return fail("Escribe el monto.");
  const row = {
    name: str(fd.get("name"))!,
    amount,
    unit: str(fd.get("unit")) ?? "dia",
    category: str(fd.get("category")) ?? "Mano de obra",
    paid_by: str(fd.get("paid_by")) ?? "entrehilos",
    drop_id: str(fd.get("drop_id")),
  };
  const { error } = id
    ? await supabase.from("recurring_expenses").update(row).eq("id", id)
    : await supabase.from("recurring_expenses").insert(row);
  if (error) return fail(error);
  revalidatePath("/gastos");
}

export async function archiveRecurring(id: string) {
  const supabase = await createClient();
  const { error } = await supabase.from("recurring_expenses").update({ active: false }).eq("id", id);
  if (error) return fail(error);
  revalidatePath("/gastos");
}

/** Registra un gasto recurrente: monto × cantidad (ej. 3 días × $15 = $45). */
export async function logRecurring(id: string, fd: FormData) {
  const supabase = await createClient();
  const qty = num(fd.get("qty")) ?? 1;
  if (qty <= 0) return fail("La cantidad tiene que ser mayor a 0.");
  const { data: r } = await supabase.from("recurring_expenses").select("*").eq("id", id).single();
  if (!r) return fail("No se encontró el gasto recurrente.");
  const [one, many] = UNIT_LABEL[r.unit] ?? ["vez", "veces"];
  const detail = str(fd.get("detail"));
  const { error } = await supabase.from("expenses").insert({
    date: str(fd.get("date")) ?? undefined,
    concept: `${r.name} · ${qty} ${qty === 1 ? one : many}${detail ? ` (${detail})` : ""}`,
    category: r.category,
    amount: Number(r.amount) * qty,
    quantity: qty,
    scope: r.drop_id ? "drop" : "general",
    drop_id: r.drop_id,
    paid_by: r.paid_by,
    recurring_id: id,
    reimbursed: false,
  });
  if (error) return fail(error);
  revalidatePath("/gastos");
  revalidatePath("/admin");
}
