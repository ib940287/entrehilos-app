import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import { money, shortDate } from "./format";
import { orderNo } from "@/lib/format";
import { DELIVERY_DAYS } from "@/lib/shipping";

const FUCSIA = rgb(0.925, 0.09, 0.388);
const LIMA = rgb(0.804, 0.839, 0.161);
const TINTA = rgb(0.169, 0.176, 0.259);
const GRIS = rgb(0.424, 0.447, 0.525);
const CREMA = rgb(1, 0.98, 0.969);
const LINEA = rgb(0.9, 0.9, 0.92);

export type InvoiceOrder = {
  number: number;
  order_date: string;
  delivery_method: string;
  pickup_point: string | null;
  address: string | null;
  payment_status: string;
  payment_method: string | null;
  amount_paid: number;
  customers: { name: string; phone: string | null; email?: string | null } | null;
  order_items: { qty: number; unit_price: number; size: string | null; design: string | null; products: { name: string } | null }[];
};

export const INVOICE_SELECT =
  "number, order_date, invoice_sent_at, delivery_method, pickup_point, address, payment_status, payment_method, amount_paid, customers(name, phone, email), order_items(qty, unit_price, size, design, products(name))";

/** Las fuentes estándar del PDF solo aceptan caracteres latinos (WinAnsi): quitamos emojis y símbolos. */
function clean(s: string) {
  return s.replace(/[^\x20-\x7E\xA0-\xFF]/g, "").trim();
}

function text(page: PDFPage, s: string, x: number, y: number, font: PDFFont, size: number, color = TINTA) {
  page.drawText(clean(s), { x, y, font, size, color });
}
function right(page: PDFPage, s: string, xRight: number, y: number, font: PDFFont, size: number, color = TINTA) {
  const c = clean(s);
  page.drawText(c, { x: xRight - font.widthOfTextAtSize(c, size), y, font, size, color });
}
function fit(s: string, font: PDFFont, size: number, max: number) {
  let c = clean(s);
  while (c.length > 3 && font.widthOfTextAtSize(c, size) > max) c = c.slice(0, -2);
  return c === clean(s) ? c : `${c.trimEnd()}...`;
}

