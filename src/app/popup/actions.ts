"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { fail } from "@/lib/action";
import { num, str, todayISO } from "@/lib/format";
import { autoInvoice } from "@/lib/invoice-mail";
import { autoCareEmail } from "@/lib/care-mail";
import { adjustStock } from "@/lib/stock";

type Supa = Awaited<ReturnType<typeof createClient>>;

function refresh(popupId?: string) {
  revalidatePath("/popup", "layout");
  if (popupId) revalidatePath(`/popup/${popupId}`);
  revalidatePath("/admin");
  revalidatePath("/pedidos");
  revalidatePath("/gastos");
}

function dates(fd: FormData) {
  const date = str(fd.get("date")) ?? todayISO();
  const end = str(fd.get("end_date"));
  if (end && end < date) return { error: "La fecha de fin no puede ser antes del inicio." } as const;
  return { date, end_date: end && end !== date ? end : null } as const;
}

function productIds(fd: FormData) {
  return [...new Set(fd.getAll("product_ids").map(String).filter(Boolean))];
}

export async function createPopup(fd: FormData) {
  const d = dates(fd);
  if ("error" in d) return fail(d.error!);
  const ids = productIds(fd);
  if (!ids.length) return fail("Elige los productos que van al pop-up.");
  const supabase = await createClient();
  const { data: popup, error } = await supabase
    .from("popups")
    .insert({
      name: str(fd.get("name"))!,
      location: str(fd.get("location")),
      ...d,
      cash_start: num(fd.get("cash_start")) ?? 0,
      notes: str(fd.get("notes")),
    })
    .select("id")
    .single();
  if (error) return fail(error);
  const { error: e2 } = await supabase.from("popup_products").insert(ids.map((product_id) => ({ popup_id: popup.id, product_id })));
  if (e2) {
    await supabase.from("popups").delete().eq("id", popup.id);
    return fail(e2);
  }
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
      cash_start: num(fd.get("cash_start")) ?? 0,
      notes: str(fd.get("notes")),
    })
    .eq("id", id);
  if (error) return fail(error);
  refresh(id);
}

/** Agrega piezas al pop-up (las que ya estaban se ignoran). */
export async function addPopupProducts(popupId: string, fd: FormData) {
  const ids = productIds(fd);
  if (!ids.length) return fail("Elige al menos un producto.");
  const supabase = await createClient();
  const { error } = await supabase
    .from("popup_products")
    .upsert(ids.map((product_id) => ({ popup_id: popupId, product_id })), { onConflict: "popup_id,product_id", ignoreDuplicates: true });
  if (error) return fail(error);
  refresh(popupId);
}

/** Quita una pieza de la vitrina del pop-up (no toca el producto ni sus ventas). */
export async function removePopupProduct(popupId: string, productId: string) {
  const supabase = await createClient();
  const { error } = await supabase.from("popup_products").delete().eq("popup_id", popupId).eq("product_id", productId);
  if (error) return fail(error);
  refresh(popupId);
}

export async function setPopupStatus(id: string, status: "activo" | "cerrado") {
  const supabase = await createClient();
  const { error } = await supabase.from("popups").update({ status }).eq("id", id);
  if (error) return fail(error);
  refresh(id);
}

/** future = la pieza no se lleva hoy (custom o sin stock): entra al kanban como Nuevo. */
export type SaleLine = { product_id: string | null; name: string; size: string | null; qty: number; price: number; future?: boolean };
export type SaleInput = {
  lines: SaleLine[];
  /** Fecha de entrega de las piezas a futuro (YYYY-MM-DD). */
  due_date?: string | null;
  payment_method: string;
  customer_id: string | null;
  customer_name: string;
  customer_phone: string;
  customer_email: string;
};

/** Clienta elegida en el buscador (se actualizan sus datos) o nueva. */
async function customerFor(supabase: Supa, sale: SaleInput): Promise<{ id: string } | { error: string }> {
  const contact = { phone: sale.customer_phone.trim(), email: sale.customer_email.trim() };
  if (sale.customer_id) {
    const { error } = await supabase.from("customers").update(contact).eq("id", sale.customer_id);
    return error ? fail(error) : { id: sale.customer_id };
  }
  const { data, error } = await supabase.from("customers").insert({ name: sale.customer_name.trim(), ...contact }).select("id").single();
  return error ? fail(error) : { id: data.id as string };
}

