import Link from "next/link";
import { ProductOptions } from "@/components/ProductOptions";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ORDER_SELECT, itemTitle, orderBalance, orderCost, orderStage, orderTotal, isDone } from "@/lib/orders";
import { STAGES, SIZES, stageLabel } from "@/lib/constants";
import { dueLabel, money, priorityOf, shortDate, orderNo } from "@/lib/format";
import type { Order } from "@/lib/types";
import { OrderFields } from "@/components/OrderFields";
import { PaymentChip, PriorityChip } from "@/components/ui";
import { confirmShopPayment, addItem, checkCardPayments, deleteItem, deleteOrder, markPaid, sendInvoice, updateItem, updateOrder } from "../actions";
import { headers } from "next/headers";
import { siteOrigin } from "@/lib/site";
import { PayLink } from "@/components/PayLink";
import { ActionForm } from "@/components/ActionForm";
import { cash } from "@/lib/cash";

export default async function PedidoPage({ params }: PageProps<"/pedidos/[id]">) {
  const { id } = await params;
  const supabase = await createClient();
  const [{ data }, { data: customers }, { data: drops }, { data: products }, { data: team }, { data: payments }] = await Promise.all([
    supabase.from("orders").select(ORDER_SELECT).eq("id", id).maybeSingle(),
    supabase.from("customers").select("id,name").order("name"),
    supabase.from("drops").select("id,name").order("created_at", { ascending: false }),
    supabase.from("products").select("id,name,price,line").eq("active", true).order("name"),
    supabase.from("team_members").select("id,name").eq("active", true).order("name"),
    supabase.from("payments").select("id, provider, amount, status, created_at, paid_at, card_brand, masked_card, reference, rejection_reason").eq("order_id", id).order("created_at", { ascending: false }),
  ]);
  if (!data) notFound();
  const o = data as Order;
  const total = orderTotal(o);
  const cost = orderCost(o);
  const done = isDone(o);
  const payUrl = o.pay_token ? `${siteOrigin(await headers())}/pagar/${o.pay_token}` : null;
  const trackUrl = o.pay_token ? `${siteOrigin(await headers())}/pedido/${o.pay_token}` : null;
  const manualPending = (payments ?? []).find((p) => (p.provider === "yappy" || p.provider === "ach") && p.status === "pendiente") ?? null;
  const manualDone = (payments ?? []).find((p) => (p.provider === "yappy" || p.provider === "ach") && p.status === "pagado") ?? null;
  const cardPayments = (payments ?? []).filter((p) => p.provider !== "yappy" && p.provider !== "ach").filter((p) => p.status !== "pendiente" || !(payments ?? []).some((q) => q.status === "pagado")).slice(0, 6);
  const items = [...(o.order_items ?? [])].sort((a, b) => a.created_at.localeCompare(b.created_at));

  return (
    <div className="space-y-6">
      <div>
        <Link href="/pedidos" className="text-sm text-gris">← Pedidos</Link>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <h1 className="h1">#{orderNo(o.number)} · {o.for_stock ? <span className="text-lavanda">Producción para stock</span> : o.customers?.name ?? "Sin cliente"}</h1>
          <PriorityChip p={priorityOf(o.due_date, o.urgent, done)} text={done ? "Entregado" : dueLabel(o.due_date)} />
          {!o.for_stock && <PaymentChip status={o.payment_status} />}
          {o.urgent && <span className="chip bg-fucsia text-white ring-fucsia">Urgente</span>}
        </div>
        <p className="mt-1 text-sm text-gris">
          {o.for_stock
            ? <>Creada el {shortDate(o.order_date)} · costo estimado {cash(cost)} · Etapa: {stageLabel(orderStage(o))} · al terminar se suma al stock</>
            : <>Pedido el {shortDate(o.order_date)} · {o.channel ?? "—"} · {o.drops?.name ?? "Custom"} · Etapa: {stageLabel(orderStage(o))}</>}
          {o.customers && <> · <Link className="underline" href={`/clientes/${o.customers.id}`}>ver cliente</Link></>}
        </p>
      </div>

      {!o.for_stock && (
        <>
      <div className="grid gap-3 sm:grid-cols-4">
        <div className="card p-4"><div className="label">Total</div><div className="text-xl font-bold">{cash(total)}</div></div>
        <div className="card p-4"><div className="label">Cobrado</div><div className="text-xl font-bold">{cash(o.payment_status === "pagado" ? total : o.amount_paid)}</div></div>
        <div className="card p-4"><div className="label">Por cobrar</div><div className={`text-xl font-bold ${orderBalance(o) ? "text-red-600" : ""}`}>{cash(orderBalance(o))}</div></div>
        <div className="card p-4"><div className="label">Ganancia estimada</div><div className="text-xl font-bold">{cost ? cash(total - cost) : "—"}</div><div className="text-xs text-gris">{cost ? <>costo {cash(cost)}</> : "sin receta de costo"}</div></div>
      </div>
      {manualPending && (
        <section className="card overflow-hidden p-0 ring-2 ring-lima">
          <div className="flex flex-wrap items-center gap-4 bg-lima-50 px-5 py-4">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-lima text-2xl">⏳</span>
            <div className="min-w-0 flex-1">
              <p className="font-serif text-xl font-bold leading-tight">Pago por confirmar · {manualPending.provider === "yappy" ? "Yappy" : "Transferencia ACH"}</p>
              <p className="text-sm text-gris">
                Revisa que llegó <strong className="text-tinta">{cash(manualPending.amount)}</strong> con el concepto <strong className="text-tinta">pedido #{orderNo(o.number)}</strong>. Hasta confirmarlo, el pedido no entra al taller ni se descuenta del inventario.
              </p>
            </div>
            <ActionForm
              action={confirmShopPayment.bind(null, o.id)}
              success="Pago confirmado"
              confirm={`¿Confirmas que llegó el pago de ${money(Number(manualPending.amount))} por ${manualPending.provider === "yappy" ? "Yappy" : "transferencia"}? Se descuenta el inventario y le llega la factura a la clienta.`}
            >
              <button className="btn-primary px-5 py-2.5 text-base">✓ Confirmar pago</button>
            </ActionForm>
          </div>
          <p className="px-5 py-3 text-xs text-gris">
            Al confirmar: las piezas de la colección con stock pasan a <b>Listo para empacar</b> (y salen del inventario), las custom, pre-order o agotadas pasan a <b>En bordado</b>, y a la clienta le llega el correo de pago confirmado con su factura. Si nunca pagó, puedes eliminar el pedido abajo.
          </p>
        </section>
      )}
      {manualDone && (
        <p className="text-sm text-gris">✓ Pago por {manualDone.provider === "yappy" ? "Yappy" : "transferencia ACH"} confirmado el {shortDate((manualDone.paid_at ?? manualDone.created_at).slice(0, 10))}.</p>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {!manualPending && o.payment_status !== "pagado" && o.payment_status !== "cortesia" && (
          <ActionForm action={markPaid.bind(null, o.id)} success="Pedido marcado como pagado"><button className="btn-secondary">✓ Marcar pagado completo</button></ActionForm>
        )}
        <a href={`/pedidos/${o.id}/factura`} target="_blank" rel="noreferrer" className="btn-secondary">Ver factura PDF</a>
        <ActionForm
          action={sendInvoice.bind(null, o.id)}
          success={`Factura enviada a ${o.customers?.email ?? "la clienta"}`}
          confirm={o.customers?.email ? `¿Enviar la factura a ${o.customers.email}?` : undefined}
        >
          <button className="btn-primary" disabled={!o.customers?.email} title={o.customers?.email ? undefined : "La clienta no tiene email"}>
            Enviar factura
          </button>
        </ActionForm>
        <span className="text-xs text-gris">
          {!o.customers?.email
            ? "Agrega el email de la clienta para poder enviarla."
            : o.invoice_sent_at
              ? `Enviada el ${shortDate(o.invoice_sent_at.slice(0, 10))}`
              : null}
        </span>
      </div>

      {trackUrl && (
        <section className="card p-5">
          <h2 className="h2">Seguimiento</h2>
          <p className="mb-2 mt-1 text-sm text-gris">La clienta ve en qué etapa va su pedido (se actualiza solo al mover las piezas). También lo encuentra en la tienda con el #{orderNo(o.number)} y su correo o celular.</p>
          <PayLink
            url={trackUrl}
            phone={o.customers?.phone ?? null}
            text={`Hola ${o.customers?.name.split(" ")[0] ?? ""}! Aquí puedes seguir tu pedido #${orderNo(o.number)} de entrehilos:`}
          />
        </section>
      )}

      {(payUrl && !manualPending && orderBalance(o) > 0 || cardPayments.length > 0) && (
        <section className="card p-5">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="h2">Cobro con tarjeta</h2>
            {cardPayments.some((p) => p.status === "pendiente") && (
              <ActionForm action={checkCardPayments.bind(null, o.id)} success="Pagos revisados con CuboPago">
                <button className="btn-ghost btn-sm">↻ Revisar pagos</button>
              </ActionForm>
            )}
          </div>
          {payUrl && !manualPending && orderBalance(o) > 0 && (
            <>
              <p className="mb-2 text-sm text-gris">
                Mándale este link a la clienta. Paga {cash(orderBalance(o))} con tarjeta en la página segura de CuboPago y el pedido queda pagado solo (pasa a En bordado y se le envía la factura).
              </p>
              <PayLink
                url={payUrl}
                phone={o.customers?.phone ?? null}
                text={`Hola ${o.customers?.name.split(" ")[0] ?? ""}! Aquí puedes pagar tu pedido #${orderNo(o.number)} de entrehilos con tarjeta:`}
              />
            </>
          )}
          {cardPayments.length > 0 && (
            <ul className="mt-4 divide-y divide-black/5 text-sm">
              {cardPayments.map((p) => (
                <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <span>
                    {shortDate((p.paid_at ?? p.created_at).slice(0, 10))} · {cash(p.amount)}
                    {p.masked_card && <span className="text-gris"> · {p.card_brand ?? "tarjeta"} {p.masked_card.slice(-4)}</span>}
                    {p.reference && <span className="text-gris"> · ref {p.reference}</span>}
                    {p.rejection_reason && <span className="block text-xs text-red-600">{p.rejection_reason}</span>}
                  </span>
                  <span className={`chip ${p.status === "pagado" ? "bg-emerald-50 text-emerald-700 ring-emerald-200" : p.status === "rechazado" ? "bg-red-50 text-red-700 ring-red-200" : "bg-amber-50 text-amber-800 ring-amber-200"}`}>
                    {p.status === "pagado" ? "Pagado" : p.status === "rechazado" ? "No se completó" : "Abierto, sin pagar"}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
        </>
      )}

      <section className="card p-5">
        <h2 className="h2 mb-4">Piezas</h2>
        <div className="space-y-3">
          {items.map((i) => (
            <ActionForm
              key={i.id}
              action={updateItem.bind(null, i.id)}
              success="Pieza actualizada"
              alt={{ delete: { action: deleteItem.bind(null, i.id, o.id), success: "Pieza eliminada", confirm: "¿Eliminar esta pieza del pedido?" } }}
              className={`grid grid-cols-2 gap-2 rounded-xl p-3 md:grid-cols-12 ${i.blocked ? "bg-red-50" : "bg-black/[.03]"}`}>
              <div className="col-span-2 md:col-span-12 flex items-center justify-between">
                <strong>{itemTitle(i)}</strong>
                <span className="text-xs text-gris">costo {i.unit_cost != null ? cash(i.unit_cost) : "—"}</span>
              </div>
              <div className="md:col-span-2">
                <label className="label">Etapa</label>
                <select name="stage" defaultValue={i.stage} className="input">
                  {STAGES.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
                </select>
              </div>
              <div className="md:col-span-3"><label className="label">Diseño / detalle</label><input name="design" defaultValue={i.design ?? ""} className="input" /></div>
              <div className="md:col-span-2"><label className="label">Talla</label><input name="size" list="sizes" defaultValue={i.size ?? ""} className="input" /></div>
              <div className="md:col-span-1"><label className="label">Cant.</label><input name="qty" type="number" min={1} defaultValue={i.qty} className="input" /></div>
              <div className="md:col-span-1"><label className="label">Precio</label><input name="unit_price" inputMode="decimal" defaultValue={i.unit_price} className="input" /></div>
              <div className="md:col-span-3">
                <label className="label">Asignada a</label>
                <select name="assigned_to" defaultValue={i.assigned_to ?? ""} className="input">
                  <option value="">—</option>
                  {team?.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                </select>
              </div>
              <label className="col-span-2 flex items-center gap-2 text-sm md:col-span-3">
                <input type="checkbox" name="blocked" defaultChecked={i.blocked} className="h-4 w-4 accent-red-600" /> Bloqueada
              </label>
              <div className="col-span-2 md:col-span-9"><input name="blocked_reason" defaultValue={i.blocked_reason ?? ""} placeholder="Motivo (falta material, esperando diseño...)" className="input" /></div>
              <div className="col-span-2 md:col-span-12"><input name="notes" defaultValue={i.notes ?? ""} placeholder="Notas de la pieza" className="input" /></div>
              <div className="col-span-2 flex justify-between md:col-span-12">
                <button name="intent" value="delete" className="btn-ghost btn-sm text-red-600">Eliminar pieza</button>
                <button className="btn-secondary btn-sm">Guardar pieza</button>
              </div>
            </ActionForm>
          ))}
        </div>
        <datalist id="sizes">{SIZES.map((s) => <option key={s} value={s} />)}</datalist>

        <details className="mt-4">
          <summary className="cursor-pointer text-sm text-fucsia">+ Agregar pieza</summary>
          <ActionForm action={addItem.bind(null, o.id)} success="Pieza agregada" resetOnSuccess className="mt-3 grid grid-cols-2 gap-2 md:grid-cols-6">
            <select name="product_id" className="input col-span-2">
              <option value="">Producto…</option>
              <ProductOptions products={products ?? []} label={(p) => `${p.name} · ${money(p.price)}`} />
            </select>
            <input name="design" placeholder="Diseño" className="input" />
            <input name="size" list="sizes" placeholder="Talla" className="input" />
            <input name="qty" type="number" min={1} defaultValue={1} className="input" />
            <input name="unit_price" inputMode="decimal" placeholder="Precio" className="input" />
            <select name="assigned_to" className="input col-span-2">
              <option value="">Asignar a…</option>
              {team?.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
            <button className="btn-primary col-span-2 md:col-span-1">Agregar</button>
          </ActionForm>
        </details>
      </section>

      {!o.for_stock && (
      <section className="card p-5">
        <h2 className="h2 mb-4">Datos del pedido</h2>
        <ActionForm action={updateOrder.bind(null, o.id)} success="Pedido actualizado" className="space-y-4">
          <OrderFields order={o} customers={customers ?? []} drops={drops ?? []} />
          <button className="btn-primary">Guardar cambios</button>
        </ActionForm>
      </section>
      )}

      <ActionForm action={deleteOrder.bind(null, o.id)} success="Pedido eliminado" confirm="¿Eliminar este pedido completo? No se puede deshacer." className="text-right">
        <button className="btn-ghost btn-sm text-red-600">Eliminar pedido</button>
      </ActionForm>
    </div>
  );
}
