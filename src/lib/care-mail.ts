import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import nodemailer from "nodemailer";
import type { SupabaseClient } from "@supabase/supabase-js";

type Supa = SupabaseClient;

const FU = "#EC1763";
const LA = "#5865B5";
const CR = "#FFF8F4";
const IG = process.env.NEXT_PUBLIC_INSTAGRAM ?? "entrehilos.pa";

const TIPS: { icon: string; title: string; body: string }[] = [
  { icon: "hand", title: "lavado", body: "a mano, siempre al revés y con agua fría." },
  { icon: "30", title: "en lavadora", body: "solo en ciclo delicado, agua fría (máx. 30 °c) y al revés." },
  { icon: "nobleach", title: "detergente", body: "jabón suave, sin cloro ni blanqueadores." },
  { icon: "shade", title: "secado", body: "al aire libre y a la sombra." },
  { icon: "tumble", title: "en secadora", body: "ciclo delicado a baja temperatura, al revés." },
  { icon: "iron", title: "planchado", body: "al revés y a baja temperatura. nunca directamente sobre el bordado." },
];

/** care_sent_at de un pedido que no recibió el correo (ya entregado antes, o ya le llegó otro hace poco). */
const SKIPPED = "2000-01-01T00:00:00Z";

const ICONS = ["logo", "heart", ...TIPS.map((t) => t.icon)];

