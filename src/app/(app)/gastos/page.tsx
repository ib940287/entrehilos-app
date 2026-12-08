import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { EXPENSE_CATEGORIES } from "@/lib/constants";
import { money, shortDate, todayISO } from "@/lib/format";
import type { Expense } from "@/lib/types";
import { BarList, Empty, PageHeader, Stat } from "@/components/ui";
import { ExpenseForm } from "@/components/ExpenseForm";
import { RecurringExpenses, type Recurring } from "@/components/RecurringExpenses";
import { createExpense, deleteExpense, markReimbursed } from "./actions";
import { ActionForm } from "@/components/ActionForm";

export default async function GastosPage({ searchParams }: PageProps<"/gastos">) {
  const sp = await searchParams;
  const month = (sp.mes as string) ?? todayISO().slice(0, 7);
  const dropF = (sp.drop as string) ?? "";
  const catF = (sp.cat as string) ?? "";
  const supabase = await createClient();

  let q = supabase
    .from("expenses")
    .select("*, drops(name), products(name), materials(name), orders(number)")
    .order("date", { ascending: false });
  if (month !== "todo") {
    const [y, m] = month.split("-").map(Number);
    const end = new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 10);
    q = q.gte("date", `${month}-01`).lt("date", end);
  }
  if (dropF) q = q.eq("drop_id", dropF);
  if (catF) q = q.eq("category", catF);

  const [{ data }, { data: drops }, { data: products }, { data: materials }, { data: orders }, { data: team }, { data: pending }] = await Promise.all([
    q,
    supabase.from("drops").select("id,name").order("created_at", { ascending: false }),
    supabase.from("products").select("id,name").eq("active", true).order("name"),
    supabase.from("materials").select("id,name").order("name"),
    supabase.from("orders").select("id,number,customers(name)").order("number", { ascending: false }).limit(100),
    supabase.from("team_members").select("name").eq("role", "socio").eq("active", true).order("name"),
    supabase.from("expenses").select("id, paid_by, amount").eq("reimbursed", false).neq("paid_by", "EntreHilos"),
  ]);
  const thisMonth = todayISO().slice(0, 7);
  const [{ data: recRaw }, { data: recLogs }] = await Promise.all([
    supabase.from("recurring_expenses").select("*").eq("active", true).order("name"),
    supabase.from("expenses").select("recurring_id, date, quantity, amount").not("recurring_id", "is", null).order("date", { ascending: false }).limit(500),
  ]);
  const recurring: Recurring[] = (recRaw ?? []).map((r) => {
    const logs = (recLogs ?? []).filter((l) => l.recurring_id === r.id);
    return {
      ...r,
      amount: Number(r.amount),
      last: logs[0] ? { date: logs[0].date, quantity: logs[0].quantity === null ? null : Number(logs[0].quantity) } : null,
      monthTotal: logs.filter((l) => l.date.startsWith(thisMonth)).reduce((s, l) => s + Number(l.amount), 0),
    };
  });
  const list = (data ?? []) as Expense[];
  const total = list.reduce((s, e) => s + Number(e.amount), 0);
  const byCat = new Map<string, number>();
  list.forEach((e) => byCat.set(e.category, (byCat.get(e.category) ?? 0) + Number(e.amount)));
  const owed = new Map<string, { total: number; ids: string[] }>();
  (pending ?? []).forEach((e) => {
    const cur = owed.get(e.paid_by) ?? { total: 0, ids: [] };
    owed.set(e.paid_by, { total: cur.total + Number(e.amount), ids: [...cur.ids, e.id] });
  });
  const payers = ["EntreHilos", ...(team ?? []).map((t) => t.name)];
  const months = Array.from({ length: 12 }, (_, i) => {
    const d = new Date(); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() - i);
    return d.toISOString().slice(0, 7);
  });

  return (
    <div>
      <PageHeader title="Gastos" subtitle="todo lo que sale, a qué se asocia y quién lo pagó" />

      <details className="card mb-6 p-5" open={list.length === 0}>
        <summary className="cursor-pointer font-medium text-fucsia">+ Registrar gasto</summary>
        <div className="mt-4">
          <ExpenseForm
            action={createExpense}
            drops={drops ?? []}
            products={products ?? []}
            materials={materials ?? []}
            orders={(orders ?? []).map((o) => ({ id: o.id, name: `#${o.number} · ${(o.customers as unknown as { name: string } | null)?.name ?? ""}` }))}
            payers={payers}
            today={todayISO()}
          />
        </div>
      </details>

      <RecurringExpenses items={recurring} payers={payers} drops={drops ?? []} today={todayISO()} />

      {owed.size > 0 && (
        <section className="mb-6 rounded-2xl bg-lavanda-50 p-4 ring-1 ring-lavanda/20">
          <h2 className="mb-2 font-semibold text-lavanda">Reembolsos pendientes a socios</h2>
          <ul className="space-y-2">
            {[...owed.entries()].map(([who, v]) => (
              <li key={who} className="flex items-center justify-between gap-2 text-sm">
                <span>EntreHilos le debe a <strong>{who}</strong> {money(v.total)}</span>
                <ActionForm action={markReimbursed.bind(null, v.ids)} success="Marcado como devuelto"><button className="btn-secondary btn-sm">Marcar devuelto</button></ActionForm>
              </li>
            ))}
          </ul>
        </section>
      )}

      <form className="mb-4 flex flex-wrap gap-2">
        <select name="mes" defaultValue={month} className="input w-auto">
          <option value="todo">Todo</option>
          {months.map((m) => <option key={m} value={m}>{m}</option>)}
        </select>
        <select name="drop" defaultValue={dropF} className="input w-auto">
          <option value="">Todos los drops</option>
          {drops?.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
        </select>
        <select name="cat" defaultValue={catF} className="input w-auto">
          <option value="">Todas las categorías</option>
          {EXPENSE_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
        </select>
        <button className="btn-secondary">Filtrar</button>
      </form>

      <div className="mb-6 grid gap-4 md:grid-cols-3">
        <Stat label="Total del período" value={money(total)} hint={`${list.length} gastos`} tone="fucsia" />
        <div className="card p-4 md:col-span-2">
          <div className="label mb-2">Por categoría</div>
          <BarList rows={[...byCat.entries()].sort((a, b) => b[1] - a[1]).map(([label, value]) => ({ label, value }))} format={(n) => money(n)} />
        </div>
      </div>

      {list.length === 0 ? <Empty>No hay gastos en este período.</Empty> : (
        <div className="card overflow-x-auto">
          <table className="table">
            <thead><tr><th>Fecha</th><th>Concepto</th><th>Categoría</th><th>Asociado a</th><th>Pagó</th><th className="text-right">Monto</th><th></th></tr></thead>
            <tbody>
              {list.map((e) => (
                <tr key={e.id}>
                  <td className="whitespace-nowrap">{shortDate(e.date)}</td>
                  <td>{e.concept}{e.supplier && <div className="text-xs text-gris">{e.supplier}{e.quantity ? ` · ${Number(e.quantity)} uds` : ""}</div>}</td>
                  <td className="text-gris">{e.category}</td>
                  <td className="text-gris">
                    {e.scope === "general" ? "General" : e.scope === "drop" ? e.drops?.name : e.scope === "producto" ? e.products?.name : e.scope === "insumo" ? e.materials?.name : e.orders ? `Pedido #${e.orders.number}` : "—"}
                    {e.scope !== "drop" && e.drops?.name && e.scope !== "general" ? ` · ${e.drops.name}` : e.scope === "general" && e.drops?.name ? ` · ${e.drops.name}` : ""}
                  </td>
                  <td>{e.paid_by}{e.paid_by !== "EntreHilos" && <div className={`text-xs ${e.reimbursed ? "text-emerald-700" : "text-lavanda"}`}>{e.reimbursed ? "devuelto" : "por devolver"}</div>}</td>
                  <td className="text-right tabular-nums">{money(e.amount)}</td>
                  <td className="whitespace-nowrap text-right">
                    {e.receipt_url && <Link href={`/gastos/recibo/${e.id}`} target="_blank" className="mr-2 text-xs text-fucsia">recibo</Link>}
                    <ActionForm action={deleteExpense.bind(null, e.id)} success="Gasto borrado" confirm="¿Borrar este gasto?" className="inline"><button className="text-xs text-gris hover:text-red-600">borrar</button></ActionForm>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
