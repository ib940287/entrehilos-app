"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { createStockBatch } from "@/app/(app)/pedidos/actions";
import { toast } from "./toast";
import { orderNo } from "@/lib/format";

type P = { id: string; name: string; sizes: string[]; stock: number | null };
type T = { id: string; name: string };
type Row = { product_id: string; size: string; qty: number; assigned_to: string };
const blank = (): Row => ({ product_id: "", size: "", qty: 1, assigned_to: "" });

export function StockForm({ products, team, initialProduct }: { products: P[]; team: T[]; initialProduct?: string }) {
  const [rows, setRows] = useState<Row[]>([{ ...blank(), product_id: products.some((p) => p.id === initialProduct) ? initialProduct! : "" }]);
  const [due, setDue] = useState("");
  const [notes, setNotes] = useState("");
  const [pending, start] = useTransition();
  const router = useRouter();
  const byId = new Map(products.map((p) => [p.id, p]));
  const set = (i: number, patch: Partial<Row>) => setRows((rs) => rs.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  const total = rows.reduce((s, r) => s + (r.product_id ? r.qty : 0), 0);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    start(async () => {
      const r = await createStockBatch({
        lines: rows.map((r) => ({ product_id: r.product_id, size: r.size || null, qty: r.qty, assigned_to: r.assigned_to || null })),
        due_date: due || null,
        notes: notes || null,
      });
      if ("error" in r) return toast(r.error, "error");
      toast(`Producción para stock #${orderNo(r.number)} creada`);
      router.push("/pedidos?tipo=stock");
    });
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="space-y-2">
        {rows.map((r, i) => {
          const p = byId.get(r.product_id);
          return (
            <div key={i} className="grid grid-cols-2 gap-2 rounded-2xl bg-black/[.03] p-3 md:grid-cols-12">
              <div className="col-span-2 md:col-span-5">
                <label className="label">Producto</label>
                <select className="input" value={r.product_id} onChange={(e) => set(i, { product_id: e.target.value, size: "" })}>
                  <option value="">Elige…</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>{p.name}{p.stock !== null ? ` · hay ${p.stock}` : ""}</option>
                  ))}
                </select>
              </div>
              <div className="md:col-span-2">
                <label className="label">Talla</label>
                {p && p.sizes.length > 0 ? (
                  <select className="input" value={r.size} onChange={(e) => set(i, { size: e.target.value })}>
                    <option value="">—</option>
                    {p.sizes.map((s) => <option key={s}>{s}</option>)}
                  </select>
                ) : (
                  <input className="input" value={r.size} onChange={(e) => set(i, { size: e.target.value })} />
                )}
              </div>
              <div className="md:col-span-2">
                <label className="label">Cantidad</label>
                <input className="input" type="number" min={1} value={r.qty} onChange={(e) => set(i, { qty: Math.max(1, Number(e.target.value) || 1) })} />
              </div>
              <div className="col-span-2 md:col-span-3">
                <label className="label">Quién la hace</label>
                <div className="flex gap-2">
                  <select className="input" value={r.assigned_to} onChange={(e) => set(i, { assigned_to: e.target.value })}>
                    <option value="">—</option>
                    {team.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                  </select>
                  {rows.length > 1 && (
                    <button type="button" onClick={() => setRows((rs) => rs.filter((_, j) => j !== i))} className="px-2 text-gris" aria-label="Quitar">×</button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
        <button type="button" onClick={() => setRows((rs) => [...rs, blank()])} className="text-sm text-fucsia">+ otro producto</button>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div><label className="label">Para cuándo (opcional)</label><input type="date" className="input" value={due} onChange={(e) => setDue(e.target.value)} /></div>
        <div><label className="label">Nota (opcional)</label><input className="input" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="ej. para el pop-up de navidad" /></div>
      </div>
      <button disabled={pending || !total} className="btn-primary w-full py-3 text-base sm:w-auto">
        {pending ? "Guardando…" : `Crear producción · ${total} ${total === 1 ? "pieza" : "piezas"}`}
      </button>
    </form>
  );
}
