"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { fail } from "@/lib/action";
import { autoInvoice, deliverInvoice } from "@/lib/invoice-mail";
import { autoCareEmail } from "@/lib/care-mail";
import { consumeForItems, consumeMaterials } from "@/lib/inventory";
import { createAdminClient } from "@/lib/supabase/admin";
import { cuboConfigured } from "@/lib/cubo";
import { settlePendingForOrder } from "@/lib/payments";
import { adjustStock } from "@/lib/stock";
import { confirmManualPayment } from "@/lib/manual-pay";
import { num, str } from "@/lib/format";
import type { Stage } from "@/lib/constants";

type ItemInput = {
  product_id: string | null; design: string | null; size: string | null; qty: number;
  unit_price: number; assigned_to: string | null; notes: string | null;
};

async function costOf(supabase: Awaited<ReturnType<typeof createClient>>, productId: string | null) {
  if (!productId) return null;
  const { data } = await supabase.from("product_costs").select("unit_cost").eq("product_id", productId).single();
  return data ? Number(data.unit_cost) : null;
}

async function ensureCustomer(supabase: Awaited<ReturnType<typeof createClient>>, fd: FormData) {
  const id = str(fd.get("customer_id"));
  if (id) {
    // Clienta elegida en el buscador: guardar los datos de contacto que se hayan escrito
    const patch: Record<string, string> = {};
    for (const [k, col] of [["customer_phone", "phone"], ["customer_instagram", "instagram"], ["customer_email", "email"]] as const) {
      const v = str(fd.get(k));
      if (v) patch[col] = col === "instagram" ? v.replace(/^@/, "") : v;
    }
    if (Object.keys(patch).length) await supabase.from("customers").update(patch).eq("id", id);
    return id;
  }
  const name = str(fd.get("customer_name"));
  if (!name) return null;
  const email = str(fd.get("customer_email"));
  const { data: existing } = await supabase.from("customers").select("id, email").ilike("name", name).limit(1).maybeSingle();
  if (existing) {
    if (email && !existing.email) await supabase.from("customers").update({ email }).eq("id", existing.id);
    return existing.id as string;
  }
  const { data, error } = await supabase
    .from("customers")
    .insert({ name, phone: str(fd.get("customer_phone")), instagram: str(fd.get("customer_instagram")), email, address: str(fd.get("address")) })
    .select("id")
    .single();
  if (error) throw new Error(`No se pudo crear la clienta: ${error.message}`);
  return data.id as string;
}

function orderFields(fd: FormData) {
  return {
    drop_id: str(fd.get("drop_id")),
    channel: str(fd.get("channel")),
    order_date: str(fd.get("order_date")) ?? undefined,
    due_date: str(fd.get("due_date")),
    delivery_method: (str(fd.get("delivery_method")) ?? "pickup") as "pickup" | "delivery",
    pickup_point: str(fd.get("pickup_point")),
    address: str(fd.get("address")),
    payment_status: str(fd.get("payment_status")) ?? "pendiente",
    payment_method: str(fd.get("payment_method")),
    amount_paid: num(fd.get("amount_paid")) ?? 0,
    urgent: fd.get("urgent") === "on",
    notes: str(fd.get("notes")),
  };
}

export async function createOrder(fd: FormData) {
  const supabase = await createClient();
  const customer_id = await ensureCustomer(supabase, fd);
  const items: ItemInput[] = JSON.parse(String(fd.get("items") || "[]"));
  const fields = orderFields(fd);
  const shipping = fields.delivery_method === "delivery" ? Math.max(0, Math.round((num(fd.get("delivery_fee")) ?? 0) * 100) / 100) : 0;
  // Pedidos en $0 son PR (regalo de mercadeo)
  const orderTotal = items.reduce((t, i) => t + (Number(i.unit_price) || 0) * (Number(i.qty) || 1), 0);
  if (items.length && orderTotal === 0) fields.payment_status = "cortesia";
  const { data: order, error } = await supabase
    .from("orders")
    .insert({ ...fields, customer_id })
    .select("id")
    .single();
  if (error) return fail(error);

  const confirmed = fields.payment_status !== "pendiente";
  const rows = await Promise.all(
    items.filter((i) => i.product_id || i.design).map(async (i) => ({
      order_id: order.id,
      product_id: i.product_id || null,
      design: i.design || null,
      size: i.size || null,
      qty: Number(i.qty) || 1,
      unit_price: Number(i.unit_price) || 0,
      unit_cost: await costOf(supabase, i.product_id || null),
      assigned_to: i.assigned_to || null,
      notes: i.notes || null,
      stage: (confirmed ? "bordado" : "nuevo") as Stage,
    })),
  );
  // El envío va como línea "Delivery" (igual que en la tienda), así suma al total y sale en la factura
  const shipRow = rows.length && shipping > 0
    ? [{ order_id: order.id, product_id: null, design: "Delivery", size: null, qty: 1, unit_price: shipping, unit_cost: 0, assigned_to: null, notes: null, stage: "empacado" as Stage }]
    : [];
  if (rows.length) {
    const { error: e2 } = await supabase.from("order_items").insert([...rows, ...shipRow]);
    if (e2) return fail(e2);
    if (confirmed) await consumeForItems(supabase, rows);
  }
  if (fields.payment_status === "pagado") await autoInvoice(supabase, order.id);
  revalidatePath("/pedidos");
  redirect(`/pedidos/${order.id}`);
}

