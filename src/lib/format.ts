export const money = (n: number | string | null | undefined, digits = 2) =>
  new Intl.NumberFormat("es-PA", {
    style: "currency",
    currency: "USD",
    currencyDisplay: "narrowSymbol",
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(Number(n ?? 0));

export const pct = (n: number) =>
  Number.isFinite(n) ? `${(n * 100).toFixed(0)}%` : "—";

const TZ = "America/Panama";

export function todayISO() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date());
}

export function shortDate(d: string | null | undefined) {
  if (!d) return "—";
  const [y, m, day] = d.slice(0, 10).split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, day)).toLocaleDateString("es-PA", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
}

export function daysUntil(d: string | null | undefined) {
  if (!d) return null;
  const a = Date.parse(todayISO());
  const b = Date.parse(d.slice(0, 10));
  return Math.round((b - a) / 86400000);
}

export type Priority = "atrasado" | "pronto" | "a_tiempo" | "sin_fecha";

export function priorityOf(dueDate: string | null | undefined, urgent = false, done = false): Priority {
  if (done) return "a_tiempo";
  const d = daysUntil(dueDate);
  if (d === null) return urgent ? "pronto" : "sin_fecha";
  if (d < 0) return "atrasado";
  if (d <= 3 || urgent) return "pronto";
  return "a_tiempo";
}

export const PRIORITY_STYLE: Record<Priority, { label: string; dot: string; chip: string }> = {
  atrasado: { label: "Atrasado", dot: "bg-red-500", chip: "bg-red-50 text-red-700 ring-red-200" },
  pronto: { label: "Vence pronto", dot: "bg-amber-400", chip: "bg-amber-50 text-amber-800 ring-amber-200" },
  a_tiempo: { label: "A tiempo", dot: "bg-emerald-500", chip: "bg-emerald-50 text-emerald-700 ring-emerald-200" },
  sin_fecha: { label: "Sin fecha", dot: "bg-slate-300", chip: "bg-slate-50 text-slate-600 ring-slate-200" },
};

export function dueLabel(d: string | null | undefined) {
  const n = daysUntil(d);
  if (n === null) return "Sin fecha";
  if (n < 0) return `Atrasado ${-n} d`;
  if (n === 0) return "Hoy";
  if (n === 1) return "Mañana";
  return `En ${n} días · ${shortDate(d)}`;
}

export const num = (v: FormDataEntryValue | null) => {
  if (v === null || v === "") return null;
  const n = Number(String(v).replace(",", "."));
  return Number.isFinite(n) ? n : null;
};
export const str = (v: FormDataEntryValue | null) => {
  const s = (v ?? "").toString().trim();
  return s === "" ? null : s;
};

/** "12 dic" para un día, "12–14 dic" o "28 dic – 3 ene" para varios días. */
export function dateRange(start: string, end: string | null | undefined) {
  if (!end || end === start) return shortDate(start);
  const [, m1, d1] = start.split("-");
  const [, m2] = end.split("-");
  if (m1 === m2) return `${Number(d1)}–${shortDate(end)}`;
  return `${shortDate(start)} – ${shortDate(end)}`;
}
/** Cantidad de días entre dos fechas, ambas incluidas. */
export function daysBetween(start: string, end: string | null | undefined) {
  if (!end) return 1;
  return Math.round((Date.parse(end) - Date.parse(start)) / 86400000) + 1;
}

/**
 * Número de pedido que se ve (tienda, facturas, correos y app): serie 19990## → 1999000 + número interno.
 * Pedido 79 = 1999079, pedido 5 = 1999005; del 100 al 999 sigue igual de largo (100 = 1999100).
 */
export const ORDER_SERIES = 1999000;
export const orderNo = (n: number | string | null | undefined) => (n === null || n === undefined || n === "" ? "—" : String(ORDER_SERIES + Number(n)));
/** Lo que escribe la clienta ("#1999079", "1999079" o "79") → número interno, o null. */
export function parseOrderNo(raw: string | null | undefined): number | null {
  const d = (raw ?? "").replace(/\D/g, "");
  if (!d || d.length > 9) return null;
  const n = Number(d);
  const internal = n > ORDER_SERIES ? n - ORDER_SERIES : n;
  return internal > 0 && internal < 1_000_000 ? internal : null;
}
