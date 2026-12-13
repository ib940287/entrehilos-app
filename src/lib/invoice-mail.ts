import "server-only";
import nodemailer from "nodemailer";
import type { SupabaseClient } from "@supabase/supabase-js";
import { INVOICE_SELECT, buildInvoicePdf, type InvoiceOrder } from "@/lib/invoice";
import { orderNo } from "@/lib/format";
import { SITE_URL } from "@/lib/seo";

type Supa = SupabaseClient;

/** Arma el PDF y lo envía por Gmail. Devuelve un mensaje de error, o null si se envió. */
export async function deliverInvoice(supabase: Supa, orderId: string, onlyIfUnsent = false): Promise<{ error: string } | { to: string } | null> {
  const user = process.env.GMAIL_USER;
  const pass = process.env.GMAIL_APP_PASSWORD;
  const { data } = await supabase.from("orders").select(`${INVOICE_SELECT}, pay_token`).eq("id", orderId).maybeSingle();
  if (!data) return { error: "No se encontró el pedido." };
  const o = data as unknown as InvoiceOrder & { invoice_sent_at?: string | null; pay_token?: string | null };
  if (onlyIfUnsent && o.invoice_sent_at) return null;
  const to = o.customers?.email;
  if (!to) return { error: "La clienta no tiene email. Agrégalo en su ficha." };
  if (!user || !pass) return { error: "Falta configurar el correo de envío (GMAIL_USER y GMAIL_APP_PASSWORD en Vercel)." };

  const pdf = await buildInvoicePdf(o);
  const first = o.customers?.name.split(" ")[0] ?? "";
  try {
    const transport = nodemailer.createTransport({ service: "gmail", auth: { user, pass } });
    await transport.sendMail({
      from: `entrehilos <${user}>`,
      to,
      subject: `Pedido #${orderNo(o.number)}`,
      text: `Hola ${first}!\n\nGracias por tu compra en entrehilos. Te adjuntamos la factura de tu pedido #${orderNo(o.number)}.\n\n${o.pay_token ? `Sigue tu pedido aquí, paso a paso:\n${SITE_URL}/pedido/${o.pay_token}\n\n` : ""}Cualquier cosa nos escribes por Instagram @${process.env.NEXT_PUBLIC_INSTAGRAM ?? "entrehilos.pa"}.\n\nCon cariño,\nentrehilos · bordado a mano en Panamá`,
      attachments: [{ filename: `entrehilos-Pedido-${orderNo(o.number)}.pdf`, content: Buffer.from(pdf), contentType: "application/pdf" }],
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

