"use client";
import { useMemo, useState } from "react";
import { kindLabel } from "@/lib/constants";
import { money } from "@/lib/format";

export type PickProduct = {
  id: string; name: string; kind: string; price: number; stock: number | null;
  image_url: string | null; drop: string | null;
};

/**
 * Lista con casillas para elegir qué productos van al pop-up.
 * Agrupa por drop/temporada con botón "todos" por grupo. Manda los elegidos como `product_ids`.
 */
export function PopupProductPicker({
  products, initial = [], emptyText = "No hay productos en el catálogo.",
}: { products: PickProduct[]; initial?: string[]; emptyText?: string }) {
  const [sel, setSel] = useState<Set<string>>(() => new Set(initial));
  const [q, setQ] = useState("");

  const groups = useMemo(() => {
    const term = q.trim().toLowerCase();
    const m = new Map<string, PickProduct[]>();
    for (const p of products) {
      if (term && !`${p.name} ${kindLabel(p.kind)} ${p.drop ?? ""}`.toLowerCase().includes(term)) continue;
      const g = p.drop ?? "Sin drop";
      m.set(g, [...(m.get(g) ?? []), p]);
    }
    return [...m.entries()].sort((a, b) => (a[0] === "Sin drop" ? 1 : b[0] === "Sin drop" ? -1 : a[0].localeCompare(b[0])));
  }, [products, q]);

  const toggle = (id: string) => setSel((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const setMany = (ids: string[], on: boolean) => setSel((s) => { const n = new Set(s); ids.forEach((id) => (on ? n.add(id) : n.delete(id))); return n; });

  if (!products.length) return <p className="text-sm text-gris">{emptyText}</p>;

  return (
    <div className="grid gap-2">
      {[...sel].map((id) => <input key={id} type="hidden" name="product_ids" value={id} />)}
      <div className="flex flex-wrap items-center gap-2">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="🔍 Buscar pieza o drop" className="input flex-1" />
        <button type="button" onClick={() => setMany(products.map((p) => p.id), true)} className="btn-ghost btn-sm">Todo</button>
        <button type="button" onClick={() => setSel(new Set())} className="btn-ghost btn-sm">Nada</button>
      </div>
      <div className="max-h-80 overflow-y-auto rounded-2xl ring-1 ring-black/10">
        {groups.map(([g, ps]) => {
          const all = ps.every((p) => sel.has(p.id));
          return (
            <div key={g}>
              <div className="sticky top-0 z-10 flex items-center justify-between bg-crema px-3 py-1.5 text-xs font-semibold uppercase tracking-wide text-gris">
                <span>{g}</span>
                <button type="button" onClick={() => setMany(ps.map((p) => p.id), !all)} className="normal-case text-fucsia">
                  {all ? "quitar todos" : "todos"}
                </button>
              </div>
              {ps.map((p) => (
                <label key={p.id} className="flex cursor-pointer items-center gap-3 border-t border-black/5 px-3 py-2 hover:bg-black/[.02]">
                  <input type="checkbox" checked={sel.has(p.id)} onChange={() => toggle(p.id)} className="h-5 w-5 accent-fucsia" />
                  {p.image_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={p.image_url} alt="" className="h-9 w-9 rounded-lg object-cover" />
                  ) : <span className="h-9 w-9 rounded-lg bg-fucsia-50" />}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{p.name}</span>
                    <span className="block text-xs text-gris">
                      {kindLabel(p.kind)} · {money(p.price, 0)}
                      {p.stock === null ? " · a pedido" : p.stock === 0 ? " · sold out" : ` · ${p.stock} en stock`}
                    </span>
                  </span>
                </label>
              ))}
            </div>
          );
        })}
        {!groups.length && <p className="p-3 text-sm text-gris">Nada coincide con “{q}”.</p>}
      </div>
      <p className="text-xs text-gris">{sel.size} {sel.size === 1 ? "producto elegido" : "productos elegidos"}</p>
    </div>
  );
}
