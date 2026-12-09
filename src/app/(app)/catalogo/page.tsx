import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { kindLabel } from "@/lib/constants";
import { pct } from "@/lib/format";
import type { Product } from "@/lib/types";
import { Empty, PageHeader } from "@/components/ui";
import { ProductFields } from "@/components/ProductFields";
import { createProduct, togglePublic } from "./actions";
import { ActionForm } from "@/components/ActionForm";
import { cash } from "@/lib/cash";

export default async function CatalogoPage() {
  const supabase = await createClient();
  const [{ data: products }, { data: costs }, { data: drops }] = await Promise.all([
    supabase.from("products").select("*, drops(name)").order("active", { ascending: false }).order("name"),
    supabase.from("product_costs").select("*"),
    supabase.from("drops").select("id,name").order("created_at", { ascending: false }),
  ]);
  const costMap = new Map((costs ?? []).map((c) => [c.product_id, Number(c.unit_cost)]));
  const list = (products ?? []) as (Product & { drops: { name: string } | null })[];
  return (
    <div>
      <PageHeader
        title="Catálogo"
        subtitle="productos, receta de costos y lo que se ve en la tienda"
        action={<Link href="/tienda" target="_blank" className="btn-secondary">Ver tienda ↗</Link>}
      />
      <details className="card mb-6 p-5">
        <summary className="cursor-pointer font-medium text-fucsia">+ Nuevo producto</summary>
        <ActionForm action={createProduct} success="Producto creado" className="mt-4 space-y-4">
          <ProductFields drops={drops ?? []} />
          <button className="btn-primary">Crear producto</button>
        </ActionForm>
      </details>
      {list.length === 0 ? <Empty>Agrega tus productos (t-shirt regular, oversize, tank top, totes, carteras…).</Empty> : (
        <div className="card overflow-x-auto">
          <table className="table">
            <thead><tr><th></th><th>Producto</th><th>Drop</th><th className="text-right">Costo</th><th className="text-right">Precio</th><th className="text-right">Margen</th><th>Stock</th><th>Tienda</th></tr></thead>
            <tbody>
              {list.map((p) => {
                const cost = costMap.get(p.id) ?? 0;
                const margin = p.price ? (Number(p.price) - cost) / Number(p.price) : 0;
                return (
                  <tr key={p.id} className={p.active ? "" : "opacity-50"}>
                    <td className="w-12">{p.image_url ? <img src={p.image_url} alt="" className="h-10 w-10 rounded-lg object-cover" /> : <div className="h-10 w-10 rounded-lg bg-fucsia-50" />}</td>
                    <td><Link href={`/catalogo/${p.id}`} className="font-medium text-fucsia">{p.name}</Link><div className="text-xs text-gris">{kindLabel(p.kind)}{p.design ? ` · ${p.design}` : ""}</div></td>
                    <td className="text-gris">{p.drops?.name ?? "—"}</td>
                    <td className="text-right tabular-nums">{cost ? cash(cost) : <span className="text-amber-700">sin receta</span>}</td>
                    <td className="text-right tabular-nums">{cash(p.price)}</td>
                    <td className={`text-right tabular-nums ${margin < 0.4 ? "text-red-600" : "text-emerald-700"}`}>{cost ? pct(margin) : "—"}</td>
                    <td>{p.stock === null ? <span className="text-gris">a pedido</span> : p.stock}</td>
                    <td>
                      <ActionForm action={togglePublic.bind(null, p.id, !p.is_public)} success="Tienda actualizada">
                        <button className={`chip ${p.is_public ? "bg-lima-50 text-lima-700 ring-lima/40" : "bg-white text-gris ring-black/10"}`}>
                          {p.is_public ? "Visible" : "Oculto"}
                        </button>
                      </ActionForm>
                      {p.is_public && !p.cuanto_url && <div className="mt-1 text-[11px] text-amber-700">falta link Cuanto</div>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