/**
 * Venta rápida: se guarda como pedido pagado, ligado al pop-up. Las piezas que se llevan
 * hoy quedan entregadas; las de entrega futura entran al kanban como Nuevo con su fecha.
 */
export async function recordSale(popupId: string, sale: SaleInput) {
  const lines = sale.lines.filter((l) => l.qty > 0);
  if (!lines.length) return fail("Agrega al menos una pieza.");
  if (!sale.customer_name.trim() || !sale.customer_phone.trim() || !sale.customer_email.trim())
    return fail("Faltan datos de la clienta: nombre, celular y email.");
  const hasFuture = lines.some((l) => l.future);
  const today = todayISO();
  const due = sale.due_date?.trim() || null;
  if (hasFuture && !due) return fail("Pon la fecha de entrega de las piezas a futuro.");
  if (hasFuture && due! < today) return fail("La fecha de entrega no puede ser antes de hoy.");
  const supabase = await createClient();
  const { data: popup } = await supabase.from("popups").select("id, name").eq("id", popupId).single();
  if (!popup) return fail("No se encontró el pop-up.");

  const total = lines.reduce((s, l) => s + l.price * l.qty, 0);
  const c = await customerFor(supabase, sale);
  if ("error" in c) return c;
  const customer_id = c.id;
  const { data: order, error } = await supabase
    .from("orders")
    .insert({
      customer_id,
      popup_id: popupId,
      channel: "Pop-Up",
      order_date: today,
      due_date: hasFuture ? due : today,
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
      stage: l.future ? "nuevo" : "entregado",
    })),
  );
  if (e2) {
    await supabase.from("orders").delete().eq("id", order.id);
    return fail(e2);
  }
  // Solo baja el stock lo que se entrega hoy; lo de entrega futura baja al pasar a Entregado en el kanban.
  for (const l of lines) if (l.product_id && !l.future) await adjustStock(supabase, l.product_id, l.size, -l.qty);
  const sent = total > 0 ? await autoInvoice(supabase, order.id) : {};
  // Si todo se entregó en el momento, también le llega el correo de cuidado (si hay piezas a futuro, no hace nada).
  const care = await autoCareEmail(supabase, order.id);
  refresh(popupId);
  return { notice: [sent.notice, care.notice].filter(Boolean).join(" · ") || undefined, warn: [sent.warn, care.warn].filter(Boolean).join(" · ") || undefined };
}

type StockItem = { product_id: string | null; size: string | null; qty: number; stage: string; stock_reserved: boolean };
/** La pieza ya salió del stock: se entregó (las de entrega futura todavía no lo han bajado). */
const tookStock = (i: StockItem) => !!i.product_id && (i.stage === "entregado" || i.stock_reserved);

export async function deleteSale(orderId: string, popupId: string) {
  const supabase = await createClient();
  const { data: items } = await supabase.from("order_items").select("product_id, size, qty, stage, stock_reserved").eq("order_id", orderId);
  const { error } = await supabase.from("orders").delete().eq("id", orderId);
  if (error) return fail(error);
  for (const i of items ?? []) if (tookStock(i)) await adjustStock(supabase, i.product_id!, i.size, i.qty);
  refresh(popupId);
}

export async function quickExpense(popupId: string, fd: FormData) {
  const supabase = await createClient();
  const amount = num(fd.get("amount"));
  if (!amount) return fail("Escribe el monto.");
  const { error } = await supabase.from("expenses").insert({
    date: todayISO(),
    concept: str(fd.get("concept")) ?? "Gasto del pop-up",
    category: str(fd.get("category")) ?? "Otros",
    amount,
    scope: "general",
    popup_id: popupId,
    paid_by: str(fd.get("paid_by")) ?? "entrehilos",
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
  const { data: orders } = await supabase.from("orders").select("id, order_items(product_id, size, qty, stage, stock_reserved)").eq("popup_id", id);
  for (const o of orders ?? []) {
    for (const i of (o.order_items ?? []) as StockItem[]) {
      if (tookStock(i)) await adjustStock(supabase, i.product_id!, i.size, i.qty);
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
