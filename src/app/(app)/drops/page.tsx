import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { ORDER_SELECT } from "@/lib/orders";
import { salesSummary } from "@/lib/finance";
import { shortDate } from "@/lib/format";
import type { Drop, Order } from "@/lib/types";
import { DropFields } from "@/components/DropFields";
import { Empty, PageHeader } from "@/components/ui";
import { saveDrop } from "./actions";
import { ActionForm } from "@/components/ActionForm";
import { cash } from "@/lib/cash";

export default async function DropsPage() {
  const supabase = await createClient();
  const [{ data: drops }, { data: orders }, { data: expenses }] = await Promise.all([
    supabase.from("drops").select("*").order("created_at", { ascending: false }),
    supabase.from("orders").select(ORDER_SELECT).not("drop_id", "is", null),
    supabase.from("expenses").select("drop_id, amount").not("drop_id", "is", null),
  ]);
  return (
    <div>
      <PageHeader title="Drops" subtitle="cada colección con sus números" />
      <details className="card mb-6 p-5">
        <summary className="cursor-pointer font-medium text-fucsia">+ Nuevo drop</summary>
        <ActionForm action={saveDrop.bind(null, null)} success="Drop creado" resetOnSuccess className="mt-4 grid gap-2 md:grid-cols-4">
          <DropFields />
          <button className="btn-primary md:w-fit">Crear</button>
        </ActionForm>
      </details>
      {!drops?.length ? <Empty>Crea tu primer drop.</Empty> : (
        <div className="grid gap-4 md:grid-cols-2">
          {(drops as Drop[]).map((d) => {
            const s = salesSummary(((orders ?? []) as Order[]).filter((o) => o.drop_id === d.id));
            const exp = (expenses ?? []).filter((e) => e.drop_id === d.id).reduce((a, e) => a + Number(e.amount), 0);
            return (
              <Link key={d.id} href={`/drops/${d.id}`} className="card block p-5 hover:ring-fucsia/40">
                <div className="flex items-baseline justify-between">
                  <h2 className="h2">{d.name}</h2>
                  <span className="text-xs uppercase text-gris">{d.status}</span>
                </div>
                <p className="text-xs text-gris">{shortDate(d.start_date)} – {shortDate(d.end_date)}</p>
                <div className="mt-4 grid grid-cols-3 gap-2 text-sm">
                  <div><div className="label">Ventas</div>{cash(s.revenue)}</div>
                  <div><div className="label">Gastos</div>{cash(exp)}</div>
                  <div><div className="label">Resultado</div><span className={s.revenue - exp >= 0 ? "text-emerald-700" : "text-red-600"}>{cash(s.revenue - exp)}</span></div>
                </div>
                {d.goal_units ? (
                  <div className="mt-3">
                    <div className="h-2 rounded-full bg-black/5"><div className="h-2 rounded-full bg-lima" style={{ width: `${Math.min(100, (s.units / d.goal_units) * 100)}%` }} /></div>
                    <div className="mt-1 text-xs text-gris">{s.units} de {d.goal_units} piezas</div>
                  </div>
                ) : null}
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
