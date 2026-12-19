/**
 * Aviso interno de "nuevo pedido en la web" para los socios.
 * Solo arma el HTML y el texto (sin enviar nada), así se puede previsualizar fuera del app.
 * Igual que los correos a clientas: se lee en modo oscuro de Gmail (nada de fondo de color con texto blanco).
 */

const FU = "#EC1763";
const LA = "#5865B5";
const CR = "#FFF8F4";
const SOFT = "#9aa0c8";
const LINE = "#F3E3EA";
const SERIF = "'Playfair Display', Georgia, 'Times New Roman', serif";
const SANS = "'Helvetica Neue', Helvetica, Arial, sans-serif";

export type NewOrderItem = {
  name: string;
  size: string | null;
  qty: number;
  price: number;
  image: string | null;
  /** "custom", "pre-order" o null (pieza de la colección) */
  kind: "custom" | "preorder" | null;
  /** Texto del bordado custom o fecha del pre-order */
  note: string | null;
  photo: string | null;
};

export type NewOrderData = {
  number: string;
  when: string;
  customer: { name: string; phone: string | null; email: string | null };
  delivery: "pickup" | "delivery";
  pickup_point: string | null;
  address: string | null;
  items: NewOrderItem[];
  fee: number;
  /** Solo delivery: "ciudad de panamá" o "interior". */
  zone?: string | null;
  total: number;
  method: string | null;
  notes: string | null;
  adminUrl: string;
  /** Yappy o ACH sin confirmar: hay que revisar que llegó y confirmarlo en el app. */
  pendingPayment?: string | null;
};

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const usd = (n: number) => `$${n.toFixed(2)}`;
const pieces = (d: NewOrderData) => d.items.reduce((s, i) => s + i.qty, 0);
const digits = (p: string) => {
  const d = p.replace(/\D/g, "");
  return d.length === 8 ? `507${d}` : d;
};

export function newOrderSubject(d: NewOrderData) {
  return `🛍️ NUEVO PEDIDO #${d.number} · ${usd(d.total)} · ${d.customer.name}${d.pendingPayment ? ` · ⏳ confirmar ${d.pendingPayment}` : ""}`;
}

