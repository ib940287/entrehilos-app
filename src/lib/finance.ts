import type { Order } from "./types";

/** Ingresos = precio de piezas en pedidos que no son cortesía. Costo = costo de receta guardado en cada pieza. */
export function salesSummary(orders: Order[]) {
  let revenue = 0, cogs = 0, units = 0, collected = 0, receivable = 0;
  for (const o of orders) {
    if (o.for_stock) continue; // producción para stock no es venta
    const items = o.order_items ?? [];
    const total = items.reduce((s, i) => s + Number(i.unit_price) * i.qty, 0);
    const c = items.reduce((s, i) => s + Number(i.unit_cost ?? 0) * i.qty, 0);
    cogs += c;
    units += items.reduce((s, i) => s + i.qty, 0);
    if (o.payment_status === "cortesia") continue;
    revenue += total;
    const paid = o.payment_status === "pagado" ? total : Math.min(total, Number(o.amount_paid));
    collected += paid;
    receivable += total - paid;
  }
  return { revenue, cogs, units, collected, receivable, gross: revenue - cogs };
}

export function groupSum<T>(rows: T[], key: (r: T) => string, val: (r: T) => number) {
  const m = new Map<string, number>();
  rows.forEach((r) => m.set(key(r), (m.get(key(r)) ?? 0) + val(r)));
  return [...m.entries()].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value);
}
