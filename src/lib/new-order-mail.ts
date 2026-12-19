import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import nodemailer from "nodemailer";
import type { SupabaseClient } from "@supabase/supabase-js";
import { orderNo, shortDate, todayISO } from "@/lib/format";
import { SITE_URL } from "@/lib/seo";
import { preorderLabel } from "@/lib/preorder";
import { newOrderHtml, newOrderSubject, newOrderText, type NewOrderData } from "@/lib/new-order-email";
import type { CheckoutData } from "@/lib/shop";
import type { ManualPayMethod } from "@/lib/pay-methods";
import { zoneLabel } from "@/lib/shipping";

let logo: Promise<Buffer | null> | null = null;
const logoPng = () => (logo ??= readFile(path.join(process.cwd(), "src/assets/email/logo.png")).catch(() => null));
const absolute = (u: string | null | undefined) => (!u ? null : u.startsWith("/") ? `${SITE_URL}${u}` : u);

/**
 * Aviso a los socios de un pedido nuevo de la tienda web (ya pagado).
 * Va a ORDERS_NOTIFY_TO (uno o varios correos separados por coma), o si no al correo de la tienda.
 * Nunca hace fallar el pedido: si algo falla, solo queda en el log.
 */
export async function notifyNewWebOrder(admin: SupabaseClient, orderId: string, data: CheckoutData, amount: number, manual?: ManualPayMethod) {
  const user = process.env.GMAIL_USER;
  const pass = process.env.GMAIL_APP_PASSWORD;
  if (!user || !pass) return;
  try {
    const { data: o } = await admin.from("orders").select("number, notes, payment_method").eq("id", orderId).maybeSingle();
    if (!o) return;
    const d: NewOrderData = {
      number: orderNo(o.number),
      when: `${shortDate(todayISO())} · ${new Date().toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: "America/Panama" }).toLowerCase()}`,
      customer: { name: data.customer.name, phone: data.customer.phone, email: data.customer.email },
      delivery: data.delivery,
      pickup_point: data.pickup_point,
      address: data.address,
      items: data.lines.map((l) => ({
        name: l.name,
        size: l.size,
        qty: l.qty,
        price: l.price,
        image: absolute(l.image_url),
        kind: l.custom ? "custom" : l.preorder ? "preorder" : null,
        note: l.custom ? `bordado ${l.custom.label.toLowerCase()}${l.custom.idea ? `: ${l.custom.idea}` : ""}` : l.preorder ? `entrega ${preorderLabel(l.preorder.date)}` : null,
        photo: l.custom?.photo ?? null,
      })),
      fee: data.fee,
      zone: data.delivery === "delivery" ? zoneLabel(data.zone) : null,
      total: amount,
      method: o.payment_method ?? null,
      notes: o.notes ?? null,
      adminUrl: `${SITE_URL}/pedidos/${orderId}`,
      pendingPayment: manual ? (manual === "yappy" ? "Yappy" : "transferencia ACH") : null,
    };
    const png = await logoPng();
    const transport = nodemailer.createTransport({ service: "gmail", auth: { user, pass } });
    await transport.sendMail({
      from: `entrehilos pedidos <${user}>`,
      to: process.env.ORDERS_NOTIFY_TO || user,
      replyTo: data.customer.email,
      subject: newOrderSubject(d),
      text: newOrderText(d),
      ...(png ? { html: newOrderHtml(d, "cid:logo@entrehilos") } : {}),
      attachments: png ? [{ filename: "logo.png", content: png, cid: "logo@entrehilos", contentDisposition: "inline" as const }] : [],
    });
  } catch (e) {
    console.error("[tienda] aviso de pedido nuevo", orderId, e);
  }
}
