import "server-only";
import nodemailer from "nodemailer";
import type { SupabaseClient } from "@supabase/supabase-js";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { buildInvoicePdf, invoiceMethod, type InvoiceOrder } from "@/lib/invoice";
import { orderNo, shortDate } from "@/lib/format";
import { SITE_URL } from "@/lib/seo";
import { STAGES } from "@/lib/constants";
import { payInfo } from "@/lib/pay-info";
import { manualMethodOf, type ManualPayMethod } from "@/lib/pay-methods";
import { orderEmailHtml, orderEmailSubject, orderEmailText, type OrderEmailData } from "@/lib/order-email";

type Supa = SupabaseClient;

/** Lo de la factura, más lo que usa el correo (etapa de cada pieza, foto y link de seguimiento). */
const MAIL_SELECT =
  "number, order_date, invoice_sent_at, channel, delivery_method, pickup_point, address, payment_status, payment_method, amount_paid, pay_token, customers(name, phone, email), order_items(qty, unit_price, size, design, stage, product_id, products(name, image_url))";

type MailItem = Omit<InvoiceOrder["order_items"][number], "products"> & {
  stage: string;
  product_id: string | null;
  products: { name: string; image_url: string | null } | null;
};
type MailOrder = Omit<InvoiceOrder, "order_items"> & { invoice_sent_at?: string | null; pay_token?: string | null; channel?: string | null; order_items: MailItem[] };

let logo: Promise<Buffer | null> | null = null;
const logoPng = () => (logo ??= readFile(path.join(process.cwd(), "src/assets/email/logo.png")).catch(() => null));

const stageIdx = (s: string) => Math.max(0, STAGES.findIndex((x) => x.key === (s === "confirmado" ? "bordado" : s)));
const absolute = (u: string | null | undefined) => (!u ? null : u.startsWith("/") ? `${SITE_URL}${u}` : u);

/** Datos del correo a partir del pedido. */
export function orderEmailData(o: MailOrder, instagram: string): OrderEmailData {
  const isDelivery = (i: MailItem) => i.product_id === null && (i.design ?? "").toLowerCase() === "delivery";
  const pieces = o.order_items.filter((i) => !isDelivery(i));
  const delivery = o.order_items.filter(isDelivery).reduce((s, i) => s + Number(i.unit_price) * i.qty, 0);
  const total = o.order_items.reduce((s, i) => s + Number(i.unit_price) * i.qty, 0);
  const full = o.payment_status === "pagado" || o.payment_status === "cortesia";
  const balance = full ? 0 : Math.max(0, Math.round((total - Number(o.amount_paid)) * 100) / 100);
  const entrega =
    o.delivery_method === "delivery"
      ? `envío a domicilio${o.address ? ` · ${o.address}` : ""}`
      : `retiro${o.pickup_point ? ` en ${o.pickup_point}` : ""}`;
  return {
    first: o.customers?.name.split(" ")[0] ?? "",
    number: orderNo(o.number),
    date: shortDate(o.order_date),
    items: pieces.map((i) => ({
      name: i.products?.name ?? i.design ?? "pieza",
      detail: [i.size && `talla ${i.size}`, i.products?.name ? i.design : null].filter(Boolean).join(" · "),
      qty: i.qty,
      price: Number(i.unit_price),
      image: absolute(i.products?.image_url),
    })),
    delivery,
    total,
    paid: full || balance === 0 ? "pagado" : Number(o.amount_paid) > 0 ? "parcial" : "pendiente",
    balance,
    method: invoiceMethod(o.payment_method),
    entrega,
    stage: pieces.length ? Math.min(...pieces.map((i) => stageIdx(i.stage))) : 0,
    trackUrl: o.pay_token ? `${SITE_URL}/pedido/${o.pay_token}` : null,
    instagram,
    // Yappy/ACH de la tienda: la factura sale cuando una socia confirma el pago.
    confirmed: full && !!manualMethodOf(o),
  };
}