export async function updateOrder(id: string, fd: FormData) {
  const supabase = await createClient();
  const customer_id = await ensureCustomer(supabase, fd);
  const { data: before } = await supabase.from("orders").select("payment_status").eq("id", id).maybeSingle();
  const fields = orderFields(fd);
  // Yappy/ACH de la tienda marcado "Pagado" desde el formulario: se confirma como con el botón.
  if (fields.payment_status === "pagado" && before?.payment_status !== "pagado") {
    const { data: manual } = await supabase.from("payments").select("id").eq("order_id", id).in("provider", ["yappy", "ach"]).eq("status", "pendiente").limit(1);
    if (manual?.length) {
      const { payment_status: _ps, amount_paid: _ap, ...rest } = fields as typeof fields & { amount_paid?: unknown };
      void _ps; void _ap;
      const { error } = await supabase.from("orders").update({ ...rest, customer_id }).eq("id", id);
      if (error) return fail(error);
      return confirmShopPayment(id);
    }
  }
  const { error } = await supabase.from("orders").update({ ...fields, customer_id }).eq("id", id);
  if (error) return fail(error);
  // Pasó a pagado: se envía la factura sola
  const sent = fields.payment_status === "pagado" && before?.payment_status !== "pagado" ? await autoInvoice(supabase, id) : {};
  revalidatePath(`/pedidos/${id}`);
  revalidatePath("/pedidos");
  return sent;
}

export async function deleteOrder(id: string) {
  const supabase = await createClient();
  {
    const { error: err } = await supabase.from("orders").delete().eq("id", id);
    if (err) return fail(err);
  }
  revalidatePath("/pedidos");
  redirect("/pedidos");
}

export async function setItemStage(itemId: string, stage: Stage) {
  const supabase = await createClient();
  const { data: item } = await supabase.from("order_items").select("order_id, stage, product_id, size, qty, stock_reserved, orders(for_stock)").eq("id", itemId).single();
  const forStock = !!(item?.orders as unknown as { for_stock: boolean } | null)?.for_stock;
  {
    const { error: err } = await supabase.from("order_items").update({ stage }).eq("id", itemId);
    if (err) return fail(err);
  }
  // Inventario: cuando una pieza entra a bordado se descuentan los insumos de su receta (una sola vez).
  if (item && item.product_id && stage === "bordado" && ["nuevo", "confirmado"].includes(item.stage)) {
    await consumeMaterials(supabase, item.product_id, item.qty, -1);
  } else if (item && item.product_id && ["nuevo", "confirmado"].includes(stage) && !["nuevo", "confirmado"].includes(item.stage)) {
    await consumeMaterials(supabase, item.product_id, item.qty, +1);
  }
  // Inventario de la Colección (por talla): un pedido de clienta lo baja al entregar;
  // la producción para stock lo sube al terminar ("Entregado" = ya está en stock).
  // (Las compras de la tienda ya descontaron su stock al pagar: stock_reserved.)
  const sign = forStock ? 1 : -1;
  if (item?.stock_reserved) {
    // nada
  } else if (item && item.product_id && stage === "entregado" && item.stage !== "entregado") {
    await adjustStock(supabase, item.product_id, item.size, sign * item.qty);
  } else if (item && item.product_id && item.stage === "entregado" && stage !== "entregado") {
    await adjustStock(supabase, item.product_id, item.size, -sign * item.qty);
  }
  // Cuando todo el pedido de una clienta queda entregado, le llega el correo de cuidado (una sola vez).
  const care = item && stage === "entregado" && item.stage !== "entregado" && !forStock ? await autoCareEmail(supabase, item.order_id) : {};
  revalidatePath("/catalogo", "layout");
  revalidatePath("/pedidos", "layout");
  revalidatePath("/admin");
  return care;
}