/** Parte un texto en líneas que caben en `max` puntos. */
function wrap(s: string, font: PDFFont, size: number, max: number) {
  const lines: string[] = [];
  let line = "";
  for (const w of clean(s).split(/\s+/)) {
    const next = line ? `${line} ${w}` : w;
    if (line && font.widthOfTextAtSize(next, size) > max) {
      lines.push(line);
      line = w;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

const IG = process.env.NEXT_PUBLIC_INSTAGRAM ?? "entrehilos.pa";

/** Política de cambios y devoluciones que va en cada factura. */
const POLICY: { title: string; body: string }[] = [
  { title: "Entregas:", body: `de ${DELIVERY_DAYS} (las pre-orders se entregan en la fecha indicada).` },
  { title: "Piezas de stock:", body: "tienes 30 días desde la entrega para solicitar un cambio o devolución. La pieza debe estar sin usar, sin lavar, con sus etiquetas y empaque original, y con esta factura." },
  { title: "Pedidos personalizados (custom):", body: "se bordan a mano especialmente para ti, por eso no aceptan cambios ni devoluciones." },
  { title: "Revisa tu pieza al recibirla:", body: "no se aceptan reclamos por defectos o daños visibles reportados después de la entrega, ni por daños causados por uso, lavado o cuidado inadecuado." },
  { title: "Hecho a mano:", body: "pequeñas variaciones en el bordado, el color o la posición de los detalles son parte de cada pieza y no se consideran defectos." },
  { title: "Inspección:", body: "todo cambio o devolución se inspecciona antes de ser aprobado. Los costos de envío no son reembolsables." },
  { title: "¿Cómo lo solicito?", body: `escríbenos por Instagram @${IG} con tu número de pedido dentro de los 30 días.` },
];

const POLICY_SIZE = 8.5;
const POLICY_LEAD = 11;

function policyLayout(font: PDFFont, bold: PDFFont, max: number) {
  return POLICY.map((p) => {
    // La primera línea empieza después del título en negrita
    const indent = bold.widthOfTextAtSize(clean(p.title), POLICY_SIZE) + 3;
    const firstWords: string[] = [];
    const words = clean(p.body).split(/\s+/);
    while (words.length && font.widthOfTextAtSize([...firstWords, words[0]].join(" "), POLICY_SIZE) <= max - indent) firstWords.push(words.shift()!);
    const rest = wrap(words.join(" "), font, POLICY_SIZE, max);
    return { title: clean(p.title), indent, first: firstWords.join(" "), rest };
  });
}

function policyHeight(layout: ReturnType<typeof policyLayout>) {
  return 22 + layout.reduce((h, p) => h + (1 + p.rest.length) * POLICY_LEAD + 4, 0) + 10;
}

function drawPolicy(page: PDFPage, layout: ReturnType<typeof policyLayout>, x: number, yTop: number, w: number, sans: PDFFont, bold: PDFFont, serifIt: PDFFont) {
  const h = policyHeight(layout);
  page.drawRectangle({ x, y: yTop - h, width: w, height: h, color: rgb(1, 1, 1), borderColor: LINEA, borderWidth: 0.5 });
  let y = yTop - 18;
  text(page, "Cambios y devoluciones", x + 14, y, serifIt, 12, FUCSIA);
  y -= 16;
  for (const p of layout) {
    page.drawCircle({ x: x + 17, y: y + 3, size: 1.6, color: FUCSIA });
    text(page, p.title, x + 24, y, bold, POLICY_SIZE, TINTA);
    text(page, p.first, x + 24 + p.indent, y, sans, POLICY_SIZE, GRIS);
    for (const l of p.rest) {
      y -= POLICY_LEAD;
      text(page, l, x + 24, y, sans, POLICY_SIZE, GRIS);
    }
    y -= POLICY_LEAD + 4;
  }
}

/** Método de pago como lo ve la clienta: Efectivo, Yappy, Tarjeta de crédito o ACH. */
export function invoiceMethod(m: string | null): string | null {
  if (!m) return null;
  if (/tarjeta/i.test(m)) return "Tarjeta de crédito";
  if (m === "Transferencia") return "ACH";
  return m;
}

export async function buildInvoicePdf(o: InvoiceOrder): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.setTitle(`Pedido #${orderNo(o.number)} - entrehilos`);
  pdf.setAuthor("entrehilos");
  const page = pdf.addPage([595.28, 841.89]); // A4
  const { width, height } = page.getSize();
  const serif = await pdf.embedFont(StandardFonts.TimesRomanBold);
  const serifIt = await pdf.embedFont(StandardFonts.TimesRomanBoldItalic);
  const sans = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const M = 48;

  page.drawRectangle({ x: 0, y: 0, width, height, color: CREMA });

  // Encabezado fucsia con el wordmark
  page.drawRectangle({ x: 0, y: height - 140, width, height: 140, color: FUCSIA });
  page.drawCircle({ x: width - 40, y: height - 20, size: 70, color: rgb(0.95, 0.35, 0.55), opacity: 0.35 });
  text(page, "entre", M, height - 82, serif, 44, rgb(1, 1, 1));
  text(page, "hilos", M + serif.widthOfTextAtSize("entre", 44), height - 82, serifIt, 44, LIMA);
  text(page, "bordado a mano en Panamá", M, height - 108, sans, 11, rgb(1, 1, 1));
  right(page, "FACTURA", width - M, height - 70, bold, 12, rgb(1, 1, 1));
  right(page, `Pedido #${orderNo(o.number)}`, width - M, height - 92, serif, 22, rgb(1, 1, 1));
  right(page, shortDate(o.order_date), width - M, height - 110, sans, 11, rgb(1, 1, 1));

  // Clienta y entrega
  let y = height - 185;
  text(page, "PARA", M, y, bold, 9, GRIS);
  text(page, "ENTREGA", width / 2, y, bold, 9, GRIS);
  y -= 18;
  const c = o.customers;
  text(page, c?.name ?? "Cliente", M, y, serif, 16);
  const entrega = o.delivery_method === "delivery" ? "Envío a domicilio" : `Retiro${o.pickup_point ? ` en ${o.pickup_point}` : ""}`;
  text(page, entrega, width / 2, y, sans, 11);
  y -= 16;
  if (c?.phone) text(page, c.phone, M, y, sans, 10, GRIS);
  if (o.delivery_method === "delivery" && o.address) text(page, fit(o.address, sans, 10, width / 2 - M), width / 2, y, sans, 10, GRIS);
  if (c?.email) text(page, c.email, M, y - 14, sans, 10, GRIS);

  // Tabla de piezas
  y -= 56;
  const colQty = width - M - 180, colPrice = width - M - 90, colTotal = width - M;
  page.drawRectangle({ x: M, y: y - 8, width: width - 2 * M, height: 26, color: rgb(0.992, 0.933, 0.957) });
  text(page, "PIEZA", M + 10, y, bold, 9, FUCSIA);
  right(page, "CANT.", colQty, y, bold, 9, FUCSIA);
  right(page, "PRECIO", colPrice, y, bold, 9, FUCSIA);
  right(page, "TOTAL", colTotal - 10, y, bold, 9, FUCSIA);
  y -= 30;

  let total = 0;
  for (const i of o.order_items) {
    const name = [i.products?.name ?? i.design ?? "Pieza", i.size].filter(Boolean).join(" - ");
    const line = Number(i.unit_price) * i.qty;
    total += line;
    text(page, fit(name, sans, 11, colQty - M - 60), M + 10, y, sans, 11);
    if (i.products?.name && i.design) text(page, fit(i.design, sans, 9, colQty - M - 60), M + 10, y - 12, sans, 9, GRIS);
    right(page, String(i.qty), colQty, y, sans, 11);
    right(page, money(i.unit_price), colPrice, y, sans, 11);
    right(page, money(line), colTotal - 10, y, sans, 11);
    y -= i.products?.name && i.design ? 36 : 26;
    page.drawLine({ start: { x: M, y: y + 15 }, end: { x: width - M, y: y + 15 }, thickness: 0.5, color: LINEA });
    if (y < 200) break; // una página alcanza para pedidos normales
  }

  // Totales
  y -= 14;
  const paid = o.payment_status === "pagado" ? total : o.payment_status === "cortesia" ? total : Number(o.amount_paid);
  const due = Math.max(0, total - paid);
  const labelX = width - M - 200;
  text(page, "Total", labelX, y, sans, 11, GRIS);
  right(page, money(total), colTotal - 10, y, serif, 20, FUCSIA);
  y -= 22;
  const method = invoiceMethod(o.payment_method);
  if (method && o.payment_status !== "cortesia") {
    text(page, "Método de pago", labelX, y, sans, 10, GRIS);
    right(page, method, colTotal - 10, y, sans, 11);
    y -= 18;
  }
  text(page, "Pagado", labelX, y, sans, 10, GRIS);
  right(page, money(paid), colTotal - 10, y, sans, 11);
  y -= 18;
  text(page, "Saldo pendiente", labelX, y, sans, 10, GRIS);
  right(page, money(due), colTotal - 10, y, bold, 11, due ? FUCSIA : TINTA);

  if (due === 0) {
    page.drawRectangle({ x: M, y: y - 4, width: 90, height: 24, color: LIMA });
    text(page, "PAGADO", M + 20, y + 4, bold, 11, TINTA);
  }

  // Política de cambios: debajo de los totales, o en una segunda página si no cabe
  const boxW = width - 2 * M;
  const layout = policyLayout(sans, bold, boxW - 38);
  const ph = policyHeight(layout);
  const policyTop = y - 34;
  if (policyTop - ph >= 122) {
    drawPolicy(page, layout, M, policyTop, boxW, sans, bold, serifIt);
  } else {
    const p2 = pdf.addPage([width, height]);
    p2.drawRectangle({ x: 0, y: 0, width, height, color: CREMA });
    text(p2, `Pedido #${orderNo(o.number)}`, M, height - 60, serif, 16, FUCSIA);
    drawPolicy(p2, layout, M, height - 80, boxW, sans, bold, serifIt);
  }

  // Pie
  page.drawLine({ start: { x: M, y: 110 }, end: { x: width - M, y: 110 }, thickness: 0.5, color: LINEA });
  text(page, "Gracias por apoyar lo hecho a mano.", M, 86, serifIt, 14, FUCSIA);
  text(page, "Cada pieza es única, como tú.", M, 68, sans, 10, GRIS);
  right(page, `@${IG}`, width - M, 86, bold, 10, TINTA);
  right(page, "made in pty", width - M, 68, sans, 10, GRIS);

  return pdf.save();
}