/** Arma el PDF y lo envía por Gmail. Devuelve un mensaje de error, o null si se envió. */
export async function deliverInvoice(supabase: Supa, orderId: string, onlyIfUnsent = false): Promise<{ error: string } | { to: string } | null> {
  const user = process.env.GMAIL_USER;
  const pass = process.env.GMAIL_APP_PASSWORD;
  const { data } = await supabase.from("orders").select(MAIL_SELECT).eq("id", orderId).maybeSingle();
  if (!data) return { error: "No se encontró el pedido." };
  const o = data as unknown as MailOrder;
  if (onlyIfUnsent && o.invoice_sent_at) return null;
  const to = o.customers?.email;
  if (!to) return { error: "La clienta no tiene email. Agrégalo en su ficha." };
  if (!user || !pass) return { error: "Falta configurar el correo de envío (GMAIL_USER y GMAIL_APP_PASSWORD en Vercel)." };

  const pdf = await buildInvoicePdf(o);
  const mail = orderEmailData(o, process.env.NEXT_PUBLIC_INSTAGRAM ?? "entrehilos.pa");
  const png = await logoPng();
  try {
    const transport = nodemailer.createTransport({ service: "gmail", auth: { user, pass } });
    await transport.sendMail({
      from: `entrehilos <${user}>`,
      to,
      subject: orderEmailSubject(mail),
      text: orderEmailText(mail),
      // Sin el logo (no debería pasar) el correo va igual, solo con texto.
      ...(png ? { html: orderEmailHtml(mail, "cid:logo@entrehilos") } : {}),
      attachments: [
        { filename: `entrehilos-Pedido-${orderNo(o.number)}.pdf`, content: Buffer.from(pdf), contentType: "application/pdf" },
        ...(png ? [{ filename: "logo.png", content: png, cid: "logo@entrehilos", contentDisposition: "inline" as const }] : []),
      ],
    });
  } catch (e) {
    return { error: `No se pudo enviar el correo: ${e instanceof Error ? e.message : "error desconocido"}` };
  }
  await supabase.from("orders").update({ invoice_sent_at: new Date().toISOString() }).eq("id", orderId);
  return { to };
}

/** Envío automático al quedar pagado: nunca hace fallar la venta, solo avisa. */
export async function autoInvoice(supabase: Supa, orderId: string): Promise<{ notice?: string; warn?: string }> {
  const r = await deliverInvoice(supabase, orderId, true);
  if (!r) return {};
  if ("error" in r) return { warn: `Guardado, pero la factura no se envió: ${r.error}` };
  return { notice: `Factura enviada a ${r.to}` };
}


/**
 * Yappy/ACH: primer correo a la clienta, apenas hace el pedido. Es el resumen con los datos para pagar,
 * SIN factura (la factura llega cuando se confirma el pago). Nunca hace fallar el pedido.
 */
export async function sendPendingPaymentEmail(supabase: Supa, orderId: string, method: ManualPayMethod) {
  const user = process.env.GMAIL_USER;
  const pass = process.env.GMAIL_APP_PASSWORD;
  if (!user || !pass) return;
  try {
    const { data } = await supabase.from("orders").select(MAIL_SELECT).eq("id", orderId).maybeSingle();
    if (!data) return;
    const o = data as unknown as MailOrder;
    const to = o.customers?.email;
    if (!to) return;
    const info = payInfo(method);
    const mail = { ...orderEmailData(o, process.env.NEXT_PUBLIC_INSTAGRAM ?? "entrehilos.pa"), pending: { title: info.title, rows: info.rows }, confirmed: false };
    const png = await logoPng();
    const transport = nodemailer.createTransport({ service: "gmail", auth: { user, pass } });
    await transport.sendMail({
      from: `entrehilos <${user}>`,
      to,
      subject: orderEmailSubject(mail),
      text: orderEmailText(mail),
      ...(png ? { html: orderEmailHtml(mail, "cid:logo@entrehilos") } : {}),
      attachments: png ? [{ filename: "logo.png", content: png, cid: "logo@entrehilos", contentDisposition: "inline" as const }] : [],
    });
  } catch (e) {
    console.error("[tienda] correo de pago por confirmar", orderId, e);
  }
}