export function newOrderHtml(d: NewOrderData, logo: string) {
  const c = d.customer;
  const n = pieces(d);
  const label = (t: string) =>
    `<div style="font-family:${SANS};font-size:11px;letter-spacing:1.5px;font-weight:700;color:${SOFT};text-transform:uppercase;padding-bottom:6px;">${t}</div>`;
  const tag = (t: string) =>
    `<span style="display:inline-block;border:1.5px solid ${FU};border-radius:999px;padding:1px 8px;font-size:11px;font-weight:700;color:${FU};margin-left:6px;vertical-align:1px;">${t}</span>`;

  const items = d.items
    .map((i) => {
      const thumb = i.image
        ? `<img src="${esc(i.image)}" width="64" height="78" alt="" style="display:block;width:64px;height:78px;object-fit:cover;border-radius:10px;">`
        : `<div style="width:62px;height:76px;border:1.5px solid ${FU};border-radius:10px;text-align:center;line-height:76px;font-size:22px;color:${FU};">✿</div>`;
      const meta = [i.size && !["única", "propio"].includes(i.size) ? `talla ${esc(i.size)}` : null, `${i.qty} × ${usd(i.price)}`].filter(Boolean).join(" · ");
      return `<tr>
        <td width="64" valign="top" style="padding:14px 14px 14px 0;border-bottom:1px solid ${LINE};">${thumb}</td>
        <td valign="top" style="padding:14px 0;border-bottom:1px solid ${LINE};font-family:${SANS};">
          <div style="font-size:16px;line-height:21px;font-weight:700;color:${LA};">${esc(i.name)}${i.kind === "custom" ? tag("custom") : i.kind === "preorder" ? tag("pre-order") : ""}</div>
          <div style="font-size:14px;line-height:20px;color:${SOFT};padding-top:2px;">${meta}</div>
          ${i.note ? `<div style="font-size:14px;line-height:20px;color:${LA};padding-top:6px;">${esc(i.note)}</div>` : ""}
          ${i.photo ? `<div style="padding-top:6px;"><a href="${esc(i.photo)}" style="font-size:14px;font-weight:700;color:${FU};text-decoration:none;">ver foto de referencia&nbsp;→</a></div>` : ""}
        </td>
        <td valign="top" align="right" style="padding:14px 0 14px 10px;border-bottom:1px solid ${LINE};font-family:${SANS};font-size:16px;font-weight:700;color:${LA};white-space:nowrap;">${usd(i.price * i.qty)}</td>
      </tr>`;
    })
    .join("");

  const phone = c.phone
    ? `<a href="https://wa.me/${digits(c.phone)}" style="color:${FU};font-weight:700;text-decoration:none;">${esc(c.phone)}</a> <span style="color:${SOFT};">· whatsapp</span>`
    : "";
  const email = c.email ? `<a href="mailto:${esc(c.email)}" style="color:${LA};text-decoration:none;">${esc(c.email)}</a>` : "";
  const entrega =
    d.delivery === "delivery"
      ? `<b>delivery${d.zone ? ` · ${esc(d.zone)}` : ""}</b>${d.address ? `<br>${esc(d.address)}` : ""}${d.fee ? "" : `<br><span style="color:${FU};font-weight:700;">coordinar costo del delivery</span>`}`
      : `<b>retiro</b>${d.pickup_point ? ` en ${esc(d.pickup_point)}` : ""}`;

  return `<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light only"><meta name="supported-color-schemes" content="light only">
<style>:root{color-scheme:light only;supported-color-schemes:light only;}</style>
<link href="https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@1,800&display=swap" rel="stylesheet">
<title>${esc(newOrderSubject(d))}</title></head>
<body style="margin:0;padding:0;background:${CR};">
<div style="display:none;max-height:0;overflow:hidden;">${esc(c.name)} compró ${n} ${n === 1 ? "pieza" : "piezas"} en la web · ${usd(d.total)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${CR};"><tr><td align="center" style="padding:28px 14px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border:2px solid ${FU};border-radius:18px;">
  <tr><td style="padding:22px 28px 0;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
      <td valign="middle"><img src="${logo}" width="120" alt="entrehilos" style="display:block;width:120px;height:auto;"></td>
      <td valign="middle" align="right"><span style="display:inline-block;border:2px solid ${FU};border-radius:999px;padding:5px 12px;font-family:${SANS};font-size:12px;letter-spacing:1.5px;font-weight:800;color:${FU};">● NUEVO PEDIDO</span></td>
    </tr></table>
  </td></tr>
  <tr><td style="padding:26px 28px 0;">
    <div style="font-family:${SANS};font-size:12px;letter-spacing:2px;font-weight:700;color:${SOFT};text-transform:uppercase;">tienda web · ${esc(d.when)}</div>
    <div style="font-family:${SERIF};font-style:italic;font-weight:800;font-size:40px;line-height:44px;color:${FU};letter-spacing:-0.5px;padding-top:8px;">pedido #${esc(d.number)}</div>
    <div style="font-family:${SANS};font-size:17px;line-height:24px;color:${LA};padding-top:10px;"><b>${esc(c.name)}</b> compró ${n} ${n === 1 ? "pieza" : "piezas"} por <b style="color:${FU};">${usd(d.total)}</b>${d.method ? ` · ${esc(d.method.toLowerCase())}` : ""}${d.pendingPayment ? "" : " ✓"}</div>
    ${d.pendingPayment ? `<div style="margin-top:14px;border:2px dashed ${FU};border-radius:12px;padding:12px 14px;font-family:${SANS};font-size:14px;line-height:20px;color:${LA};"><b style="color:${FU};">⏳ pago por confirmar (${esc(d.pendingPayment)})</b><br>revisa que llegó ${usd(d.total)} con el concepto “pedido #${esc(d.number)}” y toca <b>confirmar pago</b> en el pedido. hasta entonces no entra al taller ni se descuenta del inventario.</div>` : ""}
  </td></tr>
  <tr><td style="padding:24px 28px 0;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1.5px solid ${FU};border-radius:14px;"><tr>
      <td width="50%" valign="top" style="padding:16px 12px 16px 18px;font-family:${SANS};font-size:14px;line-height:21px;color:${LA};">
        ${label("clienta")}<b style="font-size:15px;">${esc(c.name)}</b>${phone ? `<br>${phone}` : ""}${email ? `<br>${email}` : ""}
      </td>
      <td width="50%" valign="top" style="padding:16px 18px 16px 12px;font-family:${SANS};font-size:14px;line-height:21px;color:${LA};border-left:1px dashed ${LINE};">
        ${label("entrega")}${entrega}
      </td>
    </tr></table>
  </td></tr>
  <tr><td style="padding:22px 28px 0;">
    <div style="font-family:${SERIF};font-style:italic;font-weight:800;font-size:22px;color:${FU};">las piezas</div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:2px;">${items}</table>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:8px;">
      ${d.fee > 0 ? `<tr><td style="padding:4px 0;font-family:${SANS};font-size:14px;color:${SOFT};">delivery${d.zone ? ` · ${esc(d.zone)}` : ""}</td><td align="right" style="padding:4px 0;font-family:${SANS};font-size:14px;color:${SOFT};">${usd(d.fee)}</td></tr>` : ""}
      <tr><td style="padding:6px 0;font-family:${SANS};font-size:15px;font-weight:700;color:${LA};">${d.pendingPayment ? "total por cobrar" : "total pagado"}</td>
        <td align="right" style="padding:6px 0;font-family:${SERIF};font-style:italic;font-weight:800;font-size:28px;color:${FU};white-space:nowrap;">${usd(d.total)}</td></tr>
    </table>
  </td></tr>
  ${
    d.notes
      ? `<tr><td style="padding:14px 28px 0;"><div style="border-left:3px solid ${FU};padding:4px 0 4px 12px;font-family:${SANS};font-size:14px;line-height:20px;color:${LA};"><b style="color:${FU};">notas</b><br>${esc(d.notes)}</div></td></tr>`
      : ""
  }
  <tr><td align="center" style="padding:28px 28px 30px;">
    <a href="${esc(d.adminUrl)}" style="display:inline-block;border:2px solid ${FU};border-radius:999px;padding:13px 30px;font-family:${SANS};font-size:15px;font-weight:800;color:${FU};text-decoration:none;">abrir el pedido en el app →</a>
    <div style="font-family:${SANS};font-size:12px;color:${SOFT};padding-top:14px;">${d.pendingPayment ? "a la clienta le llegaron los datos para pagar · la factura sale al confirmar" : "a la clienta ya le llegó su factura"} · bead by bead ✿</div>
  </td></tr>
</table>
</td></tr></table>
</body></html>`;
}

export function newOrderText(d: NewOrderData) {
  const c = d.customer;
  return [
    `NUEVO PEDIDO #${d.number} · tienda web · ${d.when}`,
    "",
    `${c.name} · ${usd(d.total)}${d.method ? ` (${d.method})` : ""}`,
    c.phone ? `celular: ${c.phone}` : null,
    c.email ? `correo: ${c.email}` : null,
    d.delivery === "delivery" ? `delivery${d.zone ? ` (${d.zone})` : ""}: ${d.address ?? ""}${d.fee ? "" : " (coordinar costo)"}` : `retiro${d.pickup_point ? ` en ${d.pickup_point}` : ""}`,
    "",
    ...d.items.map(
      (i) =>
        `· ${i.name}${i.size ? ` · ${i.size}` : ""} × ${i.qty}: ${usd(i.price * i.qty)}${i.kind ? ` [${i.kind}]` : ""}${i.note ? `\n  ${i.note}` : ""}${i.photo ? `\n  foto: ${i.photo}` : ""}`,
    ),
    d.fee > 0 ? `· delivery: ${usd(d.fee)}` : null,
    d.pendingPayment ? `total por cobrar: ${usd(d.total)} · PAGO POR CONFIRMAR (${d.pendingPayment}): revisa que llegó y confírmalo en el app` : `total pagado: ${usd(d.total)}`,
    d.notes ? `\nnotas: ${d.notes}` : null,
    "",
    `abrir en el app: ${d.adminUrl}`,
  ]
    .filter((l) => l !== null)
    .join("\n");
}
