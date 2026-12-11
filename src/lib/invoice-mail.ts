import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import nodemailer from "nodemailer";
import type { SupabaseClient } from "@supabase/supabase-js";
import { INVOICE_SELECT, buildInvoicePdf, type InvoiceOrder } from "@/lib/invoice";

type Supa = SupabaseClient;

/** Guía de cuidado (care tag) que va como segundo PDF en el correo de la factura. Diseño en design/care-tag.html. */
let careTag: Promise<Buffer | null> | null = null;
function careTagPdf() {
  careTag ??= readFile(path.join(process.cwd(), "src/assets/care-tag.pdf")).catch(() => null);
  return careTag;
}

/** Arma el PDF y lo envía por Gmail. Devuelve un mensaje de error, o null si se envió. */
export async function deliverInvoice(supabase: Supa, orderId: string, onlyIfUnsent = false): Promise<{ error: string } | { to: string } | null> {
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
  const care = await careTagPdf();
  const first = o.customers?.name.split(" ")[0] ?? "";
  try {
    const transport = nodemailer.createTransport({ service: "gmail", auth: { user, pass } });
    await transport.sendMail({
      from: `EntreHilos <${user}>`,
      to,
      subject: `Pedido #${o.number}`,
      text: `Hola ${first}!\n\nGracias por tu compra en EntreHilos. Te adjuntamos la factura de tu pedido #${o.number}.${care ? " También te enviamos nuestro care tag con las instrucciones para el cuidado de tu t-shirt, para que tu bordado se mantenga lindo por mucho tiempo." : ""}\n\nCualquier cosa nos escribes por Instagram @${process.env.NEXT_PUBLIC_INSTAGRAM ?? "entrehilos.pa"}.\n\nCon cariño,\nEntreHilos · bordado a mano en Panamá`,
      attachments: [
        { filename: `EntreHilos-Pedido-${o.number}.pdf`, content: Buffer.from(pdf), contentType: "application/pdf" },
        ...(care ? [{ filename: "EntreHilos-Care-Tag.pdf", content: care, contentType: "application/pdf" }] : []),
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

