import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { dateRange, daysBetween, money, shortDate } from "@/lib/format";
import { ActionForm } from "@/components/ActionForm";
import { BarList, Stat } from "@/components/ui";
import { deletePopup, deletePopupExpense, deleteSale, setPopupStatus, updatePopup } from "../actions";

type Sale = {
  id: string; number: number; created_at: string; payment_method: string | null; amount_paid: number;
  customers: { name: string } | null;
  order_items: { qty: number; unit_price: number; unit_cost: number | null; design: string | null; size: string | null; products: { name: string } | null }[];
};

export default async function PopupSummary({ params }: PageProps<"/popup/[id]">) {
  const { id } = await params;
  const supabase = await createClient();
  const [{ data: popup }, { data: salesRaw }, { data: expenses }, { data: drops }] = await Promise.all([
    supabase.from("popups").select("*").eq("id", id).maybeSingle(),
    supabase
      .from("orders")
      .select("id, number, created_at, payment_method, amount_paid, customers(name), order_items(qty, unit_price, unit_cost, design, size, products(name))")
      .eq("popup_id", id)
      .order("created_at", { ascending: false }),
    supabase.from("expenses").select("id, concept, amount, category, paid_by").eq("popup_id", id).order("created_at", { ascending: false }),
    supabase.from("drops").select("id, name").order("created_at", { ascending: false }),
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

  return (
    <div className="mx-auto max-w-5xl px-4 py-6">
      <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link href="/popup" className="text-sm text-fucsia">← {isActive ? "Volver a la vitrina" : "Pop-ups"}</Link>
          <h1 className="h1 mt-1">{popup.name}</h1>
          <p className="text-sm text-gris">
            {dateRange(popup.date, popup.end_date)}{popup.end_date ? ` (${daysBetween(popup.date, popup.end_date)} días)` : ""}{popup.location ? ` · ${popup.location}` : ""} ·{" "}
            <span className={isActive ? "text-lima-700" : ""}>{isActive ? "abierto" : "cerrado"}</span>
          </p>
        </div>
        <div className="flex gap-2">
          <Link href="/" className="btn-ghost btn-sm">Ir al app</Link>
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
        <Stat label="Vendido" value={money(revenue)} hint={`${sales.length} ventas · ${pieces} piezas`} />
        <Stat label="Gastos del evento" value={money(spent)} />
        <Stat label="Costo de las piezas" value={money(cost)} hint="según recetas" />
        <Stat label="Ganancia" tone="fucsia" value={money(profit)} hint={revenue ? `${Math.round((profit / revenue) * 100)}% margen` : undefined} />
      </div>

      <div className="mt-6 grid gap-4 md:grid-cols-3">
        <section className="card p-5">
          <h2 className="h2 mb-3">Cuadre de caja</h2>
          <BarList rows={[...byMethod.entries()].map(([label, value]) => ({ label, value }))} format={(n) => money(n)} />
          <div className="mt-4 rounded-xl bg-lima-50 p-3 text-sm">
            Efectivo que debería haber: <strong>{money(cashExpected)}</strong>
            <div className="text-xs text-gris">{money(popup.cash_start)} inicial + {money(byMethod.get("Efectivo") ?? 0)} en ventas</div>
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
                    <td>{o.order_items.map((i) => `${i.qty}× ${i.products?.name ?? i.design ?? "pieza"}${i.size ? ` (${i.size})` : ""}`).join(", ")}</td>
                    <td>{o.customers?.name ?? "—"}</td>
                    <td>{o.payment_method}</td>
                    <td className="text-right font-medium tabular-nums">{money(o.amount_paid)}</td>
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
                  <td className="text-right tabular-nums">{money(e.amount)}</td>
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
          <div>
            <label className="label">Drop</label>
            <select name="drop_id" defaultValue={popup.drop_id ?? ""} className="input">
              <option value="">—</option>
              {drops?.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
          </div>
          <div><label className="label">Efectivo inicial ($)</label><input name="cash_start" inputMode="decimal" defaultValue={popup.cash_start} className="input" /></div>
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
  );
}
