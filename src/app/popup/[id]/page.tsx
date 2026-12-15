import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { dateRange, daysBetween, money, shortDate } from "@/lib/format";
import { ActionForm } from "@/components/ActionForm";
import { BarList, Stat } from "@/components/ui";
import { WithNav } from "../WithNav";
import { addPopupProducts, deletePopup, deletePopupExpense, deleteSale, removePopupProduct, setPopupStatus, updatePopup } from "../actions";
import { PopupProductPicker } from "@/components/PopupProductPicker";
import { pickableProducts } from "@/lib/popup-products";
import { cash } from "@/lib/cash";

type Sale = {
  id: string; number: number; created_at: string; payment_method: string | null; amount_paid: number; due_date: string | null;
  customers: { name: string } | null;
  order_items: { product_id: string | null; qty: number; unit_price: number; unit_cost: number | null; design: string | null; size: string | null; stage: string; products: { name: string } | null }[];
};

export default async function PopupSummary({ params }: PageProps<"/popup/[id]">) {
  const { id } = await params;
  const supabase = await createClient();
  const [{ data: popup }, { data: salesRaw }, { data: expenses }, { data: chosenRaw }, catalog] = await Promise.all([
    supabase.from("popups").select("*").eq("id", id).maybeSingle(),
    supabase
      .from("orders")
      .select("id, number, created_at, payment_method, amount_paid, due_date, customers(name), order_items(product_id, qty, unit_price, unit_cost, design, size, stage, products(name))")
      .eq("popup_id", id)
      .order("created_at", { ascending: false }),
    supabase.from("expenses").select("id, concept, amount, category, paid_by").eq("popup_id", id).order("created_at", { ascending: false }),
    supabase.from("popup_products").select("products(id, name, stock, image_url)").eq("popup_id", id),
    pickableProducts(supabase),
  ]);
  if (!popup) notFound();
  const sales = (salesRaw ?? []) as unknown as Sale[];

  const revenue = sales.reduce((s, o) => s + Number(o.amount_paid), 0);
  const pieces = sales.reduce((s, o) => s + o.order_items.reduce((x, i) => x + i.qty, 0), 0);
  const cost = sales.reduce((s, o) => s + o.order_items.reduce((x, i) => x + Number(i.unit_cost ?? 0) * i.qty, 0), 0);
  const spent = (expenses ?? []).reduce((s, e) => s + Number(e.amount), 0);
  const profit = revenue - cost - spent;

  const byMethod = new Map<string, number>();
  sales.forEach((o) => byMethod.set(o.payment_method ?? "Otro", (byMethod.get(o.payment_method ?? "Otro") ?? 0) + Number(o.amount_paid)));
  const byProduct = new Map<string, number>();
  sales.forEach((o) => o.order_items.forEach((i) => {
    const n = i.products?.name ?? i.design ?? "Pieza";
    byProduct.set(n, (byProduct.get(n) ?? 0) + i.qty);
  }));
  // Ventas por día (para pop-ups de varios días)
  const dayKey = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Panama" }).format(new Date(iso));
  const byDay = new Map<string, number>();
  sales.forEach((o) => byDay.set(dayKey(o.created_at), (byDay.get(dayKey(o.created_at)) ?? 0) + Number(o.amount_paid)));
  const cashExpected = Number(popup.cash_start) + (byMethod.get("Efectivo") ?? 0);
  const time = (iso: string) => new Intl.DateTimeFormat("es-PA", { hour: "numeric", minute: "2-digit", timeZone: "America/Panama" }).format(new Date(iso));
  const isActive = popup.status === "activo";

  type Chosen = { id: string; name: string; stock: number | null; image_url: string | null };
  const chosen = (chosenRaw ?? [])
    .map((r) => r.products as unknown as Chosen | null)
    .filter((p): p is Chosen => !!p)
    .sort((a, b) => a.name.localeCompare(b.name));
  const chosenIds = new Set(chosen.map((p) => p.id));
  const notChosen = catalog.filter((p) => !chosenIds.has(p.id));
  const soldHere = new Map<string, number>();
  sales.forEach((o) => o.order_items.forEach((i) => {
    if (i.product_id) soldHere.set(i.product_id, (soldHere.get(i.product_id) ?? 0) + i.qty);
  }));

  return (
    <WithNav>
    <div className="mx-auto max-w-5xl px-4 py-6">
      <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link href="/popup" className="text-sm text-fucsia">← {isActive ? "Volver a la vitrina" : "Pop-ups"}</Link>
          <h1 className="h1 mt-1">{popup.name}</h1>
          <p className="text-sm text-gris">
            {dateRange(popup.date, popup.end_date)}{popup.end_date ? ` (${daysBetween(popup.date, popup.end_date)} días)` : ""}{popup.location ? ` · ${popup.location}` : ""} ·{" "}
            <span className={isActive ? "rounded-full bg-lima px-2 py-0.5 text-tinta" : ""}>{isActive ? "abierto" : "cerrado"}</span>
          </p>
        </div>
        <div className="flex gap-2">
                    {isActive ? (
            <ActionForm action={setPopupStatus.bind(null, id, "cerrado")} success="Pop-up cerrado" confirm="¿Cerrar este pop-up? Podrás reabrirlo después.">
              <button className="btn-secondary btn-sm">Cerrar pop-up</button>
            </ActionForm>
          ) : (
            <ActionForm action={setPopupStatus.bind(null, id, "activo")} success="Pop-up reabierto">
              <button className="btn-secondary btn-sm">Reabrir</button>
            </ActionForm>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Vendido" value={cash(revenue)} hint={`${sales.length} ventas · ${pieces} piezas`} />
        <Stat label="Gastos del evento" value={cash(spent)} />
        <Stat label="Costo de las piezas" value={cash(cost)} hint="según recetas" />
        <Stat label="Ganancia" tone="fucsia" value={cash(profit)} hint={revenue ? `${Math.round((profit / revenue) * 100)}% margen` : undefined} />
      </div>

      <div className="mt-6 grid gap-4 md:grid-cols-3">
        <section className="card p-5">
          <h2 className="h2 mb-3">Cuadre de caja</h2>
          <BarList rows={[...byMethod.entries()].map(([label, value]) => ({ label, value }))} format={(n) => money(n)} />
          <div className="mt-4 rounded-xl bg-lima-50 p-3 text-sm">
            Efectivo que debería haber: <strong>{cash(cashExpected)}</strong>
            <div className="text-xs text-gris">{cash(popup.cash_start)} inicial + {cash(byMethod.get("Efectivo") ?? 0)} en ventas</div>
          </div>
        </section>
        <section className="card p-5 md:col-span-2">
          <h2 className="h2 mb-3">Lo que más se vendió</h2>
          <BarList rows={[...byProduct.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([label, value]) => ({ label, value }))} format={(n) => `${n} u.`} />
        </section>
      </div>

      {(popup.end_date || byDay.size > 1) && (
        <section className="card mt-4 p-5">
          <h2 className="h2 mb-3">Ventas por día</h2>
          <BarList
            rows={[...byDay.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([d, value]) => ({ label: shortDate(d), value }))}
            format={(n) => money(n)}
          />
        </section>
      )}

      <section id="productos" className="card mt-6 scroll-mt-4 p-5">
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="h2">Productos en este pop-up</h2>
          <span className="text-sm text-gris">{chosen.length} {chosen.length === 1 ? "pieza" : "piezas"} en la vitrina</span>
        </div>
        {chosen.length === 0 ? <p className="text-sm text-gris">No hay productos. Agrégalos abajo.</p> : (
          <ul className="divide-y divide-black/5">
            {chosen.map((p) => {
              const soldOut = p.stock !== null && p.stock <= 0;
              const n = soldHere.get(p.id) ?? 0;
              return (
                <li key={p.id} className="flex items-center gap-3 py-2">
                  {p.image_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={p.image_url} alt="" className={`h-10 w-10 rounded-lg object-cover ${soldOut ? "opacity-50 grayscale" : ""}`} />
                  ) : <span className="h-10 w-10 rounded-lg bg-fucsia-50" />}
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium">
                      {p.name}
                      {soldOut && <span className="ml-2 rounded-full bg-tinta px-2 py-0.5 align-middle text-[10px] font-semibold uppercase tracking-wide text-white">Sold out</span>}
                    </div>
                    <div className="text-xs text-gris">
                      {p.stock === null ? "a pedido" : soldOut ? "sin stock" : `${p.stock} en stock`}
                      {n > 0 ? ` · ${n} vendidas aquí` : ""}
                    </div>
                  </div>
                  <ActionForm action={removePopupProduct.bind(null, id, p.id)} success={`${p.name} quitado del pop-up`}>
                    <button className="btn-ghost btn-sm text-gris hover:text-red-600">Quitar</button>
                  </ActionForm>
                </li>
              );
            })}
          </ul>
        )}
        {notChosen.length > 0 && (
          <details className="mt-4 rounded-2xl bg-lima-50 p-4" open={chosen.length === 0}>
            <summary className="cursor-pointer font-medium text-fucsia">＋ Agregar productos</summary>
            <ActionForm action={addPopupProducts.bind(null, id)} success="Productos agregados" className="mt-3 grid gap-3">
              <PopupProductPicker key={chosen.length} products={notChosen} />
              <button className="btn-primary w-fit">Agregar al pop-up</button>
            </ActionForm>
          </details>
        )}
      </section>

      <section className="card mt-6 p-5">
        <h2 className="h2 mb-3">Ventas</h2>
        {sales.length === 0 ? <p className="text-sm text-gris">Todavía no hay ventas.</p> : (
          <div className="overflow-x-auto">
            <table className="table">
              <thead><tr><th>Hora</th><th>Piezas</th><th>Clienta</th><th>Pago</th><th className="text-right">Total</th><th></th></tr></thead>
              <tbody>
                {sales.map((o) => (
                  <tr key={o.id}>
                    <td className="whitespace-nowrap text-gris">{time(o.created_at)}</td>
                    <td>
                      {o.order_items.map((i) => `${i.qty}× ${i.products?.name ?? i.design ?? "pieza"}${i.size ? ` (${i.size})` : ""}`).join(", ")}
                      {o.order_items.some((i) => i.stage !== "entregado") && (
                        <Link href={`/pedidos/${o.id}`} className="ml-2 whitespace-nowrap rounded-full bg-lavanda-50 px-2 py-0.5 text-[11px] text-lavanda">
                          📅 por entregar{o.due_date ? ` · ${shortDate(o.due_date)}` : ""}
                        </Link>
                      )}
                    </td>
                    <td>{o.customers?.name ?? "—"}</td>
                    <td>{o.payment_method}</td>
                    <td className="text-right font-medium tabular-nums">{cash(o.amount_paid)}</td>
                    <td className="text-right">
                      <ActionForm action={deleteSale.bind(null, o.id, id)} success="Venta borrada" confirm="¿Borrar esta venta? Las piezas vuelven al stock.">
                        <button className="text-xs text-gris hover:text-red-600">borrar</button>
                      </ActionForm>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="card mt-6 p-5">
        <h2 className="h2 mb-3">Gastos del evento</h2>
        {!expenses?.length ? <p className="text-sm text-gris">Sin gastos. Agrégalos con “＋ Gasto” en la vitrina.</p> : (
          <table className="table">
            <tbody>
              {expenses.map((e) => (
                <tr key={e.id}>
                  <td>{e.concept}<div className="text-xs text-gris">{e.category} · pagó {e.paid_by}</div></td>
                  <td className="text-right tabular-nums">{cash(e.amount)}</td>
                  <td className="text-right">
                    <ActionForm action={deletePopupExpense.bind(null, e.id, id)} success="Gasto borrado" confirm="¿Borrar este gasto?">
                      <button className="text-xs text-gris hover:text-red-600">borrar</button>
                    </ActionForm>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <details className="card mt-6 p-5">
        <summary className="cursor-pointer font-medium text-fucsia">Editar datos del pop-up</summary>
        <ActionForm action={updatePopup.bind(null, id)} success="Pop-up actualizado" className="mt-4 grid gap-3 md:grid-cols-2">
          <div><label className="label">Nombre</label><input name="name" required defaultValue={popup.name} className="input" /></div>
          <div><label className="label">Lugar</label><input name="location" defaultValue={popup.location ?? ""} className="input" /></div>
          <div><label className="label">Desde</label><input name="date" type="date" required defaultValue={popup.date} className="input" /></div>
          <div><label className="label">Hasta (si dura varios días)</label><input name="end_date" type="date" defaultValue={popup.end_date ?? ""} className="input" /></div>
          <div><label className="label">Efectivo para cambio</label><input name="cash_start" inputMode="decimal" defaultValue={popup.cash_start} className="input" /></div>
          <div><label className="label">Notas</label><input name="notes" defaultValue={popup.notes ?? ""} className="input" /></div>
          <button className="btn-primary md:col-span-2 md:w-fit">Guardar</button>
        </ActionForm>
      </details>

      <ActionForm
        action={deletePopup.bind(null, id)}
        success="Pop-up eliminado"
        confirm={`¿Eliminar "${popup.name}"? Se borran sus ${sales.length} ventas (las piezas vuelven al stock) y sus ${expenses?.length ?? 0} gastos. No se puede deshacer.`}
        className="mt-6 text-right"
      >
        <button className="btn-ghost btn-sm text-red-600">Eliminar pop-up</button>
      </ActionForm>
    </div>
    </WithNav>
  );
}
