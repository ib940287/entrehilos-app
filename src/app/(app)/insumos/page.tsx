import { createClient } from "@/lib/supabase/server";
import { MATERIAL_CATEGORIES } from "@/lib/constants";
import { money } from "@/lib/format";
import type { Material } from "@/lib/types";
import { Empty, PageHeader } from "@/components/ui";
import { deleteMaterial, saveMaterial } from "./actions";
import { ActionForm } from "@/components/ActionForm";

function Fields({ m }: { m?: Material }) {
  return (
    <>
      <input name="name" required defaultValue={m?.name} placeholder="Nombre" className="input md:col-span-2" />
      <select name="category" defaultValue={m?.category ?? MATERIAL_CATEGORIES[0]} className="input">
        {MATERIAL_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
      </select>
      <input name="supplier" defaultValue={m?.supplier ?? ""} placeholder="Proveedor" className="input" />
      <input name="unit" defaultValue={m?.unit ?? "unidad"} placeholder="unidad" className="input" />
      <input name="unit_cost" inputMode="decimal" defaultValue={m?.unit_cost ?? ""} placeholder="Costo por unidad" className="input" />
      <input name="stock" inputMode="decimal" defaultValue={m?.stock ?? ""} placeholder="Stock" className="input" />
      <input name="min_stock" inputMode="decimal" defaultValue={m?.min_stock ?? ""} placeholder="Avisar si baja de" className="input" />
    </>
  );
}

export default async function InsumosPage() {
  const supabase = await createClient();
  const { data } = await supabase.from("materials").select("*").order("category").order("name");
  const list = (data ?? []) as Material[];
  const low = list.filter((m) => Number(m.min_stock) > 0 && Number(m.stock) <= Number(m.min_stock));
  const value = list.reduce((s, m) => s + Number(m.stock) * Number(m.unit_cost), 0);
  return (
    <div>
      <PageHeader title="Insumos e inventario" subtitle={`blanks, beads, cajas y empaque · ${money(value)} en inventario`} />
      {low.length > 0 && (
        <div className="mb-4 rounded-2xl bg-amber-50 p-4 text-sm text-amber-900 ring-1 ring-amber-200">
          <strong>Queda poco:</strong> {low.map((m) => `${m.name} (${Number(m.stock)})`).join(", ")}
        </div>
      )}
      <details className="card mb-6 p-5">
        <summary className="cursor-pointer font-medium text-fucsia">+ Nuevo insumo</summary>
        <ActionForm action={saveMaterial.bind(null, null)} success="Insumo agregado" resetOnSuccess className="mt-4 grid gap-2 md:grid-cols-4">
          <Fields />
          <button className="btn-primary md:col-span-4 md:w-fit">Guardar</button>
        </ActionForm>
      </details>
      {list.length === 0 ? <Empty>Agrega tus insumos: t-shirts blancos por talla, tank tops, totes, beads, cajas, stickers, tissue, tarjetas…</Empty> : (
        <div className="space-y-2">
          {list.map((m) => {
            const isLow = Number(m.min_stock) > 0 && Number(m.stock) <= Number(m.min_stock);
            return (
              <details key={m.id} className="card">
                <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-2 p-4">
                  <div>
                    <div className="font-medium">{m.name}</div>
                    <div className="text-xs text-gris">{m.category}{m.supplier ? ` · ${m.supplier}` : ""}</div>
                  </div>
                  <div className="flex items-center gap-4 text-sm tabular-nums">
                    <span>{money(m.unit_cost, 3)} / {m.unit}</span>
                    <span className={isLow ? "font-semibold text-red-600" : ""}>{Number(m.stock)} en stock</span>
                  </div>
                </summary>
                <ActionForm action={saveMaterial.bind(null, m.id)} success="Insumo actualizado" alt={{ delete: { action: deleteMaterial.bind(null, m.id), success: "Insumo eliminado", confirm: `¿Eliminar ${m.name}?` } }} className="grid gap-2 border-t border-black/5 p-4 md:grid-cols-4">
                  <Fields m={m} />
                  <div className="flex gap-2 md:col-span-4">
                    <button className="btn-primary btn-sm">Guardar</button>
                    <button name="intent" value="delete" className="btn-ghost btn-sm text-red-600">Eliminar</button>
                  </div>
                </ActionForm>
              </details>
            );
          })}
        </div>
      )}
    </div>
  );
}
