import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { COLLECTIONS, kindLabel } from "@/lib/constants";
import { pct } from "@/lib/format";
import type { Product, StockRow } from "@/lib/types";
import { Empty, PageHeader } from "@/components/ui";
import { ProductFields } from "@/components/ProductFields";
import { createProduct, togglePublic } from "./actions";
import { ActionForm } from "@/components/ActionForm";
import { StockChips, StockCountForm, sortedStock } from "@/components/StockCounts";
import { cash } from "@/lib/cash";
import { shortDate } from "@/lib/format";

type P = Product & { drops: { name: string } | null };

export default async function CatalogoPage() {
  const supabase = await createClient();
  const [{ data: products }, { data: costs }, { data: drops }, { data: stock }] = await Promise.all([
    supabase.from("products").select("*, drops(name)").order("name"),
    supabase.from("product_costs").select("*"),
    supabase.from("drops").select("id,name").order("created_at", { ascending: false }),
    supabase.from("product_stock").select("product_id, size, qty"),
  ]);
  const costMap = new Map((costs ?? []).map((c) => [c.product_id, Number(c.unit_cost)]));
  const stockMap = new Map<string, StockRow[]>();
  for (const r of (stock ?? []) as StockRow[]) stockMap.set(r.product_id, [...(stockMap.get(r.product_id) ?? []), r]);
  const all = (products ?? []) as P[];
  const active = all.filter((p) => p.active);
  const coleccion = active.filter((p) => p.line === "coleccion");
  const custom = active.filter((p) => p.line !== "coleccion");
  const inactive = all.filter((p) => !p.active);
  const grupos = [
    ...COLLECTIONS.map((c) => ({ key: c.key as string, label: c.label as string, items: coleccion.filter((p) => p.collection === c.key) })),
    { key: "sin", label: "Sin colección", items: coleccion.filter((p) => !COLLECTIONS.some((c) => c.key === p.collection)) },
  ].filter((g) => g.items.length > 0);
  const piezas = coleccion.reduce((s, p) => s + (p.stock ?? 0), 0);
  const agotadas = coleccion.reduce((s, p) => s + (stockMap.get(p.id) ?? []).filter((r) => r.qty <= 0).length, 0);

  const margin = (p: P) => {
    const cost = costMap.get(p.id) ?? 0;
    return { cost, m: p.price && cost ? (Number(p.price) - cost) / Number(p.price) : null };
  };
  const tiendaChip = (p: P) => (
    <ActionForm action={togglePublic.bind(null, p.id, !p.is_public)} success="Tienda actualizada">
      <button className={`chip ${p.is_public ? "bg-lima-50 text-lima-700 ring-lima/40" : "bg-white text-gris ring-black/10"}`}>
        {p.is_public ? "En tienda" : "Oculto"}
      </button>
    </ActionForm>
  );

  return (
    <div className="space-y-8">
      <PageHeader
        title="Productos"
        subtitle="la colección que tienes en stock y las bases para custom made"
        action={<Link href="/" target="_blank" className="btn-secondary">Ver tienda ↗</Link>}
      />

      {/* ---------- Colección ---------- */}
      <section>
        <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="h2">Colección entrehilos</h2>
            <p className="text-sm text-gris">
              Se hacen para tener en stock. Hay <strong className="text-tinta">{piezas}</strong> {piezas === 1 ? "pieza" : "piezas"}
              {agotadas > 0 && <> · <span className="text-red-600">{agotadas} {agotadas === 1 ? "talla agotada" : "tallas agotadas"}</span></>}
            </p>
          </div>
          <Link href="/pedidos/stock" className="btn-secondary btn-sm">+ Producir para stock</Link>
        </div>
        {coleccion.length === 0 ? <Empty>Todavía no hay productos de colección.</Empty> : (
          <div className="space-y-6">
          {grupos.map((g) => (
          <div key={g.key}>
            <h3 className="mb-2 font-serif text-lg italic lowercase text-tinta">{g.label} <span className="font-sans text-sm not-italic text-gris">· {g.items.reduce((s, p) => s + (p.stock ?? 0), 0)} piezas</span></h3>
          <div className="grid gap-3 md:grid-cols-2">
            {g.items.map((p) => {
              const rows = sortedStock(p.sizes ?? [], stockMap.get(p.id) ?? []);
              const { cost, m } = margin(p);
              return (
                <div key={p.id} className="card p-4">
                  <div className="flex items-start gap-3">
                    {p.image_url ? <img src={p.image_url} alt="" className="h-16 w-16 rounded-xl object-cover" /> : <div className="h-16 w-16 rounded-xl bg-fucsia-50" />}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <Link href={`/catalogo/${p.id}`} className="font-medium text-fucsia">{p.name}{p.preorder && <span className="chip ml-2 bg-lavanda-50 align-middle text-lavanda ring-lavanda/30">pre-order{p.preorder_date ? ` · ${shortDate(p.preorder_date)}` : ""}</span>}</Link>
                        <span className="text-2xl font-semibold tabular-nums leading-none">{p.stock ?? 0}</span>
                      </div>
                      <div className="text-xs text-gris">
                        {cash(p.price)}{cost ? <> · costo {cash(cost)} · margen {m !== null ? pct(m) : "—"}</> : <> · <span className="text-amber-700">sin receta</span></>}
                      </div>
                      <div className="mt-2"><StockChips rows={rows} /></div>
                    </div>
                  </div>
                  <div className="mt-3 flex items-center justify-between gap-2 border-t border-black/5 pt-3">
                    <details className="flex-1">
                      <summary className="cursor-pointer text-sm text-lavanda">Contar inventario</summary>
                      <div className="mt-3"><StockCountForm productId={p.id} rows={rows} /></div>
                    </details>
                    <div className="self-start">{tiendaChip(p)}</div>
                  </div>
                </div>
              );
            })}
          </div>
          </div>
          ))}
          </div>
        )}
      </section>

      {/* ---------- Custom made ---------- */}
      <section>
        <h2 className="h2">Custom made</h2>
        <p className="mb-3 text-sm text-gris">Pedidos únicos: se hacen cuando alguien los pide, en cualquier base. No llevan stock.</p>
        {custom.length === 0 ? <Empty>Agrega las bases que usas para custom (t-shirt, tank top, totes…).</Empty> : (
          <div className="card overflow-x-auto">
            <table className="table">
              <thead><tr><th>Base</th><th className="text-right">Precio</th><th className="text-right">Costo</th><th className="text-right">Margen</th><th>Tienda</th></tr></thead>
              <tbody>
                {custom.map((p) => {
                  const { cost, m } = margin(p);
                  return (
                    <tr key={p.id}>
                      <td><Link href={`/catalogo/${p.id}`} className="font-medium text-fucsia">{p.name}</Link><div className="text-xs text-gris">{kindLabel(p.kind)}{p.sizes?.length ? ` · ${p.sizes.join(", ")}` : ""}</div></td>
                      <td className="text-right tabular-nums">{cash(p.price)}</td>
                      <td className="text-right tabular-nums">{cost ? cash(cost) : <span className="text-amber-700">sin receta</span>}</td>
                      <td className={`text-right tabular-nums ${m !== null && m < 0.4 ? "text-red-600" : "text-emerald-700"}`}>{m !== null ? pct(m) : "—"}</td>
                      <td>{tiendaChip(p)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <details className="card p-5">
        <summary className="cursor-pointer font-medium text-fucsia">+ Nuevo producto</summary>
        <ActionForm action={createProduct} success="Producto creado" className="mt-4 space-y-4">
          <ProductFields drops={drops ?? []} />
          <button className="btn-primary">Crear producto</button>
        </ActionForm>
      </details>

      {inactive.length > 0 && (
        <details className="text-sm">
          <summary className="cursor-pointer text-gris">Inactivos ({inactive.length})</summary>
          <ul className="mt-2 space-y-1">
            {inactive.map((p) => <li key={p.id}><Link href={`/catalogo/${p.id}`} className="text-gris underline">{p.name}</Link></li>)}
          </ul>
        </details>
      )}
    </div>
  );
}
