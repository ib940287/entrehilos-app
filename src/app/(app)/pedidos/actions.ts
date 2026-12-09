"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import nodemailer from "nodemailer";
import { fail } from "@/lib/action";
import { INVOICE_SELECT, buildInvoicePdf, type InvoiceOrder } from "@/lib/invoice";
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
  if (rows.length) {
    const { error: e2 } = await supabase.from("order_items").insert(rows);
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
  const { data: item } = await supabase.from("order_items").select("stage, product_id, qty, orders(for_stock)").eq("id", itemId).single();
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
  // Inventario del producto: un pedido de clienta lo baja al entregar;
  // la producción para stock lo sube al terminar ("Entregado" = ya está en stock).
  const sign = forStock ? 1 : -1;
  if (item && item.product_id && stage === "entregado" && item.stage !== "entregado") {
    await adjustProductStock(supabase, item.product_id, sign * item.qty, forStock);
  } else if (item && item.product_id && item.stage === "entregado" && stage !== "entregado") {
    await adjustProductStock(supabase, item.product_id, -sign * item.qty, forStock);
  }
  if (forStock) revalidatePath("/catalogo", "layout");
  revalidatePath("/pedidos", "layout");
  revalidatePath("/");
}

async function consumeMaterials(supabase: Awaited<ReturnType<typeof createClient>>, productId: string, qty: number, sign: 1 | -1) {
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
async function consumeForItems(supabase: Awaited<ReturnType<typeof createClient>>, items: { product_id: string | null; qty: number }[]) {
  for (const i of items) if (i.product_id) await consumeMaterials(supabase, i.product_id, i.qty, -1);
}

async function adjustProductStock(supabase: Awaited<ReturnType<typeof createClient>>, productId: string, delta: number, startStock = false) {
  const { data: p } = await supabase.from("products").select("stock").eq("id", productId).single();
  if (!p) return;
  // Productos "hechos a pedido" (stock vacío) empiezan a llevar stock cuando se producen para stock
  if (p.stock === null && !startStock) return;
  await supabase.from("products").update({ stock: Math.max(0, (p.stock ?? 0) + delta) }).eq("id", productId);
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

export async function markPaid(orderId: string) {
  const supabase = await createClient();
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
  revalidatePath("/");
  return sent;
}

export type QuickSaleInput = {
  name: string; customer_id?: string | null; email: string | null; phone: string | null;
  delivery: "pickup" | "delivery"; pickup_point: string | null; address: string | null;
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
  if (items.some((i) => i.price > 0) && !input.email?.trim()) return fail("Escribe el email de la clienta para enviarle la factura.");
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

  const total = items.reduce((s, i) => s + i.price * i.qty, 0);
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
  const { error: e2 } = await supabase.from("order_items").insert(rows);
  if (e2) {
    await supabase.from("orders").delete().eq("id", order.id);
    return fail(e2);
  }
  if (input.paid) await consumeForItems(supabase, rows);
  const sent = input.paid && total > 0 ? await autoInvoice(supabase, order.id) : {};
  revalidatePath("/", "layout");
  return { id: order.id, number: order.number, ...sent };
}

type Supa = Awaited<ReturnType<typeof createClient>>;

/** Arma el PDF y lo envía por Gmail. Devuelve un mensaje de error, o null si se envió. */
async function deliverInvoice(supabase: Supa, orderId: string, onlyIfUnsent = false): Promise<{ error: string } | { to: string } | null> {
  const user = process.env.GMAIL_USER;
  const pass = process.env.GMAIL_APP_PASSWORD;
  const { data } = await supabase.from("orders").select(INVOICE_SELECT).eq("id", orderId).maybeSingle();
  if (!data) return { error: "No se encontró el pedido." };
  const o = data as unknown as InvoiceOrder & { invoice_sent_at?: string | null };
  if (onlyIfUnsent && o.invoice_sent_at) return null;
  const to = o.customers?.email;
  if (!to) return { error: "La clienta no tiene email. Agrégalo en su ficha." };
  if (!user || !pass) return { error: "Falta configurar el correo de envío (GMAIL_USER y GMAIL_APP_PASSWORD en Vercel)." };

  const pdf = await buildInvoicePdf(o);
  const first = o.customers?.name.split(" ")[0] ?? "";
  try {
    const transport = nodemailer.createTransport({ service: "gmail", auth: { user, pass } });
    await transport.sendMail({
      from: `EntreHilos <${user}>`,
      to,
      subject: `Pedido #${o.number}`,
      text: `Hola ${first}!\n\nGracias por tu compra en EntreHilos. Te adjuntamos la factura de tu pedido #${o.number}.\n\nCualquier cosa nos escribes por Instagram @${process.env.NEXT_PUBLIC_INSTAGRAM ?? "entrehilos.pa"}.\n\nCon cariño,\nEntreHilos · bordado a mano en Panamá`,
      attachments: [{ filename: `EntreHilos-Pedido-${o.number}.pdf`, content: Buffer.from(pdf), contentType: "application/pdf" }],
    });
  } catch (e) {
    return { error: `No se pudo enviar el correo: ${e instanceof Error ? e.message : "error desconocido"}` };
  }
  await supabase.from("orders").update({ invoice_sent_at: new Date().toISOString() }).eq("id", orderId);
  return { to };
}

/** Envío automático al quedar pagado: nunca hace fallar la venta, solo avisa. */
async function autoInvoice(supabase: Supa, orderId: string): Promise<{ notice?: string; warn?: string }> {
  const r = await deliverInvoice(supabase, orderId, true);
  if (!r) return {};
  if ("error" in r) return { warn: `Guardado, pero la factura no se envió: ${r.error}` };
  return { notice: `Factura enviada a ${r.to}` };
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
  revalidatePath("/");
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
  revalidatePath("/");
}
