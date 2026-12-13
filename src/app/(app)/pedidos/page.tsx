import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { STAGES, nextStage, prevStage, stageLabel } from "@/lib/constants";
import { ORDER_SELECT, missingOf, itemTitle, orderBalance, orderStage, orderTotal, isDone } from "@/lib/orders";
import { daysUntil, dueLabel, priorityOf, orderNo } from "@/lib/format";
import type { Order, OrderItem } from "@/lib/types";
import { Empty, PageHeader, PaymentChip, PriorityChip, Tabs } from "@/components/ui";
import { setItemStage } from "./actions";
import { ActionForm } from "@/components/ActionForm";
import { cash } from "@/lib/cash";

export default async function PedidosPage({ searchParams }: PageProps<"/pedidos">) {
  const sp = await searchParams;
  const view = (sp.vista as string) ?? "tablero";
  const dropFilter = (sp.drop as string) ?? "";
  const who = (sp.quien as string) ?? "";
  const tipo = (sp.tipo as string) ?? "";
  const supabase = await createClient();

  let q = supabase.from("orders").select(ORDER_SELECT).order("due_date", { ascending: true, nullsFirst: false });
  if (dropFilter) q = q.eq("drop_id", dropFilter);
  const [{ data: ordersRaw }, { data: drops }, { data: team }] = await Promise.all([
    q,
    supabase.from("drops").select("id,name").order("created_at", { ascending: false }),
    supabase.from("team_members").select("id,name").eq("active", true).order("name"),
  ]);
  const everything = (ordersRaw ?? []) as Order[];
  const clientOrders = everything.filter((o) => !o.for_stock);
  const incomplete = clientOrders.filter((o) => !isDone(o) && missingOf(o).length > 0).length;
  const stockOrders = everything.filter((o) => o.for_stock);
  const boardOrders = tipo === "clientes" ? clientOrders : tipo === "stock" ? stockOrders : everything;
  const openCount = (list: Order[]) => list.reduce((a, o) => a + (o.order_items ?? []).filter((i) => i.stage !== "entregado").reduce((x, i) => x + i.qty, 0), 0);
  const qs = (o: Record<string, string>) =>
    "?" + new URLSearchParams({ vista: view, ...(dropFilter && { drop: dropFilter }), ...(who && { quien: who }), ...(tipo && { tipo }), ...o }).toString();
  const tipoChip = (k: string, label: string, n: number) => (
    <Link
      href={qs({ tipo: k })}
      className={`rounded-full px-4 py-2 text-sm font-medium ring-1 ${tipo === k ? (k === "stock" ? "bg-lavanda text-white ring-lavanda" : "bg-tinta text-white ring-tinta") : "bg-white ring-black/10"}`}
    >
      {label} <span className="opacity-70">{n}</span>
    </Link>
  );

  return (
    <div>
      <PageHeader
        title="Pedidos"
        subtitle="qué hay que hacer, para cuándo y quién lo hace"
        action={
          <div className="flex flex-wrap gap-2">
            <Link href="/pedidos/stock" className="btn-secondary">+ Producir para stock</Link>
            <Link href="/pedidos/nuevo" className="btn-primary">+ Nuevo pedido</Link>
          </div>
        }
      />
      <div className="flex flex-wrap items-center gap-3">
        <Tabs
          current={view}
          tabs={[
            { key: "tablero", label: "Tablero", href: qs({ vista: "tablero" }) },
            { key: "lista", label: "Por fecha", href: qs({ vista: "lista" }) },
            { key: "entregas", label: "Entregas", href: qs({ vista: "entregas" }) },
            { key: "completar", label: "Por completar", shortLabel: "Completar", count: incomplete, href: "/pedidos/completar" },
          ]}
        />
        <form className="mb-4 flex w-full flex-wrap gap-2 sm:w-auto">
          <input type="hidden" name="vista" value={view} />
          {tipo && <input type="hidden" name="tipo" value={tipo} />}
          <select name="drop" defaultValue={dropFilter} className="input min-w-0 grow basis-[calc(50%-0.25rem)] sm:w-auto sm:grow-0 sm:basis-auto">
            <option value="">Todos los drops</option>
            {drops?.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
          {view === "tablero" && (
            <select name="quien" defaultValue={who} className="input min-w-0 grow basis-[calc(50%-0.25rem)] sm:w-auto sm:grow-0 sm:basis-auto">
              <option value="">Todo el equipo</option>
              {team?.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          )}
          <button className="btn-secondary grow sm:grow-0">Filtrar</button>
        </form>
      </div>

      {view === "tablero" && (
        <div className="mb-4 flex flex-wrap gap-2">
          {tipoChip("", "Todo", openCount(everything))}
          {tipoChip("clientes", "Pedidos de clientes", openCount(clientOrders))}
          {tipoChip("stock", "Para stock", openCount(stockOrders))}
        </div>
      )}

      {everything.length === 0 ? (
        <Empty>Todavía no hay pedidos. <Link className="text-fucsia underline" href="/pedidos/nuevo">Crea el primero</Link>.</Empty>
      ) : view === "lista" ? (
        <ListView orders={clientOrders} stock={stockOrders} />
      ) : view === "entregas" ? (
        <DeliveryView orders={clientOrders} />
      ) : (
        <Board orders={boardOrders} who={who} />
      )}
    </div>
  );
}

function Board({ orders, who }: { orders: Order[]; who: string }) {
  const items = orders.flatMap((o) =>
    (o.order_items ?? []).filter((i) => !who || i.assigned_to === who).map((i) => ({ ...i, order: o })),
  );
  const cols = STAGES.filter((s) => s.key !== "entregado");
  const sortItems = (a: (typeof items)[number], b: (typeof items)[number]) => {
    if (a.order.urgent !== b.order.urgent) return a.order.urgent ? -1 : 1;
    return (daysUntil(a.order.due_date) ?? 9999) - (daysUntil(b.order.due_date) ?? 9999);
  };
  const delivered = items
    .filter((i) => i.stage === "entregado")
    .sort((a, b) => b.stage_changed_at.localeCompare(a.stage_changed_at));
  const SHOW = 30;
  return (
    <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-4 md:mx-0 md:grid md:grid-cols-4 md:overflow-visible md:px-0">
      {cols.map((c) => {
        const colItems = items.filter((i) => i.stage === c.key).sort(sortItems);
        return (
          <section key={c.key} className="w-72 shrink-0 snap-start rounded-2xl bg-black/[.03] p-2 md:w-auto">
            <header className="mb-2 flex items-baseline justify-between px-2 pt-1">
              <h2 className="text-sm font-semibold">{c.label}</h2>
              <span className="text-xs text-gris">{colItems.length}</span>
            </header>
            <div className="space-y-2">
              {colItems.map((i) => <ItemCard key={i.id} item={i} order={i.order} />)}
            </div>
          </section>
        );
      })}
      <section className="w-72 shrink-0 snap-start rounded-2xl bg-lima-50 p-2 md:w-auto">
        <header className="mb-2 flex items-baseline justify-between px-2 pt-1">
          <h2 className="text-sm font-semibold">Entregado</h2>
          <span className="text-xs text-gris">{delivered.length}</span>
        </header>
        <div className="flex flex-wrap gap-1.5">
          {delivered.slice(0, SHOW).map((i) => (
            <Link
              key={i.id}
              href={`/pedidos/${i.order.id}`}
              className="max-w-full truncate rounded-full bg-white px-2.5 py-1 text-xs ring-1 ring-black/5 hover:ring-fucsia"
              title={itemTitle(i)}
            >
              <span className="text-gris">#{orderNo(i.order.number)}</span> {i.order.for_stock ? "stock" : i.order.customers?.name ?? "Sin cliente"}
            </Link>
          ))}
        </div>
        {delivered.length > SHOW && (
          <Link href="?vista=lista" className="mt-2 block px-2 text-xs text-fucsia">ver todos ({delivered.length}) →</Link>
        )}
      </section>
    </div>
  );
}

function ItemCard({ item, order }: { item: OrderItem; order: Order }) {
  const p = priorityOf(order.due_date, order.urgent);
  const next = nextStage(item.stage);
  const prev = prevStage(item.stage);
  return (
    <article className={`card p-3 ${item.blocked ? "ring-2 ring-red-300" : order.for_stock ? "border-l-4 border-lavanda" : ""}`}>
      <Link href={`/pedidos/${order.id}`} className="block">
        <div className="flex items-start justify-between gap-2">
          <div className="font-medium leading-tight">
            {order.for_stock ? <span className="text-lavanda">Para stock</span> : order.customers?.name ?? "Sin cliente"}
          </div>
          <span className="text-xs text-gris">#{orderNo(order.number)}</span>
        </div>
        <div className="mt-0.5 text-sm text-gris">{itemTitle(item)}{item.qty > 1 ? ` ×${item.qty}` : ""}</div>
        <div className="mt-2 flex flex-wrap gap-1">
          <PriorityChip p={p} text={dueLabel(order.due_date)} />
          {order.urgent && <span className="chip bg-fucsia text-white ring-fucsia">Urgente</span>}
          {!order.for_stock && order.payment_status === "pendiente" && <PaymentChip status="pendiente" />}
        </div>
        {item.blocked && <div className="mt-2 text-xs text-red-600">⚠ {item.blocked_reason || "Bloqueado"}</div>}
        {item.team_members?.name && <div className="mt-2 font-hand text-sm text-lavanda">{item.team_members.name}</div>}
      </Link>
      <div className="mt-2 flex justify-between">
        {prev ? (
          <ActionForm action={setItemStage.bind(null, item.id, prev)} success="Etapa actualizada">
            <button className="btn-ghost btn-sm" title={`Regresar a ${stageLabel(prev)}`}>←</button>
          </ActionForm>
        ) : <span />}
        {next && (
          <ActionForm action={setItemStage.bind(null, item.id, next)} success="Etapa actualizada">
            <button className="btn-secondary btn-sm">{stageLabel(next)} →</button>
          </ActionForm>
        )}
      </div>
    </article>
  );
}

function ListView({ orders, stock }: { orders: Order[]; stock: Order[] }) {
  const open = orders.filter((o) => !isDone(o));
  const groups = [
    { key: "atrasado", label: "Atrasados", list: open.filter((o) => (daysUntil(o.due_date) ?? 1) < 0) },
    { key: "semana", label: "Esta semana", list: open.filter((o) => { const d = daysUntil(o.due_date); return d !== null && d >= 0 && d <= 7; }) },
    { key: "luego", label: "Más adelante", list: open.filter((o) => (daysUntil(o.due_date) ?? -1) > 7) },
    { key: "sin", label: "Sin fecha de entrega", list: open.filter((o) => o.due_date === null) },
    { key: "stock", label: "Producción para stock (en proceso)", list: stock.filter((o) => !isDone(o)) },
    { key: "hecho", label: "Entregados", list: orders.filter(isDone) },
  ];
  return (
    <div className="space-y-6">
      {groups.filter((g) => g.list.length).map((g) => (
        <section key={g.key}>
          <h2 className="h2 mb-2">{g.label} <span className="text-base font-normal text-gris">({g.list.length})</span></h2>
          <div className="card overflow-x-auto">
            <table className="table">
              <thead>
                <tr><th>#</th><th>Cliente</th><th>Piezas</th><th>Entrega</th><th>Etapa</th><th>Pago</th><th className="text-right">Total</th><th className="text-right">Por cobrar</th></tr>
              </thead>
              <tbody>
                {g.list.map((o) => {
                  const done = isDone(o);
                  return (
                    <tr key={o.id} className="hover:bg-fucsia-50/40">
                      <td><Link className="text-fucsia" href={`/pedidos/${o.id}`}>#{orderNo(o.number)}</Link></td>
                      <td><Link href={`/pedidos/${o.id}`}>{o.for_stock ? <span className="text-lavanda">Para stock</span> : o.customers?.name ?? "—"}</Link>{o.urgent && <span className="ml-1 text-fucsia">●</span>}</td>
                      <td className="text-gris">{(o.order_items ?? []).map((i) => itemTitle(i)).join(", ")}</td>
                      <td><PriorityChip p={priorityOf(o.due_date, o.urgent, done)} text={done ? "Entregado" : dueLabel(o.due_date)} /></td>
                      <td>{stageLabel(orderStage(o))}</td>
                      <td>{o.for_stock ? "—" : <PaymentChip status={o.payment_status} />}</td>
                      <td className="text-right tabular-nums">{cash(orderTotal(o))}</td>
                      <td className="text-right tabular-nums">{orderBalance(o) ? cash(orderBalance(o)) : "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      ))}
    </div>
  );
}

function DeliveryView({ orders }: { orders: Order[] }) {
  const ready = orders.filter((o) => {
    const s = orderStage(o);
    return s === "empacado";
  });
  const byPlace = new Map<string, Order[]>();
  for (const o of ready) {
    const k = o.delivery_method === "delivery" ? "Delivery a domicilio" : `Pickup · ${o.pickup_point ?? "sin punto"}`;
    byPlace.set(k, [...(byPlace.get(k) ?? []), o]);
  }
  if (!ready.length) return <Empty>No hay pedidos listos o empacados para entregar.</Empty>;
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {[...byPlace.entries()].map(([place, list]) => (
        <section key={place} className="card p-4">
          <h2 className="h2 mb-3">{place}</h2>
          <ul className="divide-y divide-black/5">
            {list.map((o) => (
              <li key={o.id} className="py-2">
                <Link href={`/pedidos/${o.id}`} className="flex items-center justify-between gap-2">
                  <div>
                    <div className="font-medium">{o.customers?.name} <span className="text-xs text-gris">#{orderNo(o.number)}</span></div>
                    <div className="text-xs text-gris">{o.delivery_method === "delivery" ? o.address : `${(o.order_items ?? []).length} piezas`} · {stageLabel(orderStage(o))}</div>
                  </div>
                  <div className="text-right">
                    <PaymentChip status={o.payment_status} />
                    {orderBalance(o) > 0 && <div className="mt-1 text-xs text-red-600">Cobrar {cash(orderBalance(o))}</div>}
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