export async function updateItem(itemId: string, fd: FormData) {
  const supabase = await createClient();
  const stage = str(fd.get("stage")) as Stage | null;
  const { data: current } = await supabase.from("order_items").select("stage").eq("id", itemId).single();
  {
    const { error: err } = await supabase
      .from("order_items")
      .update({
        design: str(fd.get("design")),
        size: str(fd.get("size")),
        qty: num(fd.get("qty")) ?? 1,
        unit_price: num(fd.get("unit_price")) ?? 0,
        assigned_to: str(fd.get("assigned_to")),
        blocked: fd.get("blocked") === "on",
        blocked_reason: str(fd.get("blocked_reason")),
        notes: str(fd.get("notes")),
      })
      .eq("id", itemId);
    if (err) return fail(err);
  }
  if (stage && current && stage !== current.stage) {
    const r = await setItemStage(itemId, stage);
    if (r) return r;
  }
  revalidatePath("/pedidos", "layout");
}

export async function addItem(orderId: string, fd: FormData) {
  const supabase = await createClient();
  const product_id = str(fd.get("product_id"));
  {
    const { error: err } = await supabase.from("order_items").insert({
      order_id: orderId,
      product_id,
      design: str(fd.get("design")),
      size: str(fd.get("size")),
      qty: num(fd.get("qty")) ?? 1,
      unit_price: num(fd.get("unit_price")) ?? 0,
      unit_cost: await costOf(supabase, product_id),
      assigned_to: str(fd.get("assigned_to")),
    });
    if (err) return fail(err);
  }
  revalidatePath(`/pedidos/${orderId}`);
}

export async function deleteItem(itemId: string, orderId: string) {
  const supabase = await createClient();
  {
    const { error: err } = await supabase.from("order_items").delete().eq("id", itemId);
    if (err) return fail(err);
  }
  revalidatePath(`/pedidos/${orderId}`);
}

/** Yappy/ACH de la tienda: una socia confirma que llegó el pago. Entra al taller, baja el stock y sale la factura. */
export async function confirmShopPayment(orderId: string) {
  const supabase = await createClient();
  const r = await confirmManualPayment(supabase, orderId);
  if ("error" in r) return fail(r.error);
  revalidatePath("/pedidos", "layout");
  revalidatePath("/catalogo", "layout");
  revalidatePath("/admin");
  const extra = r.soldOut ? `${r.soldOut} ${r.soldOut === 1 ? "pieza ya no tenía" : "piezas ya no tenían"} stock y ${r.soldOut === 1 ? "pasó" : "pasaron"} a En bordado.` : null;
  return { notice: [r.notice ?? "Pago confirmado", extra].filter(Boolean).join(" · "), warn: r.warn };
}

export async function markPaid(orderId: string) {
  const supabase = await createClient();
  // Pedido de la tienda por Yappy/ACH: misma confirmación que el botón (stock y etapas según la pieza).
  {
    const { data: manual } = await supabase.from("payments").select("id").eq("order_id", orderId).in("provider", ["yappy", "ach"]).eq("status", "pendiente").limit(1);
    if (manual?.length) return confirmShopPayment(orderId);
  }
  const { data } = await supabase.from("order_items").select("qty, unit_price").eq("order_id", orderId);
  const total = (data ?? []).reduce((s, i) => s + Number(i.unit_price) * i.qty, 0);
  {
    const { error: err } = await supabase.from("orders").update({ payment_status: "pagado", amount_paid: total }).eq("id", orderId);
    if (err) return fail(err);
  }
  // Al pagar, las piezas nuevas pasan a "En bordado" (y se descuentan sus insumos)
  {
    const { data: fresh, error: err } = await supabase
      .from("order_items")
      .update({ stage: "bordado" })
      .eq("order_id", orderId)
      .eq("stage", "nuevo")
      .select("product_id, qty");
    if (err) return fail(err);
    await consumeForItems(supabase, fresh ?? []);
  }
  const sent = await autoInvoice(supabase, orderId);
  revalidatePath("/pedidos", "layout");
  revalidatePath("/admin");
  return sent;
}

export type QuickSaleInput = {
  name: string; customer_id?: string | null; email: string | null; phone: string | null;
  delivery: "pickup" | "delivery"; pickup_point: string | null; address: string | null;
  /** Lo que se cobra por el envío (solo si es envío); va como línea "Delivery" en el pedido y la factura. */
  shipping?: number;
  items: { product_id: string | null; design: string | null; size: string | null; qty: number; price: number }[];
  paid: boolean; payment_method: string | null;
};

