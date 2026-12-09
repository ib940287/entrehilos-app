import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { shortDate } from "@/lib/format";
import { Empty, PageHeader } from "@/components/ui";
import { saveCustomer } from "./actions";
import { ActionForm } from "@/components/ActionForm";
import { cash } from "@/lib/cash";

export default async function ClientesPage({ searchParams }: PageProps<"/clientes">) {
  const { q } = await searchParams;
  const supabase = await createClient();
  let query = supabase.from("customers").select("*, orders(order_date, payment_status, order_items(qty, unit_price))").order("name");
  if (q) query = query.ilike("name", `%${q}%`);
  const { data } = await query;
  const rows = (data ?? []).map((c) => {
    const orders = (c.orders ?? []) as { order_date: string; order_items: { qty: number; unit_price: number }[] }[];
    const total = orders.reduce((s, o) => s + o.order_items.reduce((a, i) => a + i.qty * Number(i.unit_price), 0), 0);
    const last = orders.map((o) => o.order_date).sort().at(-1);
    return { ...c, count: orders.length, total, last };
  });
  return (
    <div>
      <PageHeader title="Clientes" subtitle="quién compra, cuánto y cada cuánto" />
      <div className="mb-4 flex flex-wrap gap-2">
        <form className="flex flex-1 gap-2">
          <input name="q" defaultValue={q as string} placeholder="Buscar por nombre" className="input max-w-xs" />
          <button className="btn-secondary">Buscar</button>
        </form>
        <details>
          <summary className="btn-primary list-none cursor-pointer">+ Cliente</summary>
          <ActionForm action={saveCustomer.bind(null, null)} success="Clienta agregada" resetOnSuccess className="card mt-2 grid gap-2 p-4 md:w-96">
            <input name="name" required placeholder="Nombre" className="input" />
            <input name="phone" placeholder="Teléfono" className="input" />
            <input name="instagram" placeholder="@instagram" className="input" />
            <input name="address" placeholder="Dirección" className="input" />
            <button className="btn-primary">Guardar</button>
          </ActionForm>
        </details>
      </div>
      {rows.length === 0 ? <Empty>No hay clientes todavía.</Empty> : (
        <div className="card overflow-x-auto">
          <table className="table">
            <thead><tr><th>Nombre</th><th>Contacto</th><th className="text-right">Pedidos</th><th className="text-right">Total comprado</th><th>Último pedido</th></tr></thead>
            <tbody>
              {rows.map((c) => (
                <tr key={c.id}>
                  <td><Link href={`/clientes/${c.id}`} className="font-medium text-fucsia">{c.name}</Link>{c.count > 1 && <span className="chip ml-2 bg-lima-50 text-lima-700 ring-lima/40">recurrente</span>}</td>
                  <td className="text-gris">{[c.phone, c.instagram].filter(Boolean).join(" · ") || "—"}</td>
                  <td className="text-right tabular-nums">{c.count}</td>
                  <td className="text-right tabular-nums">{cash(c.total)}</td>
                  <td>{shortDate(c.last)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
