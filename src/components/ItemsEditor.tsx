"use client";
import { useState } from "react";
import { SIZES } from "@/lib/constants";
import { cash } from "@/lib/cash";
import { ProductOptions } from "./ProductOptions";

type P = { id: string; name: string; price: number; design: string | null; line?: string | null };
type T = { id: string; name: string };
type Row = { product_id: string; design: string; size: string; qty: number; unit_price: number; assigned_to: string; notes: string };

const blank = (): Row => ({ product_id: "", design: "", size: "", qty: 1, unit_price: 0, assigned_to: "", notes: "" });

export function ItemsEditor({ products, team }: { products: P[]; team: T[] }) {
  const [rows, setRows] = useState<Row[]>([blank()]);
  const set = (i: number, patch: Partial<Row>) => setRows((r) => r.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const total = rows.reduce((s, r) => s + r.qty * r.unit_price, 0);
  return (
    <div>
      <input type="hidden" name="items" value={JSON.stringify(rows)} />
      <div className="space-y-3">
        {rows.map((r, i) => (
          <div key={i} className="grid grid-cols-2 gap-2 rounded-xl bg-black/[.03] p-3 md:grid-cols-12">
            <div className="col-span-2 md:col-span-3">
              <label className="label">Producto</label>
              <select
                className="input"
                value={r.product_id}
                onChange={(e) => {
                  const p = products.find((x) => x.id === e.target.value);
                  set(i, { product_id: e.target.value, unit_price: p?.price ?? r.unit_price, design: r.design || p?.design || "" });
                }}
              >
                <option value="">— Elegir —</option>
                <ProductOptions products={products} />
              </select>
            </div>
            <div className="md:col-span-3">
              <label className="label">Diseño / detalle</label>
              <input className="input" value={r.design} onChange={(e) => set(i, { design: e.target.value })} placeholder="ej. custom: nombre bordado" />
            </div>
            <div className="md:col-span-2">
              <label className="label">Talla</label>
              <input className="input" list="sizes-list" value={r.size} onChange={(e) => set(i, { size: e.target.value })} />
            </div>
            <div className="md:col-span-1">
              <label className="label">Cant.</label>
              <input className="input" type="number" min={1} value={r.qty} onChange={(e) => set(i, { qty: Number(e.target.value) })} />
            </div>
            <div className="md:col-span-1">
              <label className="label">Precio</label>
              <input className="input" inputMode="decimal" value={r.unit_price} onChange={(e) => set(i, { unit_price: Number(e.target.value) || 0 })} />
            </div>
            <div className="md:col-span-2">
              <label className="label">Asignar a</label>
              <select className="input" value={r.assigned_to} onChange={(e) => set(i, { assigned_to: e.target.value })}>
                <option value="">—</option>
                {team.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
            </div>
            {rows.length > 1 && (
              <button type="button" className="col-span-2 text-left text-xs text-red-600 md:col-span-12" onClick={() => setRows((x) => x.filter((_, j) => j !== i))}>
                Quitar pieza
              </button>
            )}
          </div>
        ))}
      </div>
      <datalist id="sizes-list">{SIZES.map((s) => <option key={s} value={s} />)}</datalist>
      <div className="mt-3 flex items-center justify-between">
        <button type="button" className="btn-secondary btn-sm" onClick={() => setRows((r) => [...r, blank()])}>+ Otra pieza</button>
        <div className="text-sm">Total: <strong>{cash(total)}</strong></div>
      </div>
    </div>
  );
}
