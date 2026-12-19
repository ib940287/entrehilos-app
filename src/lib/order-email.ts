/**
 * Correo de "gracias por tu pedido" que acompaña la factura.
 * Solo arma el HTML y el texto (sin enviar nada), así se puede previsualizar fuera del app.
 * Mismas reglas que el correo de cuidado: se lee en modo oscuro de Gmail iPhone,
 * así que nada de cajas con fondo de color y texto blanco.
 */

const FU = "#EC1763";
const LA = "#5865B5";
const CR = "#FFF8F4";
const SOFT = "#C9CDE6";
const SERIF = "'Playfair Display', Georgia, 'Times New Roman', serif";
const SANS = "'Helvetica Neue', Helvetica, Arial, sans-serif";

export type OrderEmailItem = { name: string; detail: string; qty: number; price: number; image: string | null };

export type OrderEmailData = {
  first: string;
  number: string;
  date: string;
  items: OrderEmailItem[];
  delivery: number;
  total: number;
  /** "pagado", "parcial" (con abono) o "pendiente" */
  paid: "pagado" | "parcial" | "pendiente";
  balance: number;
  method: string | null;
  entrega: string;
  /** 0 recibido · 1 en bordado · 2 listo para empacar · 3 empacado · 4 entregado */
  stage: number;
  trackUrl: string | null;
  instagram: string;
  /** Yappy/ACH sin confirmar: el correo es solo el resumen (sin factura) con los datos para pagar. */
  pending?: { title: string; rows: { label: string; value: string }[] } | null;
  /** Yappy/ACH recién confirmado por una socia: el correo dice "pago confirmado". */
  confirmed?: boolean;
};

const STEPS = ["recibido", "en bordado", "listo para empacar", "empacado", "entregado"];

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const usd = (n: number) => `$${n.toFixed(2)}`;

export function orderEmailSubject(d: OrderEmailData) {
  if (d.pending) return `recibimos tu pedido 💗 #${d.number} · pago por confirmar`;
  if (d.confirmed) return `pago confirmado ✓ tu pedido #${d.number} ya es oficial 💗`;
  return `gracias por tu pedido 💗 #${d.number}`;
}

function intro(d: OrderEmailData) {
  if (d.pending)
    return `recibimos tu pedido 💗 para apartarlo solo falta tu pago por ${d.pending.title}. aquí abajo van los datos. apenas lo confirmemos, te llega otro correo con tu factura y tu pieza entra a nuestro taller.`;
  if (d.confirmed)
    return "¡ya confirmamos tu pago! 💗 tu pedido es oficialmente tuyo y desde hoy está en nuestras manos: lo preparamos con calma, bead by bead. adjunta va tu factura.";
  if (d.stage === 4)
    return "gracias por llevarte una pieza entrehilos 💗 la hicimos a mano, bead by bead, y nos hace muy felices saber que ahora es tuya.";
  if (d.paid === "pagado")
    return "recibimos tu pago y tu pedido ya está confirmado 💗 desde hoy tu pieza está en nuestras manos: la preparamos con calma, bead by bead, pensando en quien la va a usar… o sea, en ti.";
  return "recibimos tu pedido 💗 aquí tienes el resumen, y adjunta va tu factura. apenas esté listo el pago, tu pieza entra a nuestro taller.";
}

