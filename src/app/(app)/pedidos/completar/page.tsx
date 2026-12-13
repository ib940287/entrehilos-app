import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { ORDER_SELECT, isDone, itemTitle, missingOf } from "@/lib/orders";
import { PICKUP_POINTS } from "@/lib/constants";
import { shortDate, orderNo } from "@/lib/format";
import type { Order } from "@/lib/types";
import { Empty, PageHeader } from "@/components/ui";
import { ActionForm } from "@/components/ActionForm";
import { completeOrder } from "../actions";

export default async function CompletarPage({ searchParams }: PageProps<"/pedidos/completar">) {
  const sp = await searchParams;
  const all = sp.todos === "1";
  const supabase = await createClient();
  const { data } = await supabase.from("orders").select(ORDER_SELECT).eq("for_stock", false).order("number", { ascending: false });
  const orders = ((data ?? []) as Order[])
    .filter((o) => all || !isDone(o))
    .map((o) => ({ o, miss: missingOf(o) }))
    .filter((x) => x.miss.length > 0);

  return (
    <div className="max-w-3xl">
      <Link href="/pedidos" className="text-sm text-gris">← Pedidos</Link>
      <PageHeader title="Por completar" subtitle="pedidos a los que les falta algún dato · llena solo lo que falta y guarda" />
      <div className="mb-4 flex gap-2">
        <Link href="/pedidos/completar" className={`rounded-full px-4 py-2 text-sm ring-1 ${!all ? "bg-tinta text-white ring-tinta" : "bg-white ring-black/10"}`}>Pedidos abiertos</Link>
        <Link href="/pedidos/completar?todos=1" className={`rounded-full px-4 py-2 text-sm ring-1 ${all ? "bg-tinta text-white ring-tinta" : "bg-white ring-black/10"}`}>Incluir entregados</Link>
      </div>

      {orders.length === 0 ? (
        <Empty>Todo completo ✨ No hay pedidos con datos pendientes.</Empty>
      ) : (
        <div className="space-y-3">
          <p className="text-sm text-gris">{orders.length} {orders.length === 1 ? "pedido" : "pedidos"} con datos pendientes</p>
          {orders.map(({ o, miss }) => {
            const has = (k: string) => miss.some((m) => m.key === k);
            const itemMiss = (id: string, k: string) => miss.some((m) => m.itemId === id && m.key === k);
            const items = (o.order_items ?? []).filter((i) => miss.some((m) => m.itemId === i.id));
            return (
              <ActionForm key={o.id} action={completeOrder.bind(null, o.id)} success={`Pedido #${orderNo(o.number)} actualizado`} className="card p-4">
                <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <Link href={`/pedidos/${o.id}`} className="font-semibold hover:text-fucsia">
                      #{orderNo(o.number)} · {o.customers?.name ?? "Sin clienta"}
                    </Link>
                    <div className="text-xs text-gris">pedido el {shortDate(o.order_date)}{o.channel ? ` · ${o.channel}` : ""}</div>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {[...new Set(miss.map((m) => m.label))].map((l) => (
                      <span key={l} className="chip bg-fucsia-50 text-fucsia ring-fucsia/20">falta {l.toLowerCase()}</span>
                    ))}
                  </div>
                </div>

                <div className="grid gap-2 sm:grid-cols-2">
                  {has("cliente") && (
                    <div className="sm:col-span-2"><label className="label">Nombre de la clienta</label><input name="customer_name" className="input" /></div>
                  )}
                  {o.customers && <input type="hidden" name="customer_id" value={o.customers.id} />}
                  {(has("contacto") || has("cliente")) && (
                    <>
                      <div><label className="label">Celular</label><input name="phone" inputMode="tel" className="input" /></div>
                      <div><label className="label">Instagram</label><input name="instagram" placeholder="@usuario" className="input" /></div>
                    </>
                  )}
                  {(has("email") || has("cliente")) && (
                    <div className="sm:col-span-2"><label className="label">Email (para la factura)</label><input name="email" type="email" inputMode="email" className="input" /></div>
                  )}
                  {has("fecha") && (
                    <div><label className="label">Fecha de entrega</label><input name="due_date" type="date" className="input" /></div>
                  )}
                  {has("lugar") && (
                    <div>
                      <label className="label">Lugar de retiro</label>
                      <select name="pickup_point" className="input" defaultValue="">
                        <option value="">—</option>
                        {PICKUP_POINTS.map((p) => <option key={p}>{p}</option>)}
                      </select>
                    </div>
                  )}
                  {has("direccion") && (
                    <div className="sm:col-span-2"><label className="label">Dirección de envío</label><input name="address" className="input" /></div>
                  )}
                </div>

                {items.length > 0 && (
                  <div className="mt-3 space-y-2">
                    {items.map((i) => (
                      <div key={i.id} className="grid grid-cols-2 items-end gap-2 rounded-xl bg-black/[.03] p-2 sm:grid-cols-4">
                        <div className="col-span-2 text-sm font-medium sm:col-span-1 sm:self-center">{itemTitle(i)}{i.qty > 1 ? ` ×${i.qty}` : ""}</div>
                        {itemMiss(i.id, "pieza") && (
                          <div className="col-span-2 sm:col-span-1"><label className="label">Qué pieza</label><input name={`design_${i.id}`} className="input" /></div>
                        )}
                        {itemMiss(i.id, "talla") && (
                          <div>
                            <label className="label">Talla</label>
                            <select name={`size_${i.id}`} className="input" defaultValue="">
                              <option value="">—</option>
                              {(i.products?.sizes ?? []).map((s) => <option key={s}>{s}</option>)}
                            </select>
                          </div>
                        )}
                        {itemMiss(i.id, "precio") && (
                          <div><label className="label">Precio</label><input name={`price_${i.id}`} inputMode="decimal" placeholder="$" className="input" /></div>
                        )}
                      </div>
                    ))}
                    {miss.some((m) => m.key === "precio") && (
                      <label className="flex items-center gap-2 text-sm text-gris">
                        <input type="checkbox" name="is_pr" className="h-4 w-4 accent-fucsia" /> Es PR (regalo de mercadeo, no lleva precio)
                      </label>
                    )}
                  </div>
                )}
                {has("piezas") && (
                  <p className="mt-2 text-sm text-gris">
                    Este pedido no tiene piezas. <Link href={`/pedidos/${o.id}`} className="text-fucsia underline">Agrégalas en el pedido</Link>.
                  </p>
                )}

                <div className="mt-3 flex justify-end">
                  <button className="btn-primary btn-sm">Guardar</button>
                </div>
              </ActionForm>
            );
          })}
        </div>
      )}
    </div>
  );
}
