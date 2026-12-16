import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { money, pct } from "@/lib/format";
import type { Product } from "@/lib/types";
import { ProductFields } from "@/components/ProductFields";
import { ProductPhotos } from "@/components/ProductPhotos";
import { addRecipeLine, copyRecipe, deleteProduct, removeRecipeLine, updateProduct } from "../actions";
import { ActionForm } from "@/components/ActionForm";
import { cash } from "@/lib/cash";
import { lineLabel } from "@/lib/constants";
import { isSizeVariant } from "@/lib/variants";
import type { StockRow } from "@/lib/types";
import { StockChips, StockCountForm, sortedStock } from "@/components/StockCounts";

export default async function ProductoPage({ params }: PageProps<"/catalogo/[id]">) {
  const { id } = await params;
  const supabase = await createClient();
  const [{ data: p }, { data: recipe }, { data: materials }, { data: drops }, { data: others }] = await Promise.all([
    supabase.from("products").select("*").eq("id", id).maybeSingle(),
    supabase.from("product_materials").select("qty, materials(id,name,unit,unit_cost)").eq("product_id", id),
    supabase.from("materials").select("id,name,unit,unit_cost").order("name"),
    supabase.from("drops").select("id,name").order("created_at", { ascending: false }),
    supabase.from("products").select("id,name").neq("id", id).order("name"),
  ]);
  const { data: stock } = await supabase.from("product_stock").select("product_id, size, qty").eq("product_id", id);
  if (!p) notFound();
  const product = p as Product;
  const lines = (recipe ?? []).map((r) => ({ qty: Number(r.qty), m: r.materials as unknown as { id: string; name: string; unit: string; unit_cost: number } }));
  const matCost = lines.reduce((s, l) => s + l.qty * Number(l.m.unit_cost), 0);
  const unitCost = matCost + Number(product.labor_cost);
  const margin = Number(product.price) - unitCost;
  const stockRows = sortedStock(product.sizes ?? [], (stock ?? []) as StockRow[]);

  return (
    <div className="space-y-6">
      <Link href="/catalogo" className="text-sm text-gris">← Productos</Link>
      <div className="flex flex-wrap items-center gap-4">
        {product.image_url && <img src={product.image_url} alt="" className="h-20 w-20 rounded-2xl object-cover" />}
        <div>
          <div className="text-xs font-medium uppercase tracking-wide text-lavanda">{lineLabel(product.line)}</div>
          <h1 className="h1">{product.name}</h1>
          <p className="text-sm text-gris">Costo {cash(unitCost)} · Precio {cash(product.price)} · Ganancia {cash(margin)} ({product.price ? pct(margin / Number(product.price)) : "—"})</p>
        </div>
      </div>

      <section id="fotos" className="card scroll-mt-20 p-5">
        <h2 className="h2 mb-3">Fotos</h2>
        <ProductPhotos productId={id} main={product.image_url} gallery={product.gallery ?? []} colors={(product.sizes ?? []).filter((s) => !isSizeVariant(s))} colorPhotos={product.variant_photos ?? {}} />
      </section>

      {product.line === "coleccion" && (
        <section className="card p-5">
          <h2 className="h2">Inventario por talla</h2>
          <p className="mb-3 text-sm text-gris">Baja sola al entregar una venta y sube al terminar una producción para stock. Si cuentas las piezas, corrige aquí.</p>
          <div className="mb-4"><StockChips rows={stockRows} /></div>
          <StockCountForm productId={id} rows={stockRows} />
        </section>
      )}

      <section className="card p-5">
        <h2 className="h2">Receta de costos</h2>
        <p className="mb-4 text-sm text-gris">Lo que lleva una pieza. El costo se actualiza solo cuando cambia el precio de un insumo.</p>
        <table className="table">
          <thead><tr><th>Insumo</th><th className="text-right">Cantidad</th><th className="text-right">Costo unit.</th><th className="text-right">Subtotal</th><th></th></tr></thead>
          <tbody>
            {lines.map((l) => (
              <tr key={l.m.id}>
                <td>{l.m.name}</td>
                <td className="text-right">{l.qty} {l.m.unit}</td>
                <td className="text-right">{cash(l.m.unit_cost, 3)}</td>
                <td className="text-right">{cash(l.qty * Number(l.m.unit_cost))}</td>
                <td className="text-right"><ActionForm action={removeRecipeLine.bind(null, id, l.m.id)} success="Insumo quitado de la receta"><button className="text-xs text-red-600">quitar</button></ActionForm></td>
              </tr>
            ))}
            <tr><td>Mano de obra</td><td /><td /><td className="text-right">{cash(product.labor_cost)}</td><td /></tr>
            <tr className="font-semibold"><td>Costo por pieza</td><td /><td /><td className="text-right">{cash(unitCost)}</td><td /></tr>
          </tbody>
        </table>
        <ActionForm action={addRecipeLine.bind(null, id)} success="Receta actualizada" resetOnSuccess className="mt-4 flex flex-wrap gap-2">
          <select name="material_id" className="input w-auto flex-1" required>
            <option value="">Agregar insumo…</option>
            {materials?.map((m) => <option key={m.id} value={m.id}>{m.name} ({money(m.unit_cost, 3)}/{m.unit})</option>)}
          </select>
          <input name="qty" inputMode="decimal" defaultValue="1" className="input w-24" />
          <button className="btn-secondary">Agregar</button>
        </ActionForm>
        {lines.length === 0 && (others?.length ?? 0) > 0 && (
          <ActionForm action={copyRecipe.bind(null, id)} success="Receta copiada" className="mt-2 flex flex-wrap gap-2">
            <select name="from_product" className="input w-auto flex-1">
              <option value="">…o copiar la receta de otro producto</option>
              {others?.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
            </select>
            <button className="btn-ghost">Copiar</button>
          </ActionForm>
        )}
        <p className="mt-2 text-xs text-gris">¿Falta un insumo? Créalo en <Link className="underline" href="/insumos">Insumos</Link>.</p>
      </section>

      <section className="card p-5">
        <h2 className="h2 mb-4">Datos del producto</h2>
        <ActionForm action={updateProduct.bind(null, id)} success="Producto actualizado" className="space-y-4">
          <ProductFields p={product} drops={drops ?? []} />
          <button className="btn-primary">Guardar</button>
        </ActionForm>
      </section>
      <ActionForm action={deleteProduct.bind(null, id)} success="Producto eliminado" confirm="¿Eliminar este producto? Si tiene pedidos, solo se desactiva." className="text-right">
        <button className="btn-ghost btn-sm text-red-600">Eliminar (o desactivar si tiene pedidos)</button>
      </ActionForm>
    </div>
  );
}
