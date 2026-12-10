import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createOneUseLink, cuboPhone } from "@/lib/cubo";
import { adjustStock } from "@/lib/stock";
import { autoInvoice } from "@/lib/invoice-mail";
import { CARD_METHOD } from "@/lib/constants";
import { todayISO } from "@/lib/format";

/** Puntos de retiro que ve la clienta en la tienda. */
export const SHOP_PICKUP_POINTS = ["El Cangrejo", "Tumba Muerto"];
/** Costo del delivery en la tienda. Sin valor: se coordina aparte y no se cobra en línea. */
export function deliveryFee(): number | null {
  const v = Number(process.env.TIENDA_DELIVERY);
  return Number.isFinite(v) && v > 0 ? Math.round(v * 100) / 100 : null;
}

export type CheckoutInput = {
  name: string; phone: string; email: string;
  delivery: "pickup" | "delivery"; pickup_point: string | null; address: string | null; notes: string | null;
  lines: { productId: string; size: string | null; qty: number }[];
};

export type CheckoutLine = { product_id: string; name: string; size: string | null; qty: number; price: number; image_url: string | null };
export type CheckoutData = {
  customer: { name: string; phone: string; email: string };
  delivery: "pickup" | "delivery"; pickup_point: string | null; address: string | null; notes: string | null;
  fee: number; lines: CheckoutLine[];
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const cents = (n: number) => Math.round(n * 100);

/** Revisa datos, precios y stock en la base (nunca se confía en lo que manda el teléfono). */
export async function validateCheckout(admin: SupabaseClient, input: CheckoutInput): Promise<{ error: string } | { data: CheckoutData; total: number }> {
  const name = input.name?.trim() ?? "";
  const phone = input.phone?.trim() ?? "";
  const email = input.email?.trim().toLowerCase() ?? "";
  if (name.length < 2) return { error: "Escribe tu nombre." };
  if (phone.replace(/\D/g, "").length < 7) return { error: "Escribe tu celular." };
  if (!EMAIL.test(email)) return { error: "Revisa tu email: ahí te llega la factura." };
  const delivery = input.delivery === "delivery" ? "delivery" : "pickup";
  const pickup_point = delivery === "pickup" ? input.pickup_point : null;
  if (delivery === "pickup" && !SHOP_PICKUP_POINTS.includes(pickup_point ?? "")) return { error: "Elige dónde retiras." };
  const address = delivery === "delivery" ? input.address?.trim() || null : null;
  if (delivery === "delivery" && (!address || address.length < 6)) return { error: "Escribe la dirección para el delivery." };

  // Junta líneas repetidas
  const merged = new Map<string, { productId: string; size: string | null; qty: number }>();
  for (const l of input.lines ?? []) {
    if (!UUID.test(l.productId) || !(l.qty > 0)) continue;
    const k = `${l.productId}|${l.size ?? ""}`;
    const prev = merged.get(k);
    merged.set(k, { productId: l.productId, size: l.size ?? null, qty: Math.min(20, Math.floor((prev?.qty ?? 0) + l.qty)) });
  }
  const lines = [...merged.values()];
  if (!lines.length) return { error: "Tu carrito está vacío." };

  const { data: products } = await admin
    .from("products")
    .select("id, name, price, image_url, line, is_public, active, product_stock(size, qty)")
    .in("id", [...new Set(lines.map((l) => l.productId))]);
  const byId = new Map((products ?? []).map((p) => [p.id, p]));

  const out: CheckoutLine[] = [];
  for (const l of lines) {
    const p = byId.get(l.productId);
    if (!p || !p.is_public || !p.active || p.line !== "coleccion") return { error: "Una pieza de tu carrito ya no está disponible. Revisa tu carrito." };
    const stock = ((p.product_stock ?? []) as { size: string; qty: number }[]).find((s) => s.size === l.size)?.qty ?? 0;
    if (stock < l.qty) return { error: stock > 0 ? `De ${p.name}${l.size ? ` (${l.size})` : ""} solo quedan ${stock}.` : `${p.name}${l.size ? ` (${l.size})` : ""} se agotó.` };
    out.push({ product_id: p.id, name: p.name, size: l.size, qty: l.qty, price: Number(p.price), image_url: p.image_url });
  }

  const fee = delivery === "delivery" ? deliveryFee() ?? 0 : 0;
  const total = out.reduce((s, l) => s + l.price * l.qty, 0) + fee;
  return {
    data: { customer: { name, phone, email }, delivery, pickup_point, address, notes: input.notes?.trim().slice(0, 500) || null, fee, lines: out },
    total: Math.round(total * 100) / 100,
  };
}

/** Crea el pago en Cubo para el carrito y devuelve a dónde mandar a la clienta. */
export async function startShopCheckout(admin: SupabaseClient, input: CheckoutInput, origin: string): Promise<{ url: string } | { error: string }> {
  const v = await validateCheckout(admin, input);
  if ("error" in v) return v;
  const { data, total } = v;

  const { data: pay, error } = await admin.from("payments").insert({ order_id: null, amount: total, checkout: data }).select("id").single();
  if (error || !pay) return { error: "No pudimos iniciar el pago. Intenta de nuevo en un momento." };

  const items = data.lines.map((l) => ({
    name: `${l.name}${l.size && l.size !== "única" ? ` · ${l.size}` : ""}`.slice(0, 100),
    price: l.price.toFixed(2),
    quantity: l.qty,
    ...(l.image_url?.startsWith("http") ? { url: l.image_url } : l.image_url ? { url: `${origin}${l.image_url}` } : {}),
  }));
  if (data.fee > 0) items.push({ name: "Delivery", price: data.fee.toFixed(2), quantity: 1 });

  try {
    const link = await createOneUseLink({
      description: "EntreHilos · Compra en la tienda",
      amount: cents(total),
      redirectUri: `${origin}/tienda/gracias?p=${pay.id}`,
      metadata: { paymentId: pay.id, source: "tienda" },
      clientName: data.customer.name,
      clientEmail: data.customer.email,
      clientPhone: cuboPhone(data.customer.phone),
      items,
    });
    await admin.from("payments").update({ payment_intent_token: link.paymentIntentToken, checkout_url: link.cuboRedirectUri }).eq("id", pay.id);
    return { url: link.cuboRedirectUri };
  } catch (e) {
    console.error("[cubo] checkout tienda", e);
    await admin.from("payments").update({ status: "rechazado", rejection_reason: "No se pudo crear el link" }).eq("id", pay.id);
    return { error: "El sistema de pagos no respondió. Intenta de nuevo en un momento." };
  }
}

async function customerFor(admin: SupabaseClient, c: CheckoutData["customer"], address: string | null) {
  for (const [col, val] of [["email", c.email], ["phone", c.phone]] as const) {
    const { data } = await admin.from("customers").select("id, email, phone").ilike(col, val).limit(1).maybeSingle();
    if (data) {
      const patch: Record<string, string> = {};
      if (!data.email) patch.email = c.email;
      if (!data.phone) patch.phone = c.phone;
      if (address) patch.address = address;
      if (Object.keys(patch).length) await admin.from("customers").update(patch).eq("id", data.id);
      return data.id as string;
    }
  }
  const { data } = await admin.from("customers").insert({ name: c.name, email: c.email, phone: c.phone, address }).select("id").single();
  return (data?.id as string) ?? null;
}

/** Pago de la tienda confirmado por Cubo: se crea el pedido ya pagado y se descuenta el stock. */
export async function createOrderFromCheckout(admin: SupabaseClient, paymentId: string, data: CheckoutData, amount: number) {
  const customer_id = await customerFor(admin, data.customer, data.address);
  const { data: order, error } = await admin
    .from("orders")
    .insert({
      customer_id,
      channel: "Tienda web",
      order_date: todayISO(),
      delivery_method: data.delivery,
      pickup_point: data.pickup_point,
      address: data.address,
      payment_status: "pagado",
      payment_method: CARD_METHOD,
      amount_paid: amount,
      notes: [data.notes, data.delivery === "delivery" && !data.fee ? "Delivery: coordinar costo con la clienta" : null].filter(Boolean).join(" · ") || null,
    })
    .select("id")
    .single();
  if (error || !order) {
    console.error("[tienda] no se pudo crear el pedido del pago", paymentId, error);
    await admin.from("payments").update({ rejection_reason: "Pagado, pero no se pudo crear el pedido. Crearlo a mano." }).eq("id", paymentId);
    return;
  }
  await admin.from("payments").update({ order_id: order.id }).eq("id", paymentId);

  const ids = data.lines.map((l) => l.product_id);
  const { data: costs } = await admin.from("product_costs").select("product_id, unit_cost").in("product_id", ids);
  const costOf = new Map((costs ?? []).map((c) => [c.product_id, Number(c.unit_cost)]));
  const rows: Record<string, unknown>[] = data.lines.map((l) => ({
    order_id: order.id, product_id: l.product_id, size: l.size, qty: l.qty, unit_price: l.price,
    unit_cost: costOf.get(l.product_id) ?? null,
    // Piezas de la Colección: ya están hechas, solo falta empacar y entregar.
    stage: "empacado", stock_reserved: true,
  }));
  if (data.fee > 0) rows.push({ order_id: order.id, product_id: null, design: "Delivery", qty: 1, unit_price: data.fee, unit_cost: 0, stage: "empacado" });
  const { error: e2 } = await admin.from("order_items").insert(rows);
  if (e2) console.error("[tienda] piezas del pedido", order.id, e2);
  for (const l of data.lines) await adjustStock(admin, l.product_id, l.size, -l.qty);
  await autoInvoice(admin, order.id);
}