/** La línea del pedido: puntadas que unen cada paso, como en la página de seguimiento. */
function tracker(stage: number) {
  const cells = STEPS.map((label, i) => {
    const done = i <= stage;
    const left = i === 0 ? "transparent" : i <= stage ? FU : SOFT;
    const right = i === STEPS.length - 1 ? "transparent" : i < stage ? FU : SOFT;
    // Todos los puntos ocupan 18px, así la línea y los nombres quedan alineados.
    const dot =
      i === stage
        ? `<div style="width:12px;height:12px;border:3px solid ${FU};border-radius:50%;background:#ffffff;"><div style="width:6px;height:6px;margin:3px;border-radius:50%;background:${FU};font-size:0;line-height:0;">&nbsp;</div></div>`
        : `<div style="width:12px;height:12px;margin:3px;border-radius:50%;background:${done ? FU : SOFT};font-size:0;line-height:0;">&nbsp;</div>`;
    return `<td width="20%" valign="top" align="center" style="padding:0;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
        <td valign="middle" style="padding:0;"><div style="border-top:2px dashed ${left};font-size:0;line-height:0;">&nbsp;</div></td>
        <td width="18" height="18" valign="middle" style="padding:0;width:18px;">${dot}</td>
        <td valign="middle" style="padding:0;"><div style="border-top:2px dashed ${right};font-size:0;line-height:0;">&nbsp;</div></td>
      </tr></table>
      <div style="font-family:${SANS};font-size:11px;line-height:14px;padding:8px 2px 0;color:${i === stage ? FU : done ? LA : "#9aa0c8"};font-weight:${i === stage ? 700 : 500};">${label}</div>
    </td>`;
  }).join("");
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>${cells}</tr></table>`;
}

/** HTML del correo. `logo` es de dónde sale el logo (cid: en el correo, ruta local en la vista previa). */
export function orderEmailHtml(d: OrderEmailData, logo: string) {
  const name = d.first ? ` ${esc(d.first.toLowerCase())}` : "";
  const ig = esc(d.instagram);
  const showTrack = d.stage < 4 && !d.pending;
  const payBox = d.pending
    ? `<tr><td style="padding:26px 30px 0;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:2px dashed ${FU};border-radius:14px;"><tr><td style="padding:18px 18px 16px;">
      <div style="font-family:${SANS};font-size:11px;letter-spacing:2px;font-weight:700;color:#9aa0c8;text-transform:uppercase;">cómo pagar</div>
      <div style="font-family:${SERIF};font-style:italic;font-weight:800;font-size:24px;color:${FU};padding-top:4px;">${esc(d.pending.title)}</div>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:8px;">
        ${d.pending.rows.map((r) => `<tr><td style="padding:5px 0;font-family:${SANS};font-size:14px;color:#7f86b8;">${esc(r.label)}</td><td align="right" style="padding:5px 0;font-family:${SANS};font-size:15px;font-weight:700;color:${LA};">${esc(r.value)}</td></tr>`).join("")}
        <tr><td style="padding:5px 0;font-family:${SANS};font-size:14px;color:#7f86b8;">monto</td><td align="right" style="padding:5px 0;font-family:${SERIF};font-style:italic;font-weight:800;font-size:22px;color:${FU};">${usd(d.total)}</td></tr>
        <tr><td style="padding:5px 0;font-family:${SANS};font-size:14px;color:#7f86b8;">en el concepto pon</td><td align="right" style="padding:5px 0;font-family:${SANS};font-size:15px;font-weight:700;color:${LA};">pedido #${esc(d.number)}</td></tr>
      </table>
      <div style="border-top:1px dashed ${SOFT};margin-top:10px;padding-top:12px;font-family:${SANS};font-size:13px;line-height:19px;color:${LA};">
        cuando pagues, mándanos el comprobante por instagram <a href="https://instagram.com/${ig}" style="color:${FU};font-weight:700;text-decoration:none;">@${ig}</a> y lo confirmamos más rápido. tu pedido entra al taller cuando confirmemos el pago.
      </div>
    </td></tr></table>
  </td></tr>`
    : "";

  const items = d.items
    .map((i) => {
      const thumb = i.image
        ? `<img src="${esc(i.image)}" width="56" height="68" alt="" style="display:block;width:56px;height:68px;object-fit:cover;border-radius:10px;">`
        : `<div style="width:54px;height:66px;border:1.5px solid ${FU};border-radius:10px;text-align:center;line-height:66px;font-size:22px;color:${FU};">✿</div>`;
      return `<tr>
        <td width="56" valign="middle" style="padding:12px 14px 12px 0;border-bottom:1px solid #F3E3EA;">${thumb}</td>
        <td valign="middle" style="padding:12px 0;border-bottom:1px solid #F3E3EA;font-family:${SANS};">
          <div style="font-size:15px;line-height:20px;font-weight:700;color:${LA};">${esc(i.name)}</div>
          ${i.detail ? `<div style="font-size:13px;line-height:18px;color:#9aa0c8;padding-top:2px;">${esc(i.detail)}</div>` : ""}
          ${i.qty > 1 ? `<div style="font-size:13px;line-height:18px;color:#9aa0c8;">${i.qty} × ${usd(i.price)}</div>` : ""}
        </td>
        <td valign="middle" align="right" style="padding:12px 0 12px 10px;border-bottom:1px solid #F3E3EA;font-family:${SANS};font-size:15px;font-weight:700;color:${LA};white-space:nowrap;">${usd(i.price * i.qty)}</td>
      </tr>`;
    })
    .join("");

  const line = (label: string, value: string, strong = false) =>
    `<tr><td style="padding:4px 0;font-family:${SANS};font-size:14px;color:${strong ? LA : "#7f86b8"};font-weight:${strong ? 700 : 500};">${label}</td>
     <td align="right" style="padding:4px 0;font-family:${SANS};font-size:14px;color:${strong ? LA : "#7f86b8"};font-weight:${strong ? 700 : 500};white-space:nowrap;">${value}</td></tr>`;

  const payLine =
    d.paid === "pagado"
      ? line(`pagado${d.method ? ` · ${esc(d.method.toLowerCase())}` : ""}`, "✓")
      : d.paid === "parcial"
        ? line("saldo pendiente", usd(d.balance), true)
        : line("pago", d.pending ? "por confirmar" : "pendiente", true);

  return `<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light only"><meta name="supported-color-schemes" content="light only">
<style>:root{color-scheme:light only;supported-color-schemes:light only;}</style>
<link href="https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@1,800&display=swap" rel="stylesheet">
<title>${esc(orderEmailSubject(d))}</title></head>
<body style="margin:0;padding:0;background:${CR};">
<div style="display:none;max-height:0;overflow:hidden;">${d.pending ? `pedido #${esc(d.number)} recibido · aquí van los datos para pagar 💗` : `pedido #${esc(d.number)} confirmado · aquí va tu resumen y tu factura 💗`}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${CR};"><tr><td align="center" style="padding:28px 14px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border:1.5px solid ${FU};border-radius:18px;">
  <tr><td align="center" style="padding:30px 28px 6px;"><img src="${logo}" width="170" alt="entrehilos" style="display:block;width:170px;height:auto;"></td></tr>
  <tr><td style="padding:24px 30px 0;">
    <div style="font-family:${SANS};font-size:12px;letter-spacing:2px;font-weight:700;color:#9aa0c8;text-transform:uppercase;">pedido #${esc(d.number)} · ${esc(d.date)}</div>
    <div style="font-family:${SERIF};font-style:italic;font-weight:800;font-size:40px;line-height:42px;color:${FU};letter-spacing:-0.5px;padding-top:10px;">${d.pending ? "almost yours" : "it's officially yours"}</div>
    <div style="font-family:${SANS};font-size:16px;color:${LA};padding-top:14px;">made <b><i>by hand</i></b>, bead by bead</div>
  </td></tr>
  <tr><td style="padding:24px 30px 4px;font-family:${SANS};font-size:15px;line-height:23px;color:${LA};">
    <p style="margin:0 0 14px;">hola${name}!</p>
    <p style="margin:0;">${intro(d)}</p>
  </td></tr>
  ${payBox}
  ${
    showTrack
      ? `<tr><td style="padding:28px 22px 0;">${tracker(d.stage)}</td></tr>
  ${
    d.trackUrl
      ? `<tr><td align="center" style="padding:24px 30px 0;">
    <a href="${esc(d.trackUrl)}" style="display:inline-block;border:1.5px solid ${FU};border-radius:999px;padding:12px 28px;font-family:${SANS};font-size:15px;font-weight:700;color:${FU};text-decoration:none;">sigue tu pedido paso a paso →</a>
  </td></tr>`
      : ""
  }`
      : ""
  }
  ${
    d.pending && d.trackUrl
      ? `<tr><td align="center" style="padding:22px 30px 0;">
    <a href="${esc(d.trackUrl)}" style="display:inline-block;border:1.5px solid ${FU};border-radius:999px;padding:12px 28px;font-family:${SANS};font-size:15px;font-weight:700;color:${FU};text-decoration:none;">ver mi pedido →</a>
  </td></tr>`
      : ""
  }
  <tr><td style="padding:30px 30px 0;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1.5px solid ${FU};border-radius:14px;"><tr><td style="padding:18px 18px 14px;">
      <div style="font-family:${SERIF};font-style:italic;font-weight:800;font-size:22px;color:${FU};">tu pedido</div>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:4px;">${items}</table>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:10px;">
        ${d.delivery > 0 ? line("delivery", usd(d.delivery)) : ""}
        <tr><td style="padding:8px 0 4px;font-family:${SANS};font-size:15px;font-weight:700;color:${LA};">total</td>
          <td align="right" style="padding:8px 0 4px;font-family:${SERIF};font-style:italic;font-weight:800;font-size:26px;color:${FU};white-space:nowrap;">${usd(d.total)}</td></tr>
        ${payLine}
      </table>
      <div style="border-top:1px dashed ${SOFT};margin-top:10px;padding-top:12px;font-family:${SANS};font-size:14px;line-height:20px;color:${LA};">
        <b style="color:${FU};">entrega</b> &nbsp;${esc(d.entrega)}
      </div>
    </td></tr></table>
  </td></tr>
  <tr><td style="padding:26px 30px 8px;font-family:${SANS};font-size:15px;line-height:23px;color:${LA};">
    ${d.pending ? "" : `<p style="margin:0 0 14px;">te adjuntamos tu factura en pdf, con nuestra política de cambios, por si la quieres guardar.</p>`}
    <p style="margin:0 0 14px;">¿alguna pregunta? escríbenos por instagram <a href="https://instagram.com/${ig}" style="color:${FU};font-weight:700;text-decoration:none;">@${ig}</a>, siempre te respondemos.</p>
    <p style="margin:0;">con mucho cariño,<br><span style="font-family:${SERIF};font-style:italic;font-weight:800;font-size:20px;color:${FU};">entrehilos</span></p>
  </td></tr>
  <tr><td style="padding:18px 30px 26px;font-family:${SANS};font-size:12px;color:#9aa0c8;">bordado a mano en panamá</td></tr>
</table>
</td></tr></table>
</body></html>`;
}

export function orderEmailText(d: OrderEmailData) {
  return [
    `hola${d.first ? ` ${d.first.toLowerCase()}` : ""}!`,
    "",
    intro(d),
    "",
    `pedido #${d.number} · ${d.date}`,
    ...d.items.map((i) => `· ${i.name}${i.detail ? ` (${i.detail})` : ""}${i.qty > 1 ? ` × ${i.qty}` : ""}: ${usd(i.price * i.qty)}`),
    ...(d.delivery > 0 ? [`· delivery: ${usd(d.delivery)}`] : []),
    `total: ${usd(d.total)}${d.paid === "pagado" ? " (pagado)" : d.paid === "parcial" ? ` (saldo pendiente ${usd(d.balance)})` : d.pending ? " (pago por confirmar)" : ""}`,
    `entrega: ${d.entrega}`,
    "",
    ...(d.pending
      ? [
          `cómo pagar · ${d.pending.title}`,
          ...d.pending.rows.map((r) => `${r.label}: ${r.value}`),
          `monto: ${usd(d.total)}`,
          `en el concepto pon: pedido #${d.number}`,
          `cuando pagues, mándanos el comprobante por instagram @${d.instagram}. tu pedido entra al taller cuando confirmemos el pago.`,
          "",
        ]
      : []),
    ...(d.trackUrl && d.stage < 4 ? [d.pending ? "ve tu pedido:" : "sigue tu pedido paso a paso:", d.trackUrl, ""] : []),
    ...(d.pending ? [] : ["te adjuntamos tu factura en pdf, con nuestra política de cambios.", ""]),
    `¿alguna pregunta? escríbenos por instagram @${d.instagram}.`,
    "",
    "con mucho cariño,",
    "entrehilos",
  ].join("\n");
}