/** Venta rápida desde el botón ＋: crea/actualiza la clienta y el pedido en un paso. */
export async function quickSale(input: QuickSaleInput): Promise<{ error: string } | { id: string; number: number; notice?: string; warn?: string }> {
  const name = input.name.trim();
  if (!name) return fail("Escribe el nombre de la clienta.");
  const items = input.items.filter((i) => (i.product_id || i.design) && i.qty > 0);
  if (!items.length) return fail("Agrega al menos una pieza.");
  if (input.delivery === "delivery" && !input.address?.trim()) return fail("Escribe la dirección de envío.");
  const supabase = await createClient();

  // Clienta elegida en el buscador: se le actualizan los datos que se escribieron
  let customerId: string | null = input.customer_id ?? null;
  if (customerId) {
    const patch: Record<string, string> = {};
    if (input.email?.trim()) patch.email = input.email.trim();
    if (input.phone?.trim()) patch.phone = input.phone.trim();
    if (input.delivery === "delivery" && input.address?.trim()) patch.address = input.address.trim();
    if (Object.keys(patch).length) {
      const { error } = await supabase.from("customers").update(patch).eq("id", customerId);
      if (error) return fail(error);
    }
  }
  // Si no, buscar por email, luego celular, luego nombre
  if (!customerId) for (const [col, val] of [["email", input.email], ["phone", input.phone], ["name", name]] as const) {
    if (!val?.trim()) continue;
    const { data } = await supabase.from("customers").select("id, email, phone, address").ilike(col, val.trim()).limit(1).maybeSingle();
    if (data) {
      customerId = data.id;
      const patch: Record<string, string> = {};
      if (!data.email && input.email) patch.email = input.email.trim();
      if (!data.phone && input.phone) patch.phone = input.phone.trim();
      if (input.address?.trim()) patch.address = input.address.trim();
      if (Object.keys(patch).length) await supabase.from("customers").update(patch).eq("id", data.id);
      break;
    }
  }
  if (!customerId) {
    const { data, error } = await supabase
      .from("customers")
      .insert({ name, email: input.email?.trim() || null, phone: input.phone?.trim() || null, address: input.address?.trim() || null })
      .select("id")
      .single();
    if (error) return fail(error);
    customerId = data.id;
  }

  const shipping = input.delivery === "delivery" ? Math.max(0, Math.round((Number(input.shipping) || 0) * 100) / 100) : 0;
  const total = items.reduce((s, i) => s + i.price * i.qty, 0) + shipping;
  const { data: order, error } = await supabase
    .from("orders")
    .insert({
      customer_id: customerId,
      channel: "Instagram",
      delivery_method: input.delivery,
      pickup_point: input.delivery === "pickup" ? input.pickup_point : null,
      address: input.delivery === "delivery" ? input.address?.trim() : null,
      payment_status: total === 0 ? "cortesia" : input.paid ? "pagado" : "pendiente",
      payment_method: input.paid ? input.payment_method : null,
      amount_paid: input.paid ? total : 0,
    })
    .select("id, number")
    .single();
  if (error) return fail(error);

  const rows = await Promise.all(
    items.map(async (i) => ({
      order_id: order.id,
      product_id: i.product_id,
      design: i.design,
      size: i.size,
      qty: i.qty,
      unit_price: i.price,
      unit_cost: await costOf(supabase, i.product_id),
      stage: (input.paid ? "bordado" : "nuevo") as Stage,
    })),
  );
  // Igual que en la tienda: el envío es una línea "Delivery" sin producto ni costo
  const shipRow = shipping > 0
    ? [{ order_id: order.id, product_id: null, design: "Delivery", size: null, qty: 1, unit_price: shipping, unit_cost: 0, stage: "empacado" as Stage }]
    : [];
  const { error: e2 } = await supabase.from("order_items").insert([...rows, ...shipRow]);
  if (e2) {
    await supabase.from("orders").delete().eq("id", order.id);
    return fail(e2);
  }
  if (input.paid) await consumeForItems(supabase, rows);
  let sent: { notice?: string; warn?: string } = {};
  if (input.paid && total > 0) {
    // Sin email no hay a dónde mandar la factura: se avisa sin marcarlo como error
    const { data: c } = await supabase.from("customers").select("email").eq("id", customerId).maybeSingle();
    sent = c?.email ? await autoInvoice(supabase, order.id) : { notice: "Sin email: la factura no se envió." };
  }
  revalidatePath("/", "layout");
  return { id: order.id, number: order.number, ...sent };
}

