import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createOneUseLink, cuboPhone } from "@/lib/cubo";
import { adjustStock } from "@/lib/stock";
import { autoInvoice, sendPendingPaymentEmail } from "@/lib/invoice-mail";
import { ORDER_METHOD, type ManualPayMethod, type ShopPayMethod } from "@/lib/pay-methods";
import { notifyNewWebOrder } from "@/lib/new-order-mail";
import { CARD_METHOD, embroideryOf } from "@/lib/constants";
import { consumeForItems } from "@/lib/inventory";
import { todayISO } from "@/lib/format";
import { checkCode, discounted, markCodeUsed } from "@/lib/subscribers";
import { preorderLabel } from "@/lib/preorder";
import { type DeliveryFees, type DeliveryZone, zoneLabel } from "@/lib/shipping";
import { SALE, isSaleCode, onSale, saleExcluded, salePrice, salePricesOn, saleRunning } from "@/lib/sale";

/** Fecha de entrega del pedido según sus pre-orders: la más lejana (null si no hay fecha). */
function preorderDue(lines: CheckoutLine[]) {
  const dates = lines.map((l) => l.preorder?.date).filter((d): d is string => !!d).sort();
  return dates.at(-1) ?? null;
}

/** Puntos de retiro que ve la clienta en la tienda. */
export const SHOP_PICKUP_POINTS = ["El Cangrejo", "Tumba Muerto"];
function feeFromEnv(raw: string | undefined, def: number): number | null {
  const v = raw === undefined || raw === "" ? def : Number(raw);
  return Number.isFinite(v) && v > 0 ? Math.round(v * 100) / 100 : null;
}
/** Costo del delivery dentro de la ciudad de Panamá ($5). TIENDA_DELIVERY lo cambia; "0" = se coordina aparte. */
export function deliveryFee(): number | null {
  return feeFromEnv(process.env.TIENDA_DELIVERY, 5);
}
/** Costo del envío al interior, fuera de la ciudad de Panamá ($10). TIENDA_DELIVERY_INTERIOR lo cambia. */
export function interiorFee(): number | null {
  return feeFromEnv(process.env.TIENDA_DELIVERY_INTERIOR, 10);
}
/** Los dos costos de envío que ve la clienta en el checkout. */
export function deliveryFees(): DeliveryFees {
  return { ciudad: deliveryFee(), interior: interiorFee() };
}

export type CheckoutInput = {
  name: string; phone: string; email: string;
  delivery: "pickup" | "delivery"; pickup_point: string | null; address: string | null; notes: string | null;
  /** Solo delivery: dentro de la ciudad de Panamá o al interior. */
  zone?: DeliveryZone | null;
  lines: { productId: string; size: string | null; qty: number; custom?: { embroidery: string; idea: string; photo: string | null } | null }[];
  /** Código de bienvenida del pop-up (10% en el primer pedido). */
  discount_code?: string | null;
  /** Forma de pago (por defecto tarjeta). */
  method?: ShopPayMethod;
};

export type CheckoutLine = {
  product_id: string; name: string; size: string | null; qty: number; price: number; image_url: string | null;
  /** Solo custom: tamaño del bordado, idea y foto de referencia. */
  custom?: { embroidery: string; label: string; idea: string; photo: string | null } | null;
  /** Pre-order: no sale del stock; se borda después del pago. date = entrega estimada. */
  preorder?: { date: string | null } | null;
  /** Con el 15% del end of year sale (price ya viene rebajado). */
  sale?: boolean;
};

