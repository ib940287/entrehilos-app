"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { fail } from "@/lib/action";
import { num, str, todayISO } from "@/lib/format";

type Supa = Awaited<ReturnType<typeof createClient>>;

function refresh(popupId?: string) {
  revalidatePath("/popup", "layout");
  if (popupId) revalidatePath(`/popup/${popupId}`);
  revalidatePath("/");
  revalidatePath("/pedidos");
  revalidatePath("/gastos");
}

function dates(fd: FormData) {
  const date = str(fd.get("date")) ?? todayISO();
  const end = str(fd.get("end_date"));
  if (end && end < date) return { error: "La fecha de fin no puede ser antes del inicio." } as const;
  return { date, end_date: end && end !== date ? end : null } as const;
}

export async function createPopup(fd: FormData) {
  const d = dates(fd);
  if ("error" in d) return fail(d.error!);
  const supabase = await createClient();
  const { error } = await supabase.from("popups").insert({
    name: str(fd.get("name"))!,
    location: str(fd.get("location")),
    ...d,
    drop_id: str(fd.get("drop_id")),
    cash_start: num(fd.get("cash_start")) ?? 0,
    notes: str(fd.get("notes")),
  });
  if (error) return fail(error);
  refresh();
  redirect("/popup");
}

export async function updatePopup(id: string, fd: FormData) {
  const d = dates(fd);
  if ("error" in d) return fail(d.error!);
  const supabase = await createClient();
  const { error } = await supabase
    .from("popups")
    .update({
      name: str(fd.get("name"))!,
      location: str(fd.get("location")),
      ...d,
      drop_id: str(fd.get("drop_id")),
      cash_start: num(fd.get("cash_start")) ?? 0,
      notes: str(fd.get("notes")),
    })
    .eq("id", id);
  if (error) return fail(error);
  refresh(id);
}

export async function setPopupStatus(id: string, status: "activo" | "cerrado") {
  const supabase = await createClient();
  const { error } = await supabase.from("popups").update({ status }).eq("id", id);
  if (error) return fail(error);
  refresh(id);
}

export type SaleLine = { product_id: string | null; name: string; size: string | null; qty: number; price: number };
export type SaleInput = {
  lines: SaleLine[];
  payment_method: string;
  customer_name: string | null;
  customer_instagram: string | null;
};

async function customerFor(supabase: Supa, name: string | null, instagram: string | null) {
  if (!name && !instagram) return null;
  const label = name ?? `@${instagram!.replace(/^@/, "")}`;
  const { data: existing } = await supabase.from("customers").select("id").ilike("name", label).maybeSingle();
  if (existing) return existing.id as string;
  const { data } = await supabase
    .from("customers")
    .insert({ name: label, instagram: instagram?.replace(/^@/, "") ?? null })
    .select("id")
    .single();
  return (data?.id as string) ?? null;
}

async function adjustStock(supabase: Supa, productId: string, delta: number) {
  const { data: p } = await supabase.from("products").select("stock").eq("id", productId).single();
  if (p && p.stock !== null) {
    await supabase.from("products").update({ stock: Math.max(0, p.stock + delta) }).eq("id", productId);
  }
}

