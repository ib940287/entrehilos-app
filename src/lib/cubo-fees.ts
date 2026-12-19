import type { SupabaseClient } from "@supabase/supabase-js";
import { CARD_METHOD, CUBO_POS } from "./constants";

export type CuboFees = { pct: number; pos_fee: number; link_fee: number; threeds_fee: number; intl_pct: number; itbms_pct: number };
export const DEFAULT_FEES: CuboFees = { pct: 3.95, pos_fee: 0.15, link_fee: 0.15, threeds_fee: 0.2, intl_pct: 1.45, itbms_pct: 7 };
export type CuboKind = "pos" | "link";

const r2 = (n: number) => Math.round(n * 100) / 100;

/**
 * Lo que Cubo retiene de una transacción, igual que su simulador:
 * comisión % + comisión internacional % (si aplica) + ITBMS sobre esas comisiones
 * + fee de transacción + 3D Secure (solo link de pago / tienda).
 * Ej.: $93 Visa local por link = 3.67 + 0.15 + 0.26 + 0.20 = 4.28 → neto 88.72.
 */
export function cuboFeeParts(amount: number, kind: CuboKind, international: boolean, f: CuboFees) {
  const commission = r2((amount * f.pct) / 100);
  const intl = international ? r2((amount * f.intl_pct) / 100) : 0;
  const itbms = r2(((commission + intl) * f.itbms_pct) / 100);
  const txFee = kind === "pos" ? f.pos_fee : f.link_fee;
  const threeds = kind === "link" ? f.threeds_fee : 0;
  return { commission, intl, itbms, txFee, threeds, total: r2(commission + intl + itbms + txFee + threeds) };
}

export const cuboFee = (amount: number, kind: CuboKind, international: boolean, f: CuboFees) =>
  cuboFeeParts(amount, kind, international, f).total;

export async function loadFees(supabase: SupabaseClient): Promise<CuboFees> {
  const { data } = await supabase.from("cubo_fees").select("*").eq("id", 1).maybeSingle();
  if (!data) return DEFAULT_FEES;
  const v = (k: keyof CuboFees) => (data[k] == null ? DEFAULT_FEES[k] : Number(data[k]));
  return { pct: v("pct"), pos_fee: v("pos_fee"), link_fee: v("link_fee"), threeds_fee: v("threeds_fee"), intl_pct: v("intl_pct"), itbms_pct: v("itbms_pct") };
}

export const cuboKindOf = (method: string | null | undefined): CuboKind | null =>
  method === CUBO_POS ? "pos" : method === CARD_METHOD ? "link" : null;

export type CuboTx = {
  key: string; date: string; orderId: string | null; number: number | null; customer: string | null;
  kind: CuboKind; international: boolean; gross: number; fee: number; net: number; reference: string | null;
};

const panamaDate = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Panama" }).format(new Date(iso));

/**
 * Ventas cobradas con Cubo en un rango de fechas [from, to):
 * - Link de pago / tienda: cada pago confirmado en la tabla payments.
 * - POS: cada pedido pagado con "Tarjeta (Cubo POS)" (una pasada de tarjeta por venta).
 * - Pedidos marcados a mano como "Tarjeta (CuboPago)" sin pago registrado: una transacción por lo cobrado.
 */
export async function cuboTransactions(supabase: SupabaseClient, from: string, to: string, fees: CuboFees): Promise<CuboTx[]> {
  const fromTs = new Date(`${from}T05:00:00Z`).toISOString(); // medianoche en Panamá (UTC-5)
  const toTs = new Date(`${to}T05:00:00Z`).toISOString();
  const [{ data: pays }, { data: orders }] = await Promise.all([
    supabase.from("payments").select("id, order_id, amount, paid_at, reference, orders(number, card_international, customers(name))")
      .eq("status", "pagado").eq("provider", "cubo").gte("paid_at", fromTs).lt("paid_at", toTs),
    supabase.from("orders").select("id, number, order_date, payment_method, payment_status, amount_paid, card_international, customers(name), order_items(qty, unit_price), payments(status)")
      .in("payment_method", [CUBO_POS, CARD_METHOD]).in("payment_status", ["pagado", "abono"])
      .gte("order_date", from).lt("order_date", to),
  ]);

  const out: CuboTx[] = [];
  for (const p of pays ?? []) {
    const o = p.orders as unknown as { number: number; card_international: boolean; customers: { name: string } | null } | null;
    const gross = Number(p.amount);
    const intl = !!o?.card_international;
    const fee = cuboFee(gross, "link", intl, fees);
    out.push({ key: `p-${p.id}`, date: panamaDate(p.paid_at), orderId: p.order_id, number: o?.number ?? null, customer: o?.customers?.name ?? null, kind: "link", international: intl, gross, fee, net: r2(gross - fee), reference: p.reference });
  }
  for (const o of orders ?? []) {
    const kind = cuboKindOf(o.payment_method)!;
    const linkPaid = ((o.payments ?? []) as { status: string }[]).some((x) => x.status === "pagado");
    if (kind === "link" && linkPaid) continue; // ya contado por sus pagos
    const total = ((o.order_items ?? []) as { qty: number; unit_price: number }[]).reduce((s, i) => s + Number(i.unit_price) * i.qty, 0);
    const gross = r2(o.payment_status === "pagado" ? Math.max(Number(o.amount_paid), total) : Number(o.amount_paid));
    if (gross <= 0) continue;
    const intl = !!o.card_international;
    const fee = cuboFee(gross, kind, intl, fees);
    const c = o.customers as unknown as { name: string } | null;
    out.push({ key: `o-${o.id}`, date: o.order_date, orderId: o.id, number: o.number, customer: c?.name ?? null, kind, international: intl, gross, fee, net: r2(gross - fee), reference: null });
  }
  return out.sort((a, b) => b.date.localeCompare(a.date) || (b.number ?? 0) - (a.number ?? 0));
}