/** Solo aceptamos fotos subidas a nuestro bucket de referencias. */
export function isRefPhoto(url: string | null | undefined) {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/+$/, "");
  return !!url && !!base && url.startsWith(`${base}/storage/v1/object/public/custom-refs/`) && !url.includes("..");
}
export type CheckoutData = {
  customer: { name: string; phone: string; email: string };
  delivery: "pickup" | "delivery"; pickup_point: string | null; address: string | null; notes: string | null;
  /** Solo delivery: ciudad de Panamá o interior (pagos viejos no lo tienen = ciudad). */
  zone?: DeliveryZone | null;
  fee: number; lines: CheckoutLine[];
  /** Código de bienvenida aplicado: los precios de las líneas ya vienen con el descuento. */
  discount?: { code: string; pct: number; amount: number; sale?: boolean } | null;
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
  type InLine = CheckoutInput["lines"][number];
  const merged = new Map<string, InLine>();
  (input.lines ?? []).forEach((l, i) => {
    if (!UUID.test(l.productId) || !(l.qty > 0)) return;
    const k = l.custom ? `custom-${i}` : `${l.productId}|${l.size ?? ""}`;
    const prev = merged.get(k);
    merged.set(k, { productId: l.productId, size: l.size ?? null, qty: Math.min(20, Math.floor((prev?.qty ?? 0) + l.qty)), custom: l.custom ?? null });
  });
  const lines = [...merged.values()];
  if (lines.length > 30) return { error: "Tu carrito tiene demasiadas piezas." };
  if (!lines.length) return { error: "Tu carrito está vacío." };

  type Row = { id: string; name: string; price: number; image_url: string | null; line: string; sizes: string[] | null; is_public: boolean; active: boolean; preorder?: boolean; preorder_date?: string | null; product_stock: { size: string; qty: number }[] | null };
  const query = (cols: string) => admin
    .from("products")
    .select(`id, name, price, image_url, line, sizes, is_public, active, ${cols}product_stock(size, qty)`)
    .in("id", [...new Set(lines.map((l) => l.productId))])
    .returns<Row[]>();
  const first = await query("preorder, preorder_date, ");
  const products = first.error ? (await query("")).data : first.data; // base sin la migración 0027 de pre-orders
  const byId = new Map((products ?? []).map((p) => [p.id, p]));

  const out: CheckoutLine[] = [];
  for (const l of lines) {
    const p = byId.get(l.productId);
    if (!p || !p.is_public || !p.active) return { error: "Una pieza de tu carrito ya no está disponible. Revisa tu carrito." };
    if (l.custom) {
      const e = embroideryOf(l.custom.embroidery);
      const idea = String(l.custom.idea ?? "").trim().slice(0, 1000);
      const photo = isRefPhoto(l.custom.photo) ? l.custom.photo : null;
      if (p.line === "coleccion" || !e) return { error: "Revisa tu pieza custom en el carrito." };
      if (!idea && !photo) return { error: `Cuéntanos tu idea para ${p.name} o sube una foto.` };
      if ((p.sizes?.length ?? 0) > 1 && !(p.sizes ?? []).includes(l.size ?? "")) return { error: `Elige la talla de ${p.name}.` };
      out.push({ product_id: p.id, name: p.name, size: l.size, qty: l.qty, price: e.price, image_url: p.image_url, custom: { embroidery: e.key, label: e.label, idea, photo } });
      continue;
    }
    if (p.line !== "coleccion") return { error: "Una pieza de tu carrito ya no está disponible. Revisa tu carrito." };
    if (p.preorder) {
      // Pre-order: se puede pedir sin stock, pero la talla tiene que existir.
      const sizes = p.sizes?.length ? p.sizes : (p.product_stock ?? []).map((s) => s.size);
      if (sizes.length && !sizes.includes(l.size ?? "")) return { error: `Elige la talla de ${p.name}.` };
      out.push({ product_id: p.id, name: p.name, size: l.size, qty: l.qty, price: salePrice(Number(p.price), p.line, p.name), image_url: p.image_url, preorder: { date: p.preorder_date ?? null }, ...(onSale(p.line, p.name) ? { sale: true } : {}) });
      continue;
    }
    const stock = (p.product_stock ?? []).find((s) => s.size === l.size)?.qty ?? 0;
    if (stock < l.qty) return { error: stock > 0 ? `De ${p.name}${l.size ? ` (${l.size})` : ""} solo quedan ${stock}.` : `${p.name}${l.size ? ` (${l.size})` : ""} se agotó.` };
    out.push({ product_id: p.id, name: p.name, size: l.size, qty: l.qty, price: salePrice(Number(p.price), p.line, p.name), image_url: p.image_url, ...(onSale(p.line, p.name) ? { sale: true } : {}) });
  }

  // Código de bienvenida: descuento sobre las piezas (no sobre el delivery), línea por línea.
  // Regla de Ibrahim: no se combinan ofertas. Mientras el sale está activo el 10% no aplica a nada
  // (ni a custom); el código no se gasta y queda para después del sale.
  let discount: CheckoutData["discount"] = null;
  if (isSaleCode(input.discount_code)) {
    // Código del sale: 15% en la Colección (no custom). Si el 15% ya va en los precios, no se descuenta dos veces.
    if (!saleRunning()) return { error: `El ${SALE.name} ya terminó. Quita el código para seguir.` };
    const eligible = out.filter((l) => !l.custom && !l.sale && !saleExcluded(l.name));
    if (!salePricesOn() && eligible.length) {
      const before = eligible.reduce((s, l) => s + l.price * l.qty, 0);
      for (const l of eligible) { l.price = discounted(l.price, SALE.pct); l.sale = true; }
      const after = eligible.reduce((s, l) => s + l.price * l.qty, 0);
      discount = { code: SALE.code, pct: SALE.pct, amount: Math.round((before - after) * 100) / 100, sale: true };
    }
  } else if (input.discount_code?.trim()) {
    if (saleRunning()) return { error: `Las ofertas no se combinan: tu código de bienvenida no aplica durante el ${SALE.name} (el ${SALE.pct}% ya va en los precios). Quítalo para seguir.` };
    const c = await checkCode(admin, input.discount_code, email);
    if ("error" in c) return c;
    const before = out.reduce((s, l) => s + l.price * l.qty, 0);
    for (const l of out) l.price = discounted(l.price, c.pct);
    const after = out.reduce((s, l) => s + l.price * l.qty, 0);
    discount = { code: c.code, pct: c.pct, amount: Math.round((before - after) * 100) / 100 };
  }

  const zone: DeliveryZone | null = delivery === "delivery" ? (input.zone === "interior" ? "interior" : "ciudad") : null;
  const fee = zone ? deliveryFees()[zone] ?? 0 : 0;
  const total = out.reduce((s, l) => s + l.price * l.qty, 0) + fee;
  return {
    data: { customer: { name, phone, email }, delivery, pickup_point, address, notes: input.notes?.trim().slice(0, 500) || null, zone, fee, lines: out, discount },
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
    name: `${l.name}${l.size && !["única", "propio"].includes(l.size) ? ` · ${l.size}` : ""}${l.custom ? ` · bordado ${l.custom.label.toLowerCase()}` : ""}${l.preorder ? " · pre-order" : ""}${l.sale ? ` (sale -${SALE.pct}%)` : data.discount ? ` (-${data.discount.pct}%)` : ""}`.slice(0, 100),
    price: l.price.toFixed(2),
    quantity: l.qty,
    ...(l.image_url?.startsWith("http") ? { url: l.image_url } : l.image_url ? { url: `${origin}${l.image_url}` } : {}),
  }));
  if (data.fee > 0) items.push({ name: `Delivery · ${zoneLabel(data.zone)}`, price: data.fee.toFixed(2), quantity: 1 });

  try {
    const link = await createOneUseLink({
      description: "entrehilos · Compra en la tienda",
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

/**
 * Yappy o transferencia ACH: el pedido se crea YA (para que la clienta tenga su número y su página),
 * pero queda "sin pagar", con las piezas en "Nuevo" y sin tocar el inventario, hasta que una socia
 * confirme el pago en el app (confirmManualPayment). Le llega un correo con el resumen y los datos para pagar.
 */
export async function startManualCheckout(admin: SupabaseClient, input: CheckoutInput, method: ManualPayMethod): Promise<{ token: string } | { error: string }> {
  const v = await validateCheckout(admin, input);
  if ("error" in v) return v;
  const { data, total } = v;
  const { data: pay, error } = await admin.from("payments").insert({ order_id: null, amount: total, checkout: data, provider: method }).select("id").single();
  if (error || !pay) return { error: "No pudimos guardar tu pedido. Intenta de nuevo en un momento." };
  const order = await createOrderFromCheckout(admin, pay.id, data, total, method);
  if (!order) return { error: "No pudimos guardar tu pedido. Intenta de nuevo o escríbenos por Instagram." };
  return { token: order.pay_token };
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

/**
 * Pago de la tienda confirmado por Cubo: se crea el pedido ya pagado y se descuenta el stock.
 * Con `manual` (Yappy/ACH): se crea sin pagar, todo en "Nuevo", sin descontar stock ni insumos.
 */
export async function createOrderFromCheckout(admin: SupabaseClient, paymentId: string, data: CheckoutData, amount: number, manual?: ManualPayMethod): Promise<{ id: string; pay_token: string } | null> {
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
      payment_status: manual ? "pendiente" : "pagado",
      // Pre-order: la entrega estimada más lejana es la fecha del pedido (así sale en prioridades).
      due_date: preorderDue(data.lines),
      payment_method: manual ? ORDER_METHOD[manual] : CARD_METHOD,
      amount_paid: manual ? 0 : amount,
      notes: [
        manual ? `Pago por ${manual === "yappy" ? "Yappy" : "transferencia ACH"}: confirmar en el app cuando llegue` : null,
        data.notes,
        data.delivery === "delivery" ? `Envío: ${zoneLabel(data.zone)}` : null,
        data.delivery === "delivery" && !data.fee ? "Delivery: coordinar costo con la clienta" : null,
        data.lines.some((l) => l.preorder) ? `Incluye pre-order (${preorderLabel(preorderDue(data.lines))})` : null,
        data.lines.some((l) => l.sale) ? `End of year sale: ${SALE.pct}% en piezas de la colección${data.discount?.sale ? ` (código ${data.discount.code})` : ""}` : null,
        data.discount && !data.discount.sale ? `Descuento de bienvenida ${data.discount.pct}% (código ${data.discount.code}): -$${data.discount.amount.toFixed(2)}` : null,
      ].filter(Boolean).join(" · ") || null,
    })
    .select("id, pay_token")
    .single();
  if (error || !order) {
    console.error("[tienda] no se pudo crear el pedido del pago", paymentId, error);
    await admin.from("payments").update(manual ? { status: "rechazado", rejection_reason: "No se pudo crear el pedido" } : { rejection_reason: "Pagado, pero no se pudo crear el pedido. Crearlo a mano." }).eq("id", paymentId);
    return null;
  }
  await admin.from("payments").update({ order_id: order.id }).eq("id", paymentId);
  if (data.discount && !data.discount.sale) await markCodeUsed(admin, data.discount.code, order.id);

  const ids = data.lines.map((l) => l.product_id);
  const { data: costs } = await admin.from("product_costs").select("product_id, unit_cost").in("product_id", ids);
  const costOf = new Map((costs ?? []).map((c) => [c.product_id, Number(c.unit_cost)]));
  const rows: Record<string, unknown>[] = data.lines.map((l) =>
    l.custom
      ? {
          // Custom pagado = "En bordado" (se descuentan los insumos de su receta).
          order_id: order.id, product_id: l.product_id, size: l.size, qty: l.qty, unit_price: l.price,
          unit_cost: costOf.get(l.product_id) ?? null, stage: "bordado", stock_reserved: false,
          design: `Bordado ${l.custom.label.toLowerCase()}${l.custom.idea ? `: ${l.custom.idea.slice(0, 180)}` : ""}`,
          notes: [l.custom.idea.length > 180 ? l.custom.idea : null, l.custom.photo ? `Foto de referencia: ${l.custom.photo}` : null].filter(Boolean).join("\n") || null,
        }
      : l.preorder
      ? {
          // Pre-order pagado = "En bordado": no sale del stock, se borda para ella (se descuentan los insumos).
          order_id: order.id, product_id: l.product_id, size: l.size, qty: l.qty, unit_price: l.price,
          unit_cost: costOf.get(l.product_id) ?? null, stage: "bordado", stock_reserved: false,
          design: null, notes: `Pre-order · ${preorderLabel(l.preorder.date)}`,
        }
      : {
          order_id: order.id, product_id: l.product_id, size: l.size, qty: l.qty, unit_price: l.price,
          unit_cost: costOf.get(l.product_id) ?? null,
          // Piezas de la Colección: ya están bordadas, falta planchar, empacar y entregar.
          stage: "listo", stock_reserved: true, design: null, notes: null,
        },
  );
  // Yappy/ACH: nada entra al taller ni sale del stock hasta que se confirme el pago.
  if (manual) for (const r of rows) { r.stage = "nuevo"; r.stock_reserved = false; }
  // Todas las filas con las mismas columnas: así ninguna queda en null por faltar.
  if (data.fee > 0) rows.push({ order_id: order.id, product_id: null, size: null, qty: 1, unit_price: data.fee, unit_cost: 0, stage: "empacado", stock_reserved: false, design: "Delivery", notes: zoneLabel(data.zone) });
  const { error: e2 } = await admin.from("order_items").insert(rows);
  if (e2) console.error("[tienda] piezas del pedido", order.id, e2);
  if (manual) {
    await sendPendingPaymentEmail(admin, order.id, manual);
  } else {
    for (const l of data.lines) if (!l.custom && !l.preorder) await adjustStock(admin, l.product_id, l.size, -l.qty);
    await consumeForItems(admin, data.lines.filter((l) => l.custom || l.preorder));
    await autoInvoice(admin, order.id);
  }
  await notifyNewWebOrder(admin, order.id, data, amount, manual);
  return order as { id: string; pay_token: string };
}