/** Venta rápida: se guarda como pedido pagado y entregado, ligado al pop-up. */
export async function recordSale(popupId: string, sale: SaleInput) {
  const lines = sale.lines.filter((l) => l.qty > 0);
  if (!lines.length) return fail("Agrega al menos una pieza.");
  const supabase = await createClient();
  const { data: popup } = await supabase.from("popups").select("id, name, drop_id").eq("id", popupId).single();
  if (!popup) return fail("No se encontró el pop-up.");

  const total = lines.reduce((s, l) => s + l.price * l.qty, 0);
  const customer_id = await customerFor(supabase, sale.customer_name, sale.customer_instagram);
  const { data: order, error } = await supabase
    .from("orders")
    .insert({
      customer_id,
      popup_id: popupId,
      drop_id: popup.drop_id,
      channel: "Pop-Up",
      order_date: todayISO(),
      due_date: todayISO(),
      delivery_method: "pickup",
      pickup_point: popup.name,
      payment_status: total > 0 ? "pagado" : "cortesia",
      payment_method: sale.payment_method,
      amount_paid: total,
    })
    .select("id")
    .single();
  if (error) return fail(error);

  const ids = [...new Set(lines.map((l) => l.product_id).filter(Boolean))] as string[];
  const { data: costs } = ids.length
    ? await supabase.from("product_costs").select("product_id, unit_cost").in("product_id", ids)
    : { data: [] as { product_id: string; unit_cost: number }[] };
  const costOf = new Map((costs ?? []).map((c) => [c.product_id, Number(c.unit_cost)]));

  const { error: e2 } = await supabase.from("order_items").insert(
    lines.map((l) => ({
      order_id: order.id,
      product_id: l.product_id,
      design: l.product_id ? null : l.name,
      size: l.size,
      qty: l.qty,
      unit_price: l.price,
      unit_cost: l.product_id ? (costOf.get(l.product_id) ?? null) : null,
      stage: "entregado",
    })),
  );
  if (e2) {
    await supabase.from("orders").delete().eq("id", order.id);
    return fail(e2);
  }
  for (const l of lines) if (l.product_id) await adjustStock(supabase, l.product_id, -l.qty);
  refresh(popupId);
}

export async function deleteSale(orderId: string, popupId: string) {
  const supabase = await createClient();
  const { data: items } = await supabase.from("order_items").select("product_id, qty").eq("order_id", orderId);
  const { error } = await supabase.from("orders").delete().eq("id", orderId);
  if (error) return fail(error);
  for (const i of items ?? []) if (i.product_id) await adjustStock(supabase, i.product_id, i.qty);
  refresh(popupId);
}

export async function quickExpense(popupId: string, fd: FormData) {
  const supabase = await createClient();
  const amount = num(fd.get("amount"));
  if (!amount) return fail("Escribe el monto.");
  const { data: popup } = await supabase.from("popups").select("drop_id").eq("id", popupId).single();
  const { error } = await supabase.from("expenses").insert({
    date: todayISO(),
    concept: str(fd.get("concept")) ?? "Gasto del pop-up",
    category: str(fd.get("category")) ?? "Otros",
    amount,
    scope: popup?.drop_id ? "drop" : "general",
    drop_id: popup?.drop_id ?? null,
    popup_id: popupId,
    paid_by: str(fd.get("paid_by")) ?? "EntreHilos",
    notes: str(fd.get("notes")),
  });
  if (error) return fail(error);
  refresh(popupId);
}

export async function deletePopupExpense(id: string, popupId: string) {
  const supabase = await createClient();
  const { error } = await supabase.from("expenses").delete().eq("id", id);
  if (error) return fail(error);
  refresh(popupId);
}

/** Elimina el pop-up con sus ventas (las piezas vuelven al stock) y sus gastos. */
export async function deletePopup(id: string) {
  const supabase = await createClient();
  const { data: orders } = await supabase.from("orders").select("id, order_items(product_id, qty)").eq("popup_id", id);
  for (const o of orders ?? []) {
    for (const i of (o.order_items ?? []) as { product_id: string | null; qty: number }[]) {
      if (i.product_id) await adjustStock(supabase, i.product_id, i.qty);
    }
  }
  if (orders?.length) {
    const { error } = await supabase.from("orders").delete().in("id", orders.map((o) => o.id));
    if (error) return fail(error);
  }
  {
    const { error } = await supabase.from("expenses").delete().eq("popup_id", id);
    if (error) return fail(error);
  }
  const { error } = await supabase.from("popups").delete().eq("id", id);
  if (error) return fail(error);
  refresh();
  redirect("/popup");
}
