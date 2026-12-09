import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ORDER_SELECT } from "@/lib/orders";
import { groupSum, salesSummary } from "@/lib/finance";
import { money, pct } from "@/lib/format";
import type { Drop, Order } from "@/lib/types";
import { BarList, Stat } from "@/components/ui";
import { saveDrop } from "../actions";
import { DropFields } from "@/components/DropFields";
import { ActionForm } from "@/components/ActionForm";
import { cash } from "@/lib/cash";

export default async function DropPage({ params }: PageProps<"/drops/[id]">) {
  const { id } = await params;
  const supabase = await createClient();
  const [{ data: d }, { data: ordersRaw }, { data: expenses }] = await Promise.all([
    supabase.from("drops").select("*").eq("id", id).maybeSingle(),
    supabase.from("orders").select(ORDER_SELECT).eq("drop_id", id),
    supabase.from("expenses").select("category, amount").eq("drop_id", id),
  ]);
  if (!d) notFound();
  const drop = d as Drop;
  const orders = (ordersRaw ?? []) as Order[];
  const s = salesSummary(orders);
  const exp = (expenses ?? []).reduce((a, e) => a + Number(e.amount), 0);
  const items = orders.flatMap((o) => o.order_items ?? []);
  const byDesign = groupSum(items, (i) => i.design || i.products?.name || "sin diseño", (i) => i.qty);
  const bySize = groupSum(items, (i) => i.size || "sin talla", (i) => i.qty);
  const byCat = groupSum(expenses ?? [], (e) => e.category, (e) => Number(e.amount));

  return (
    <div className="space-y-6">
      <Link href="/drops" className="text-sm text-gris">← Drops</Link>
      <h1 className="h1">{drop.name}</h1>
      <div className="grid gap-3 md:grid-cols-4">
        <Stat label="Ventas" value={cash(s.revenue)} hint={`${s.units} piezas · ${orders.length} pedidos`} tone="fucsia" />
        <Stat label="Gastos del drop" value={cash(exp)} hint="registrados en Gastos" />
        <Stat label="Resultado (caja)" value={cash(s.revenue - exp)} hint={s.revenue ? `margen ${pct((s.revenue - exp) / s.revenue)}` : undefined} tone="lima" />
        <Stat label="Por cobrar" value={cash(s.receivable)} tone="lavanda" />
      </div>
      <p className="text-xs text-gris">
        Costo de receta de lo vendido: {cash(s.cogs)} (ganancia bruta {cash(s.gross)}). &quot;Resultado (caja)&quot; usa lo que realmente se gastó; si sobra inventario, el costo de receta es la mejor referencia.
      </p>
      <div className="grid gap-4 md:grid-cols-3">
        <div className="card p-5"><h2 className="label mb-3">Piezas por diseño</h2><BarList rows={byDesign} format={(n) => `${n}`} /></div>
        <div className="card p-5"><h2 className="label mb-3">Piezas por talla</h2><BarList rows={bySize} format={(n) => `${n}`} /></div>
        <div className="card p-5"><h2 className="label mb-3">Gastos por categoría</h2><BarList rows={byCat} format={(n) => money(n)} /></div>
      </div>
      <div className="flex gap-2">
        <Link href={`/pedidos?vista=lista&drop=${id}`} className="btn-secondary">Ver pedidos</Link>
        <Link href={`/gastos?mes=todo&drop=${id}`} className="btn-secondary">Ver gastos</Link>
        <Link href={`/simulador?drop=${id}`} className="btn-secondary">Simular</Link>
      </div>
      <details className="card p-5">
        <summary className="cursor-pointer font-medium">Editar drop</summary>
        <ActionForm action={saveDrop.bind(null, id)} success="Drop actualizado" className="mt-4 grid gap-2 md:grid-cols-4">
          <DropFields d={drop} />
          <button className="btn-primary md:w-fit">Guardar</button>
        </ActionForm>
      </details>
    </div>
  );
}