/** Archivos del correo (logo, íconos y el care tag en PDF), leídos una sola vez. */
let files: Promise<{ pdf: Buffer; images: Record<string, Buffer> } | null> | null = null;
function assets() {
  const dir = path.join(process.cwd(), "src/assets");
  files ??= Promise.all([
    readFile(path.join(dir, "care-tag.pdf")),
    ...ICONS.map((i) => readFile(path.join(dir, "email", `${i}.png`))),
  ])
    .then(([pdf, ...imgs]) => ({ pdf, images: Object.fromEntries(ICONS.map((i, n) => [i, imgs[n]])) }))
    .catch(() => null);
  return files;
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

/** HTML del correo. `src` dice de dónde sale cada imagen (cid: en el correo, ruta local en la vista previa). */
export function careEmailHtml(first: string, src: (icon: string) => string) {
  const name = first ? ` ${esc(first.toLowerCase())}` : "";
  const serif = "'Playfair Display', Georgia, 'Times New Roman', serif";
  const sans = "'Helvetica Neue', Helvetica, Arial, sans-serif";
  const rows: string[] = [];
  for (let i = 0; i < TIPS.length; i += 2) {
    rows.push(
      `<tr>${TIPS.slice(i, i + 2)
        .map(
          (t) => `<td width="50%" valign="top" style="padding:0 10px 22px 0;">
            <table role="presentation" cellpadding="0" cellspacing="0"><tr>
              <td valign="middle" style="padding-right:10px;"><img src="${src(t.icon)}" width="40" height="40" alt="" style="display:block;"></td>
              <td valign="middle" style="font-family:${sans};font-size:16px;font-weight:700;color:${FU};">${t.title}</td>
            </tr></table>
            <div style="font-family:${sans};font-size:14px;line-height:20px;font-weight:500;color:${LA};padding-top:6px;">${t.body}</div>
          </td>`,
        )
        .join("")}</tr>`,
    );
  }
  return `<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light only"><meta name="supported-color-schemes" content="light only">
<style>:root{color-scheme:light only;supported-color-schemes:light only;}</style>
<link href="https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@1,800&display=swap" rel="stylesheet">
<title>ya tienes tu pieza entrehilos</title></head>
<body style="margin:0;padding:0;background:${CR};">
<div style="display:none;max-height:0;overflow:hidden;">unos tips para que tu pieza te dure muchísimo 💗</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${CR};"><tr><td align="center" style="padding:28px 14px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border:1.5px solid ${FU};border-radius:18px;">
  <tr><td align="center" style="padding:30px 28px 6px;"><img src="${src("logo")}" width="170" alt="entrehilos" style="display:block;width:170px;height:auto;"></td></tr>
  <tr><td style="padding:22px 30px 0;">
    <div style="font-family:${serif};font-style:italic;font-weight:800;font-size:40px;line-height:40px;color:${FU};letter-spacing:-0.5px;">a little extra love goes a long way</div>
    <div style="font-family:${sans};font-size:16px;color:${LA};padding-top:14px;">made with <b><i>love</i></b>, meant to be <b><i>loved</i></b></div>
  </td></tr>
  <tr><td style="padding:24px 30px 4px;font-family:${sans};font-size:15px;line-height:23px;color:${LA};">
    <p style="margin:0 0 14px;">hola${name}!</p>
    <p style="margin:0 0 14px;">ya tienes tu pieza contigo y no podríamos estar más felices. cada puntada la bordamos a mano, pensando en quien la iba a usar… o sea, en ti.</p>
    <p style="margin:0;">para que te acompañe por mucho, mucho tiempo, te dejamos unos tips para cuidarla. también va el care tag en pdf, por si lo quieres guardar.</p>
  </td></tr>
  <tr><td style="padding:26px 30px 2px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">${rows.join("")}</table></td></tr>
  <tr><td style="padding:0 30px;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1.5px solid ${FU};border-radius:12px;"><tr>
      <td width="40" valign="middle" style="padding:14px 0 14px 16px;"><img src="${src("heart")}" width="40" height="40" alt="" style="display:block;"></td>
      <td valign="middle" style="padding:14px 18px 14px 12px;font-family:${sans};">
        <div style="font-size:16px;font-weight:700;color:${FU};">extra tip!</div>
        <div style="font-size:14px;line-height:20px;font-weight:500;color:${LA};">evita estirar, retorcer o frotar el bordado, y el contacto con cosas que puedan engancharse en él.</div>
      </td></tr></table>
  </td></tr>
  <tr><td style="padding:26px 30px 8px;font-family:${sans};font-size:15px;line-height:23px;color:${LA};">
    <p style="margin:0 0 14px;">nos encantaría verte con ella: etiquétanos en instagram <a href="https://instagram.com/${IG}" style="color:${FU};font-weight:700;text-decoration:none;">@${IG}</a> y te sumamos a <i>seen on u</i>.</p>
    <p style="margin:0;">con mucho cariño,<br><span style="font-family:${serif};font-style:italic;font-weight:800;font-size:20px;color:${FU};">entrehilos</span></p>
  </td></tr>
  <tr><td style="padding:18px 30px 26px;font-family:${sans};font-size:12px;color:#9aa0c8;">bordado a mano en panamá</td></tr>
</table>
</td></tr></table>
</body></html>`;
}

export function careEmailText(first: string) {
  return [
    `hola${first ? ` ${first.toLowerCase()}` : ""}!`,
    "",
    "ya tienes tu pieza contigo y no podríamos estar más felices. cada puntada la bordamos a mano, pensando en quien la iba a usar… o sea, en ti.",
    "",
    "para que te acompañe por mucho tiempo, te dejamos unos tips para cuidarla (y el care tag en pdf adjunto):",
    "",
    ...TIPS.map((t) => `· ${t.title}: ${t.body}`),
    "· extra tip: evita estirar, retorcer o frotar el bordado, y el contacto con cosas que puedan engancharse en él.",
    "",
    `nos encantaría verte con ella: etiquétanos en instagram @${IG}.`,
    "",
    "con mucho cariño,",
    "entrehilos",
  ].join("\n");
}

/**
 * Correo de cuidado: se manda una sola vez, cuando todo el pedido de una clienta queda "entregado".
 * Nunca hace fallar el cambio de etapa: si algo falla, solo devuelve un aviso.
 */
export async function autoCareEmail(supabase: Supa, orderId: string): Promise<{ notice?: string; warn?: string }> {
  const { data } = await supabase
    .from("orders")
    .select("customer_id, for_stock, care_sent_at, customers(name, email), order_items(stage)")
    .eq("id", orderId)
    .maybeSingle();
  const o = data as unknown as {
    customer_id: string | null;
    for_stock: boolean;
    care_sent_at: string | null;
    customers: { name: string; email: string | null } | null;
    order_items: { stage: string }[];
  } | null;
  if (!o || o.for_stock || o.care_sent_at) return {};
  if (!o.order_items.length || o.order_items.some((i) => i.stage !== "entregado")) return {};
  const to = o.customers?.email;
  if (!to) return {};
  const user = process.env.GMAIL_USER;
  const pass = process.env.GMAIL_APP_PASSWORD;
  if (!user || !pass) return { warn: "Guardado, pero el correo de cuidado no se envió: falta configurar el correo (Gmail)." };
  const a = await assets();
  if (!a) return { warn: "Guardado, pero el correo de cuidado no se envió: faltan los archivos del care tag." };

  // Si la clienta ya recibió este correo en los últimos 7 días (otro pedido), no se repite.
  // Ese pedido queda marcado con SKIPPED, que no cuenta como envío para la regla de 7 días.
  if (o.customer_id) {
    const since = new Date(Date.now() - 7 * 86400_000).toISOString();
    const { data: recent } = await supabase
      .from("orders")
      .select("id")
      .eq("customer_id", o.customer_id)
      .neq("id", orderId)
      .gt("care_sent_at", since)
      .limit(1);
    if (recent?.length) {
      await supabase.from("orders").update({ care_sent_at: SKIPPED }).eq("id", orderId).is("care_sent_at", null);
      return {};
    }
  }

  // Se marca antes de enviar para que dos cambios seguidos no lo manden dos veces.
  const { data: claimed } = await supabase
    .from("orders")
    .update({ care_sent_at: new Date().toISOString() })
    .eq("id", orderId)
    .is("care_sent_at", null)
    .select("id");
  if (!claimed?.length) return {};

  const first = o.customers?.name.split(" ")[0] ?? "";
  try {
    const transport = nodemailer.createTransport({ service: "gmail", auth: { user, pass } });
    await transport.sendMail({
      from: `entrehilos <${user}>`,
      to,
      subject: "ya tienes tu pieza entrehilos 💗",
      text: careEmailText(first),
      html: careEmailHtml(first, (i) => `cid:${i}@entrehilos`),
      attachments: [
        { filename: "entrehilos-care-tag.pdf", content: a.pdf, contentType: "application/pdf" },
        ...ICONS.map((i) => ({ filename: `${i}.png`, content: a.images[i], cid: `${i}@entrehilos`, contentDisposition: "inline" as const })),
      ],
    });
  } catch (e) {
    await supabase.from("orders").update({ care_sent_at: null }).eq("id", orderId);
    return { warn: `Guardado, pero el correo de cuidado no se envió: ${e instanceof Error ? e.message : "error desconocido"}` };
  }
  return { notice: `Correo de cuidado enviado a ${to}` };
}
