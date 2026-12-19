import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { ORDER_SELECT, isDone, missingOf, orderTotal } from "@/lib/orders";
import { groupSum, salesSummary } from "@/lib/finance";
import { STAGES } from "@/lib/constants";
import { daysUntil, money, orderNo, pct, todayISO } from "@/lib/format";
import type { Order } from "@/lib/types";
import { BarList } from "@/components/ui";
import { MonthlyChart } from "@/components/MonthlyChart";
import { cash } from "@/lib/cash";
import { NewOrders } from "@/components/NewOrders";
import { manualMethodOf } from "@/lib/pay-methods";

export default async function Dashboard({ searchParams }: PageProps<"/admin">) {
  const sp = await searchParams;
  const period = (sp.periodo as string) ?? "mes";
  const supabase = await createClient();
  const [{ data: ordersRaw }, { data: expenses }, { data: materials }, { data: logs }] = await Promise.all([
    supabase.from("orders").select(ORDER_SELECT),
    supabase.from("expenses").select("date, amount, category, paid_by, reimbursed"),
    supabase.from("materials").select("name, stock, min_stock"),
    supabase.from("item_stage_log").select("item_id, stage, changed_at").in("stage", ["confirmado", "bordado", "listo", "empacado", "entregado"]),
  ]);
  const everything = (ordersRaw ?? []) as Order[];
  // Pedidos de clientes (la producción para stock va aparte)
  const all = everything.filter((o) => !o.for_stock);
  const stockOpen = everything.filter((o) => o.for_stock).flatMap((o) => (o.order_items ?? []).filter((i) => i.stage !== "entregado"));
  const today = todayISO();

  // Pedidos de las últimas 24 horas (siempre arriba, para ver de un vistazo lo que entró)
  const now = await requestTime();
  const fresh = all
    .filter((o) => now - Date.parse(o.created_at) < 86400_000)
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
  const ago = (iso: string) => {
    const m = Math.max(1, Math.round((now - Date.parse(iso)) / 60000));
    return m < 60 ? `hace ${m} min` : `hace ${Math.round(m / 60)} h`;
  };
  // Yappy/ACH de la tienda esperando que una socia confirme el pago.
  const toConfirm = all
    .filter((o) => o.payment_status === "pendiente" && manualMethodOf(o))
    .sort((a, b) => a.created_at.localeCompare(b.created_at));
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
  const openItems = everything.flatMap((o) => (o.order_items ?? []).filter((i) => i.stage !== "entregado"));
  const blocked = openItems.filter((i) => i.blocked);
  const byPerson = groupSum(openItems, (i) => i.team_members?.name ?? "Sin asignar", (i) => i.qty);

  // Tiempo de producción: entra a "En bordado" → sale de bordado ("Listo para empacar" o "Empacado"; confirmado es la etapa vieja)
  const firstAt = new Map<string, Record<string, string>>();
  const alias: Record<string, string> = { confirmado: "bordado" };
  (logs ?? []).forEach((l) => {
    const m = firstAt.get(l.item_id) ?? {};
    const st = alias[l.stage] ?? l.stage;
    if (!m[st] || l.changed_at < m[st]) m[st] = l.changed_at;
    firstAt.set(l.item_id, m);
  });
  const doneAt = (m: Record<string, string>) => [m.listo, m.empacado].filter(Boolean).sort()[0];
  const durations = [...firstAt.values()].filter((m) => m.bordado && doneAt(m) && doneAt(m) > m.bordado).map((m) => (Date.parse(doneAt(m)) - Date.parse(m.bordado)) / 86400000);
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
  const low = (materials ?? []).filter((m) => Number(m.min_stock) > 0 && Number(m.stock) <= Number(m.min_stock));
  const prOrders = orders.filter((o) => o.payment_status === "cortesia");
  const prPieces = prOrders.reduce((a, o) => a + (o.order_items ?? []).reduce((x, i) => x + i.qty, 0), 0);
  const prCost = prOrders.reduce((a, o) => a + (o.order_items ?? []).reduce((x, i) => x + Number(i.unit_cost ?? 0) * i.qty, 0), 0);
  const paidOrders = orders.filter((o) => o.payment_status !== "cortesia" && (o.order_items ?? []).length);
  const avgTicket = paidOrders.length ? s.revenue / paidOrders.length : 0;
  const custCounts = groupSum(all.filter((o) => o.customer_id), (o) => o.customer_id!, () => 1);
  const repeatRate = custCounts.length ? custCounts.filter((c) => c.value > 1).length / custCounts.length : 0;

  // Lo que hay que hacer
  const toDeliver = open.filter((o) => (o.order_items ?? []).length && (o.order_items ?? []).every((i) => i.stage === "empacado" || i.stage === "entregado"));
  const unpaid = all.filter((o) => salesSummary([o]).receivable > 0);
  const todos: { tone: "red" | "fucsia" | "lavanda" | "lima"; text: React.ReactNode; href: string }[] = [];
  if (late.length) todos.push({ tone: "red", text: <><strong>{late.length} {late.length === 1 ? "pedido atrasado" : "pedidos atrasados"}</strong> · ya pasó su fecha de entrega</>, href: "/pedidos?vista=lista" });
  if (soon.length) todos.push({ tone: "fucsia", text: <><strong>{soon.length} {soon.length === 1 ? "pedido vence" : "pedidos vencen"}</strong> en los próximos 3 días</>, href: "/pedidos?vista=lista" });
  if (toDeliver.length) todos.push({ tone: "lima", text: <><strong>{toDeliver.length} {toDeliver.length === 1 ? "pedido listo" : "pedidos listos"}</strong> para entregar</>, href: "/pedidos?vista=entregas" });
  if (unpaid.length) todos.push({ tone: "lavanda", text: <><strong>Te deben {cash(receivableAll, 0)}</strong> · {unpaid.length} {unpaid.length === 1 ? "pedido sin pagar completo" : "pedidos sin pagar completo"}</>, href: "/pedidos?vista=lista" });
  if (low.length) todos.push({ tone: "fucsia", text: <>Comprar insumos: <strong>{low.map((m) => m.name).join(", ")}</strong></>, href: "/insumos" });
  const incomplete = open.filter((o) => missingOf(o).length > 0).length;
  if (incomplete) todos.push({ tone: "fucsia", text: <><strong>{incomplete} {incomplete === 1 ? "pedido con datos incompletos" : "pedidos con datos incompletos"}</strong> (fecha, talla, precio…)</>, href: "/pedidos/completar" });
  if (blocked.length) todos.push({ tone: "red", text: <><strong>{blocked.length} {blocked.length === 1 ? "pieza detenida" : "piezas detenidas"}</strong> (falta algo para seguir)</>, href: "/pedidos" });
  const dot = { red: "bg-red-500", fucsia: "bg-fucsia", lavanda: "bg-lavanda", lima: "bg-lima" };

  const profit = s.revenue - spent;
  const keepOf10 = s.revenue > 0 && profit > 0 ? Math.round((profit / s.revenue) * 10) : null;
  const periodName = period === "mes" ? "este mes" : period === "anio" ? "este año" : "desde el inicio";
  const tab = (k: string, l: string) => (
    <Link href={`/admin?periodo=${k}`} className={`rounded-full px-3 py-1 text-sm ${period === k ? "bg-fucsia text-white" : "text-gris"}`}>{l}</Link>
  );
  const flow = STAGES.filter((x) => x.key !== "entregado").map((x) => ({
    ...x,
    n: openItems.filter((i) => i.stage === x.key).reduce((a, i) => a + i.qty, 0),
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-3xl font-bold">Hola ✿</h1>
        <p className="font-hand text-lg text-lavanda">esto es lo que está pasando en entrehilos</p>
      </div>

      {/* 0. Pagos por Yappy/ACH que falta confirmar */}
      {toConfirm.length > 0 && (
        <section className="card overflow-hidden p-0 ring-2 ring-lima">
          <div className="flex items-center gap-3 bg-lima px-5 py-4 text-tinta">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/50 text-lg">⏳</span>
            <div>
              <p className="font-serif text-xl font-bold leading-tight">{toConfirm.length} {toConfirm.length === 1 ? "pago por confirmar" : "pagos por confirmar"}</p>
              <p className="text-sm">Yappy o transferencia · no entran al taller hasta que los confirmes</p>
            </div>
          </div>
          <ul className="divide-y divide-black/5">
            {toConfirm.map((o) => (
              <li key={o.id}>
                <Link href={`/pedidos/${o.id}`} className="flex items-center gap-3 px-5 py-3 hover:bg-lima-50">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{o.customers?.name ?? "Sin clienta"} <span className="text-gris">· #{orderNo(o.number)}</span></p>
                    <p className="truncate text-sm text-gris">{manualMethodOf(o) === "yappy" ? "Yappy" : "Transferencia ACH"} · {ago(o.created_at)}</p>
                  </div>
                  <span className="shrink-0 font-semibold tabular-nums">{money(orderTotal(o))}</span>
                  <span className="text-gris">›</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* 0. Pedidos nuevos (últimas 24 horas) */}
      <NewOrders rows={fresh.map((o) => ({
        id: o.id,
        name: o.customers?.name ?? "Sin clienta",
        number: orderNo(o.number),
        channel: o.channel,
        pieces: (o.order_items ?? []).filter((i) => i.product_id || (i.design ?? "").toLowerCase() !== "delivery").reduce((a, i) => a + i.qty, 0),
        total: orderTotal(o),
        ago: ago(o.created_at),
      }))} />

      {/* 1. Qué hay que hacer */}
      <section className="card p-5">
        <h2 className="h2 mb-3">Pendientes</h2>
        {todos.length === 0 ? (
          <p className="text-gris">Todo al día ✨ No hay nada urgente.</p>
        ) : (
          <ul className="divide-y divide-black/5">
            {todos.map((t, i) => (
              <li key={i}>
                <Link href={t.href} className="flex items-center gap-3 py-3 hover:text-fucsia">
                  <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${dot[t.tone]}`} />
                  <span className="flex-1">{t.text}</span>
                  <span className="text-gris">›</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* 2. En el taller */}
      <section className="card p-5">
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className="h2">En el taller</h2>
          <Link href="/pedidos" className="text-sm text-fucsia">ver tablero ›</Link>
        </div>
        <div className="grid grid-cols-4 gap-2">
          {flow.map((f, i) => (
            <Link key={f.key} href="/pedidos" className="relative rounded-2xl bg-black/[.03] px-1 py-3 text-center hover:bg-fucsia-50 sm:p-3">
              <div className="text-2xl font-bold tabular-nums sm:text-3xl">{f.n}</div>
              <div className="text-xs font-medium leading-tight sm:text-sm">{f.label}</div>
              <div className="hidden text-xs text-gris sm:block">{f.hint}</div>
              {i < flow.length - 1 && <span className="absolute -right-2 top-1/2 z-10 -translate-y-1/2 text-gris">›</span>}
            </Link>
          ))}
        </div>
        <p className="mt-2 text-center text-xs text-gris">
          piezas en cada etapa{stockOpen.length > 0 && <> · <Link href="/pedidos?tipo=stock" className="text-lavanda underline">{stockOpen.reduce((a, i) => a + i.qty, 0)} son para stock</Link></>}
        </p>
      </section>

      {/* 3. Cómo va la plata */}
      <section className="card p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="h2">¿Cómo vamos {periodName}?</h2>
          <div className="rounded-full bg-black/5 p-1">{tab("mes", "Mes")}{tab("anio", "Año")}{tab("todo", "Todo")}</div>
        </div>
        <div className="grid items-center gap-2 sm:grid-cols-[1fr_auto_1fr_auto_1fr]">
          <div className="rounded-2xl bg-fucsia-50 p-4 text-center">
            <div className="text-sm text-gris">Vendiste</div>
            <div className="text-3xl font-bold text-fucsia tabular-nums">{cash(s.revenue, 0)}</div>
            <div className="text-xs text-gris">{s.units} piezas</div>
          </div>
          <div className="text-center text-2xl text-gris">−</div>
          <div className="rounded-2xl bg-lavanda-50 p-4 text-center">
            <div className="text-sm text-gris">Gastaste</div>
            <div className="text-3xl font-bold text-lavanda tabular-nums">{cash(spent, 0)}</div>
            <div className="text-xs text-gris">materiales, empaque, pagos…</div>
          </div>
          <div className="text-center text-2xl text-gris">=</div>
          <div className={`rounded-2xl p-4 text-center ${profit >= 0 ? "bg-lima" : "bg-red-50"}`}>
            <div className={`text-sm ${profit >= 0 ? "text-tinta/70" : "text-gris"}`}>{profit >= 0 ? "Ganaste" : "Perdiste"}</div>
            <div className={`text-3xl font-bold tabular-nums ${profit >= 0 ? "text-tinta" : "text-red-600"}`}>{cash(Math.abs(profit), 0)}</div>
            <div className={`text-xs ${profit >= 0 ? "text-tinta/70" : "text-gris"}`}>{keepOf10 !== null ? `de cada $10 vendidos te quedan $${keepOf10}` : "ventas menos gastos"}</div>
          </div>
        </div>
        {receivableAll > 0 && (
          <p className="mt-3 text-sm text-gris">
            Ojo: de las ventas, todavía te deben{" "}
            <Link href="/pedidos?vista=lista" className="font-medium text-fucsia underline">{cash(receivableAll, 0)}</Link>.
          </p>
        )}
      </section>

      {/* 4. Mes a mes y lo que más se vende */}
      <div className="grid gap-4 md:grid-cols-3">
        <section className="card p-5 md:col-span-2">
          <h2 className="h2 mb-1">Mes a mes</h2>
          <p className="mb-3 text-sm text-gris">lo que vendiste contra lo que gastaste, últimos 6 meses</p>
          <MonthlyChart rows={monthly} />
        </section>
        <section className="card p-5">
          <h2 className="h2 mb-3">Lo que más se vende</h2>
          <BarList rows={topDesigns.slice(0, 5)} format={(n) => money(n, 0)} />
        </section>
      </div>

      <details className="card p-5">
        <summary className="cursor-pointer text-sm text-gris">Más números</summary>
        <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-2">
          <div><dt className="text-gris">Compra promedio por pedido</dt><dd className="text-lg font-semibold">{cash(avgTicket)}</dd></div>
          <div><dt className="text-gris">Clientas que han vuelto a comprar</dt><dd className="text-lg font-semibold">{pct(repeatRate)} <span className="text-sm font-normal text-gris">de {custCounts.length}</span></dd></div>
          <div><dt className="text-gris">Pedidos entregados a tiempo</dt><dd className="text-lg font-semibold">{delivered.length ? pct(onTime.length / delivered.length) : "—"}</dd></div>
          <div><dt className="text-gris">Días que tarda una pieza en bordarse</dt><dd className="text-lg font-semibold">{avgDays === null ? "—" : `${avgDays.toFixed(1)} días`}</dd></div>
          <div><dt className="text-gris">Ganancia de las piezas (antes de gastos fijos)</dt><dd className="text-lg font-semibold">{s.revenue ? pct(s.gross / s.revenue) : "—"}</dd></div>
          <div><dt className="text-gris">Piezas regaladas en PR ({periodName})</dt><dd className="text-lg font-semibold">{prPieces} <span className="text-sm font-normal text-gris">· costaron {cash(prCost, 0)}</span></dd></div>
          <div className="sm:col-span-2">
            <dt className="mb-2 text-gris">En qué se va el dinero ({periodName})</dt>
            <dd><BarList rows={byCat} format={(n) => money(n, 0)} /></dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="mb-2 text-gris">Piezas abiertas por persona</dt>
            <dd><BarList rows={byPerson} format={(n) => `${n}`} /></dd>
          </div>
        </dl>
      </details>
    </div>
  );
}

/** Hora de la petición (fuera del render, así el componente sigue siendo puro). */
async function requestTime() {
  return Date.now();
}
