import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { ORDER_SELECT, isDone } from "@/lib/orders";
import { groupSum, salesSummary } from "@/lib/finance";
import { STAGES } from "@/lib/constants";
import { daysUntil, money, pct, todayISO } from "@/lib/format";
import type { Order } from "@/lib/types";
import { BarList, PageHeader, Stat } from "@/components/ui";
import { MonthlyChart } from "@/components/MonthlyChart";

export default async function Dashboard({ searchParams }: PageProps<"/">) {
  const sp = await searchParams;
  const period = (sp.periodo as string) ?? "mes";
  const supabase = await createClient();
  const [{ data: ordersRaw }, { data: expenses }, { data: materials }, { data: logs }] = await Promise.all([
    supabase.from("orders").select(ORDER_SELECT),
    supabase.from("expenses").select("date, amount, category, paid_by, reimbursed"),
    supabase.from("materials").select("name, stock, min_stock"),
    supabase.from("item_stage_log").select("item_id, stage, changed_at").in("stage", ["confirmado", "bordado", "listo", "empacado", "entregado"]),
  ]);
  const all = (ordersRaw ?? []) as Order[];
  const today = todayISO();
  const month = today.slice(0, 7);
  const year = today.slice(0, 4);
  const inPeriod = (d: string) => (period === "mes" ? d.startsWith(month) : period === "anio" ? d.startsWith(year) : true);

  const orders = all.filter((o) => inPeriod(o.order_date));
  const exps = (expenses ?? []).filter((e) => inPeriod(e.date));
  const s = salesSummary(orders);
  const spent = exps.reduce((a, e) => a + Number(e.amount), 0);
  const receivableAll = salesSummary(all).receivable;

  // Operación (siempre sobre todos los pedidos abiertos)
  const open = all.filter((o) => !isDone(o));
  const late = open.filter((o) => (daysUntil(o.due_date) ?? 1) < 0);
  const soon = open.filter((o) => { const d = daysUntil(o.due_date); return d !== null && d >= 0 && d <= 3; });
  const openItems = all.flatMap((o) => (o.order_items ?? []).filter((i) => i.stage !== "entregado"));
  const blocked = openItems.filter((i) => i.blocked);
  const byStage = STAGES.filter((x) => x.key !== "entregado").map((x) => ({ label: x.label, value: openItems.filter((i) => i.stage === x.key).reduce((a, i) => a + i.qty, 0) }));
  const byPerson = groupSum(openItems, (i) => i.team_members?.name ?? "Sin asignar", (i) => i.qty);

  // Tiempo de producción: entra a "En bordado" → "Empacado" (confirmado/listo son las etapas viejas)
  const firstAt = new Map<string, Record<string, string>>();
  const alias: Record<string, string> = { confirmado: "bordado", listo: "empacado" };
  (logs ?? []).forEach((l) => {
    const m = firstAt.get(l.item_id) ?? {};
    const st = alias[l.stage] ?? l.stage;
    if (!m[st] || l.changed_at < m[st]) m[st] = l.changed_at;
    firstAt.set(l.item_id, m);
  });
  const durations = [...firstAt.values()].filter((m) => m.bordado && m.empacado && m.empacado > m.bordado).map((m) => (Date.parse(m.empacado) - Date.parse(m.bordado)) / 86400000);
  const avgDays = durations.length ? durations.reduce((a, b) => a + b, 0) / durations.length : null;

  // Entregas a tiempo
  const delivered = all.filter((o) => isDone(o) && o.due_date);
  const onTime = delivered.filter((o) => {
    const last = Math.max(...(o.order_items ?? []).map((i) => Date.parse(firstAt.get(i.id)?.entregado ?? i.stage_changed_at)));
    return new Date(last).toISOString().slice(0, 10) <= o.due_date!;
  });

  // Ventas vs gastos últimos 6 meses
  const months = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(Date.UTC(Number(year), Number(today.slice(5, 7)) - 1 - (5 - i), 1));
    return d.toISOString().slice(0, 7);
  });
  const monthly = months.map((m) => ({
    month: m,
    ventas: salesSummary(all.filter((o) => o.order_date.startsWith(m))).revenue,
    gastos: (expenses ?? []).filter((e) => e.date.startsWith(m)).reduce((a, e) => a + Number(e.amount), 0),
  }));

  const items = orders.flatMap((o) => o.order_items ?? []);
  const topDesigns = groupSum(items, (i) => i.design || i.products?.name || "sin diseño", (i) => Number(i.unit_price) * i.qty).slice(0, 6);
  const byCat = groupSum(exps, (e) => e.category, (e) => Number(e.amount));
  const owed = groupSum((expenses ?? []).filter((e) => e.paid_by !== "EntreHilos" && !e.reimbursed), (e) => e.paid_by, (e) => Number(e.amount));
  const low = (materials ?? []).filter((m) => Number(m.min_stock) > 0 && Number(m.stock) <= Number(m.min_stock));
  const paidOrders = orders.filter((o) => o.payment_status !== "cortesia" && (o.order_items ?? []).length);
  const avgTicket = paidOrders.length ? s.revenue / paidOrders.length : 0;
  const custCounts = groupSum(all.filter((o) => o.customer_id), (o) => o.customer_id!, () => 1);
  const repeatRate = custCounts.length ? custCounts.filter((c) => c.value > 1).length / custCounts.length : 0;

  const tab = (k: string, l: string) => (
    <Link href={`/?periodo=${k}`} className={`rounded-full px-3 py-1 text-sm ${period === k ? "bg-fucsia text-white" : "text-gris"}`}>{l}</Link>
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Resumen"
        subtitle="cómo va EntreHilos"
        action={<div className="rounded-full bg-white p-1 ring-1 ring-black/5">{tab("mes", "Este mes")}{tab("anio", "Este año")}{tab("todo", "Todo")}</div>}
      />

      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        <Stat label="Ventas" value={money(s.revenue, 0)} hint={`${s.units} piezas · ${orders.length} pedidos`} tone="fucsia" />
        <Stat label="Cobrado" value={money(s.collected, 0)} />
        <Stat label="Por cobrar (total)" value={money(receivableAll, 0)} hint={<Link className="underline" href="/pedidos?vista=lista">ver pedidos</Link>} />
        <Stat label="Gastos" value={money(spent, 0)} hint={<Link className="underline" href="/gastos">ver gastos</Link>} />
        <Stat label="Resultado" value={money(s.revenue - spent, 0)} hint={s.revenue ? `margen ${pct((s.revenue - spent) / s.revenue)} · bruto ${pct(s.gross / s.revenue)}` : undefined} tone="lima" />
      </div>

      <div className="grid gap-3 md:grid-cols-4">
        <Link href="/pedidos?vista=lista" className={`rounded-2xl p-4 ring-1 ${late.length ? "bg-red-50 ring-red-200" : "bg-white ring-black/5"}`}>
          <div className="label">Pedidos atrasados</div>
          <div className={`text-2xl font-bold ${late.length ? "text-red-600" : ""}`}>{late.length}</div>
          <div className="text-xs text-gris">{soon.length} vencen en 3 días o menos</div>
        </Link>
        <Stat label="Pedidos abiertos" value={open.length} hint={`${openItems.length} piezas · ${blocked.length} bloqueadas`} />
        <Stat label="Tiempo de producción" value={avgDays === null ? "—" : `${avgDays.toFixed(1)} días`} hint="de bordado a empacado" tone="lavanda" />
        <Stat label="Entregas a tiempo" value={delivered.length ? pct(onTime.length / delivered.length) : "—"} hint={`${delivered.length} pedidos con fecha`} />
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <section className="card p-5 md:col-span-2">
          <h2 className="label mb-3">Ventas vs gastos · últimos 6 meses</h2>
          <MonthlyChart rows={monthly} />
        </section>
        <section className="card p-5">
          <h2 className="label mb-3">Piezas en producción</h2>
          <BarList rows={byStage} format={(n) => `${n}`} />
        </section>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <section className="card p-5"><h2 className="label mb-3">Lo que más se vende ($)</h2><BarList rows={topDesigns} format={(n) => money(n, 0)} /></section>
        <section className="card p-5"><h2 className="label mb-3">Gastos por categoría</h2><BarList rows={byCat} format={(n) => money(n, 0)} /></section>
        <section className="card p-5"><h2 className="label mb-3">Carga por persona (piezas abiertas)</h2><BarList rows={byPerson} format={(n) => `${n}`} /></section>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Stat label="Ticket promedio" value={money(avgTicket)} />
        <Stat label="Clientes recurrentes" value={pct(repeatRate)} hint={`${custCounts.length} clientes en total`} />
        <div className="card p-4">
          <div className="label">Avisos</div>
          <ul className="mt-1 space-y-1 text-sm">
            {owed.map((o) => <li key={o.label}>💜 EntreHilos le debe {money(o.value)} a {o.label}</li>)}
            {low.map((m) => <li key={m.name}>📦 Queda poco: {m.name} ({Number(m.stock)})</li>)}
            {blocked.length > 0 && <li>⚠ {blocked.length} piezas bloqueadas</li>}
            {!owed.length && !low.length && !blocked.length && <li className="text-gris">Todo en orden ✨</li>}
          </ul>
        </div>
      </div>
    </div>
  );
}
