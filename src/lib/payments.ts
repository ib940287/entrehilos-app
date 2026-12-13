import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createOneUseLink, cuboPhone, getTransaction } from "@/lib/cubo";
import { consumeForItems } from "@/lib/inventory";
import { autoInvoice } from "@/lib/invoice-mail";
import { CARD_METHOD } from "@/lib/constants";
import { createOrderFromCheckout, type CheckoutData } from "@/lib/shop";
import { orderNo } from "@/lib/format";


/** Lo que ve la clienta en su link de pago. */
export const PAY_SELECT =
  "id, number, pay_token, payment_status, amount_paid, for_stock, customers(name, phone, email), order_items(qty, unit_price, size, design, products(name, image_url))";

export type PayOrder = {
  id: string; number: number; pay_token: string; payment_status: string; amount_paid: number; for_stock: boolean;
  customers: { name: string; phone: string | null; email: string | null } | null;
  order_items: { qty: number; unit_price: number; size: string | null; design: string | null; products: { name: string; image_url: string | null } | null }[];
};

export type PaymentRow = {
  id: string; order_id: string | null; payment_intent_token: string | null; checkout_url: string | null;
  amount: number; status: "pendiente" | "pagado" | "rechazado"; created_at: string;
  /** Compras de la tienda: carrito y datos de la clienta (el pedido se crea al pagar). */
  checkout?: CheckoutData | null;
};

const cents = (n: number) => Math.round(n * 100);
export const payTotal = (o: PayOrder) => o.order_items.reduce((s, i) => s + Number(i.unit_price) * i.qty, 0);
/** Lo que falta por pagar (si hubo abono, solo el resto). */
export function payBalance(o: PayOrder) {
  if (o.payment_status === "pagado" || o.payment_status === "cortesia") return 0;
  return Math.max(0, Math.round((payTotal(o) - Number(o.amount_paid)) * 100) / 100);
}
export const pieceName = (i: PayOrder["order_items"][number]) =>
  [i.products?.name, i.design, i.size].filter(Boolean).join(" · ") || "Pieza";

/** Crea el link de pago de un solo uso en Cubo y lo registra. Devuelve la URL de la página de pago de Cubo. */
export async function startCheckout(admin: SupabaseClient, o: PayOrder, origin: string): Promise<{ url: string } | { error: string }> {
  const balance = payBalance(o);
  if (balance <= 0) return { error: "Este pedido ya está pagado." };

  // Si tocó "Pagar" hace poco y no terminó, reusamos ese mismo link (evita cobrar dos veces con dos links abiertos).
  const since = new Date(Date.now() - 30 * 60 * 1000).toISOString();
  const { data: recent } = await admin
    .from("payments")
    .select("checkout_url, amount")
    .eq("order_id", o.id)
    .eq("status", "pendiente")
    .not("checkout_url", "is", null)
    .gte("created_at", since)
    .order("created_at", { ascending: false })
    .limit(1);
  if (recent?.[0] && cents(Number(recent[0].amount)) === cents(balance)) return { url: recent[0].checkout_url as string };

  const { data: pay, error } = await admin
    .from("payments")
    .insert({ order_id: o.id, amount: balance })
    .select("id")
    .single();
  if (error || !pay) return { error: "No pudimos iniciar el pago. Intenta de nuevo en un momento." };

  const total = payTotal(o);
  // Si es el total del pedido, Cubo muestra las piezas en su checkout; si es un saldo, solo el monto.
  const items = cents(balance) === cents(total)
    ? o.order_items.map((i) => ({
        name: pieceName(i).slice(0, 100),
        price: Number(i.unit_price).toFixed(2),
        quantity: i.qty,
        ...(i.products?.image_url ? { url: i.products.image_url } : {}),
      }))
    : undefined;

  try {
    const link = await createOneUseLink({
      description: `entrehilos · Pedido #${orderNo(o.number)}${items ? "" : " (saldo)"}`,
      amount: cents(balance),
      redirectUri: `${origin}/pagar/${o.pay_token}?volvio=${pay.id}`,
      metadata: { orderId: o.id, orderNumber: orderNo(o.number), paymentId: pay.id },
      clientName: o.customers?.name || undefined,
      clientEmail: o.customers?.email || undefined,
      clientPhone: cuboPhone(o.customers?.phone),
      items,
    });
    await admin
      .from("payments")
      .update({ payment_intent_token: link.paymentIntentToken, checkout_url: link.cuboRedirectUri })
      .eq("id", pay.id);
    return { url: link.cuboRedirectUri };
  } catch (e) {
    await admin.from("payments").update({ status: "rechazado", rejection_reason: "No se pudo crear el link" }).eq("id", pay.id);
    console.error("[cubo] crear link", e);
    return { error: "El sistema de pagos no respondió. Intenta de nuevo en un momento." };
  }
}

