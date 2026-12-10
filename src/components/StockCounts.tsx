import Link from "next/link";
import { ActionForm } from "./ActionForm";
import { setStockCounts } from "@/app/(app)/catalogo/actions";
import type { StockRow } from "@/lib/types";

/** Ordena las filas de stock según las tallas del producto (las tallas viejas van al final). */
export function sortedStock(sizes: string[], rows: StockRow[]) {
  const pos = (s: string) => { const i = sizes.indexOf(s); return i < 0 ? 999 : i; };
  return [...rows].sort((a, b) => pos(a.size) - pos(b.size) || a.size.localeCompare(b.size));
}

/** Chips "talla · cantidad"; en rojo lo agotado. */
export function StockChips({ rows }: { rows: StockRow[] }) {
  if (!rows.length) return <span className="text-sm text-gris">sin tallas</span>;
  return (
    <div className="flex flex-wrap gap-1.5">
      {rows.map((r) => (
        <span key={r.size} className={`chip ${r.qty > 0 ? "bg-lima-50 text-lima-700 ring-lima/40" : "bg-red-50 text-red-600 ring-red-200"}`}>
          {r.size} · <strong className="tabular-nums">{r.qty > 0 ? r.qty : "agotado"}</strong>
        </span>
      ))}
    </div>
  );
}

/** Formulario para contar el inventario a mano (después de contar las piezas físicas). */
export function StockCountForm({ productId, rows }: { productId: string; rows: StockRow[] }) {
  return (
    <ActionForm action={setStockCounts.bind(null, productId)} success="Inventario actualizado" className="space-y-3">
      <div className="flex flex-wrap gap-3">
        {rows.map((r) => (
          <label key={r.size} className="text-sm">
            <span className="label">{r.size}</span>
            <input name={`qty:${r.size}`} type="number" min={0} step={1} inputMode="numeric" defaultValue={r.qty} className="input w-24 text-center tabular-nums" />
          </label>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button className="btn-primary btn-sm">Guardar conteo</button>
        <Link href={`/pedidos/stock?producto=${productId}`} className="text-sm text-fucsia">+ Mandar a producir</Link>
      </div>
    </ActionForm>
  );
}
