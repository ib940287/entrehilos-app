import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ORDER_SELECT, itemTitle, orderStage, orderTotal } from "@/lib/orders";
import { stageLabel } from "@/lib/constants";
import { shortDate, orderNo } from "@/lib/format";
import type { Order } from "@/lib/types";
import { PaymentChip } from "@/components/ui";
import { saveCustomer } from "../actions";
import { ActionForm } from "@/components/ActionForm";
import { cash } from "@/lib/cash";

export default async function ClientePage({ params }: PageProps<"/clientes/[id]">) {
  const { id } = await params;
  const supabase = await createClient();
  const [{ data: c }, { data: ordersRaw }] = await Promise.all([
    supabase.from("customers").select("*").eq("id", id).maybeSingle(),
    supabase.from("orders").select(ORDER_SELECT).eq("customer_id", id).order("order_date", { ascending: false }),
  ]);
  if (!c) notFound();
  const orders = (ordersRaw ?? []) as Order[];
  const total = orders.reduce((s, o) => s + orderTotal(o), 0);
  return (
    <div className="space-y-6">
      <Link href="/clientes" className="text-sm text-gris">← Clientes</Link>
      <h1 className="h1">{c.name}</h1>
      <p className="text-sm text-gris">{orders.length} pedidos · {cash(total)} en total</p>
      <div className="grid gap-6 md:grid-cols-3">
        <ActionForm action={saveCustomer.bind(null, id)} success="Clienta actualizada" className="card grid gap-2 p-5 md:col-span-1">
          <label className="label">Nombre</label><input name="name" defaultValue={c.name} className="input" />
          <label className="label">Teléfono</label><input name="phone" defaultValue={c.phone ?? ""} className="input" />
          <label className="label">Email</label><input name="email" type="email" defaultValue={c.email ?? ""} className="input" />
          <label className="label">Instagram</label><input name="instagram" defaultValue={c.instagram ?? ""} className="input" />
          <label className="label">Dirección</label><input name="address" defaultValue={c.address ?? ""} className="input" />
          <label className="label">Notas</label><textarea name="notes" defaultValue={c.notes ?? ""} className="input" rows={3} />
          <button className="btn-primary mt-2">Guardar</button>
        </ActionForm>
        <div className="card overflow-x-auto md:col-span-2">
          <table className="table">
            <thead><tr><th>#</th><th>Fecha</th><th>Piezas</th><th>Etapa</th><th>Pago</th><th className="text-right">Total</th></tr></thead>
            <tbody>
              {orders.map((o) => (
                <tr key={o.id}>
                  <td><Link className="text-fucsia" href={`/pedidos/${o.id}`}>#{orderNo(o.number)}</Link></td>
                  <td>{shortDate(o.order_date)}</td>
                  <td className="text-gris">{(o.order_items ?? []).map(itemTitle).join(", ")}</td>
                  <td>{stageLabel(orderStage(o))}</td>
                  <td><PaymentChip status={o.payment_status} /></td>
                  <td className="text-right">{cash(orderTotal(o))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