/** Botón "Enviar factura": envía (o reenvía) cuando la clienta lo pida. */
export async function sendInvoice(orderId: string) {
  const supabase = await createClient();
  const r = await deliverInvoice(supabase, orderId);
  revalidatePath(`/pedidos/${orderId}`);
  if (r && "error" in r) return fail(r.error);
}

export type StockLine = { product_id: string; size: string | null; qty: number; assigned_to: string | null };

/** Producción para stock: un "pedido" sin clienta que al terminar suma al inventario. */
export async function createStockBatch(input: { lines: StockLine[]; due_date: string | null; notes: string | null }) {
  const lines = input.lines.filter((l) => l.product_id && l.qty > 0);
  if (!lines.length) return fail("Elige al menos un producto.");
  const supabase = await createClient();
  const { data: order, error } = await supabase
    .from("orders")
    .insert({
      for_stock: true,
      channel: "Stock",
      due_date: input.due_date,
      notes: input.notes,
      payment_status: "pagado",
      amount_paid: 0,
    })
    .select("id, number")
    .single();
  if (error) return fail(error);
  const rows = await Promise.all(
    lines.map(async (l) => ({
      order_id: order.id,
      product_id: l.product_id,
      size: l.size,
      qty: l.qty,
      unit_price: 0,
      unit_cost: await costOf(supabase, l.product_id),
      assigned_to: l.assigned_to,
      stage: "nuevo" as Stage,
    })),
  );
  const { error: e2 } = await supabase.from("order_items").insert(rows);
  if (e2) {
    await supabase.from("orders").delete().eq("id", order.id);
    return fail(e2);
  }
  revalidatePath("/pedidos", "layout");
  revalidatePath("/admin");
  return { id: order.id as string, number: order.number as number };
}

/** Guarda solo los datos que faltaban (campos vacíos se ignoran). */
export async function completeOrder(orderId: string, fd: FormData) {
  const supabase = await createClient();
  const orderPatch: Record<string, string> = {};
  for (const k of ["due_date", "pickup_point", "address"]) {
    const v = str(fd.get(k));
    if (v) orderPatch[k] = v;
  }
  if (fd.get("is_pr") === "on") orderPatch.payment_status = "cortesia";
  if (Object.keys(orderPatch).length) {
    const { error } = await supabase.from("orders").update(orderPatch).eq("id", orderId);
    if (error) return fail(error);
  }

  // Clienta: crear si no hay, o agregarle contacto
  const customerId = str(fd.get("customer_id"));
  const newName = str(fd.get("customer_name"));
  const contact: Record<string, string> = {};
  const phone = str(fd.get("phone"));
  const ig = str(fd.get("instagram"));
  const email = str(fd.get("email"));
  if (phone) contact.phone = phone;
  if (ig) contact.instagram = ig.replace(/^@/, "");
  if (email) contact.email = email;
  if (customerId && Object.keys(contact).length) {
    const { error } = await supabase.from("customers").update(contact).eq("id", customerId);
    if (error) return fail(error);
  } else if (!customerId && newName) {
    const { data, error } = await supabase.from("customers").insert({ name: newName, ...contact }).select("id").single();
    if (error) return fail(error);
    await supabase.from("orders").update({ customer_id: data.id }).eq("id", orderId);
  }

  // Piezas
  for (const [k, v] of fd.entries()) {
    const m = /^(size|price|design)_(.+)$/.exec(k);
    const val = typeof v === "string" ? v.trim() : "";
    if (!m || !val) continue;
    const patch = m[1] === "size" ? { size: val } : m[1] === "design" ? { design: val } : { unit_price: num(val) ?? 0 };
    const { error } = await supabase.from("order_items").update(patch).eq("id", m[2]).eq("order_id", orderId);
    if (error) return fail(error);
  }
  revalidatePath("/pedidos", "layout");
  revalidatePath("/admin");
}

/** Revisa con CuboPago los cobros con tarjeta pendientes de un pedido (por si el aviso no llegó). */
export async function checkCardPayments(orderId: string) {
  const admin = createAdminClient();
  if (!admin || !cuboConfigured()) return fail("Falta configurar CuboPago (CUBO_API_URL, CUBO_API_KEY y SUPABASE_SECRET_KEY en Vercel).");
  try {
    await settlePendingForOrder(admin, orderId);
  } catch (e) {
    return fail(`No se pudo consultar CuboPago: ${e instanceof Error ? e.message : "error"}`);
  }
  revalidatePath("/pedidos", "layout");
  revalidatePath("/admin");
}