/**
 * Confirma un pago preguntándole directamente a Cubo (el aviso de Cubo no viene firmado,
 * así que nunca se confía en lo que dice el aviso). Si Cubo dice que se cobró el monto
 * correcto, marca el pedido como pagado: pasa a "En bordado" y se envía la factura.
 */
export async function settlePayment(admin: SupabaseClient, payment: PaymentRow): Promise<"pagado" | "rechazado" | "pendiente"> {
  if (payment.status !== "pendiente") return payment.status;
  if (!payment.payment_intent_token) return "pendiente";

  const tx = await getTransaction(payment.payment_intent_token);
  if (!tx) return "pendiente";
  const status = tx.status?.toUpperCase();
  const now = new Date().toISOString();

  if (status === "SUCCEEDED") {
    if (cents(Number(tx.amount)) !== cents(Number(payment.amount))) {
      console.error("[cubo] monto no coincide", payment.id, tx.amount, payment.amount);
      await admin.from("payments").update({ checked_at: now, rejection_reason: `Cubo cobró ${tx.amount}, se esperaba ${payment.amount}. Revisar a mano.` }).eq("id", payment.id);
      return "pendiente";
    }
    // Solo una de las confirmaciones (aviso o regreso de la clienta) aplica el pago.
    const { data: won } = await admin
      .from("payments")
      .update({
        status: "pagado", paid_at: tx.processedAt ?? now, checked_at: now,
        reference: tx.reference ?? null, authorization_code: tx.authorizationCode ?? null,
        card_brand: tx.cardBrand ?? null, masked_card: tx.maskedCardNumber ?? null,
      })
      .eq("id", payment.id)
      .eq("status", "pendiente")
      .select("id");
    if (won?.length) {
      if (payment.order_id) await applyToOrder(admin, payment.order_id, Number(payment.amount));
      else if (payment.checkout) await createOrderFromCheckout(admin, payment.id, payment.checkout, Number(payment.amount));
    }
    return "pagado";
  }

  if (["FAILED", "REJECTED", "CANCELED", "CANCELLED", "EXPIRED"].includes(status)) {
    const reason = tx.paymentAttempts?.find((a) => a.rejectionReason)?.rejectionReason ?? null;
    await admin.from("payments").update({ status: "rechazado", checked_at: now, rejection_reason: reason }).eq("id", payment.id).eq("status", "pendiente");
    return "rechazado";
  }

  await admin.from("payments").update({ checked_at: now }).eq("id", payment.id);
  return "pendiente";
}

async function applyToOrder(admin: SupabaseClient, orderId: string, amount: number) {
  const { data: o } = await admin.from("orders").select("amount_paid, payment_status, order_items(qty, unit_price)").eq("id", orderId).single();
  if (!o) return;
  const total = (o.order_items as { qty: number; unit_price: number }[]).reduce((s, i) => s + Number(i.unit_price) * i.qty, 0);
  const already = o.payment_status === "pagado" ? total : Number(o.amount_paid);
  const paid = Math.round((already + amount) * 100) / 100;
  const full = cents(paid) >= cents(total);
  await admin
    .from("orders")
    .update({ payment_status: full ? "pagado" : "abono", amount_paid: full ? total : paid, payment_method: CARD_METHOD })
    .eq("id", orderId);
  if (!full) return;
  // Pagado = "En bordado": las piezas nuevas pasan a producción y se descuentan sus insumos.
  const { data: fresh } = await admin
    .from("order_items")
    .update({ stage: "bordado" })
    .eq("order_id", orderId)
    .eq("stage", "nuevo")
    .select("product_id, qty");
  await consumeForItems(admin, fresh ?? []);
  await autoInvoice(admin, orderId);
}

/** Revisa con Cubo todos los pagos pendientes de un pedido. */
export async function settlePendingForOrder(admin: SupabaseClient, orderId: string) {
  const { data } = await admin.from("payments").select("*").eq("order_id", orderId).eq("status", "pendiente").not("payment_intent_token", "is", null);
  for (const p of (data ?? []) as PaymentRow[]) {
    try { await settlePayment(admin, p); } catch (e) { console.error("[cubo] confirmar", p.id, e); }
  }
}
