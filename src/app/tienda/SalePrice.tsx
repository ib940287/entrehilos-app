import { money } from "@/lib/format";
import { SALE, onSale, salePrice } from "@/lib/sale";

/** Tag del end of year sale: pastilla fucsia con puntada lima (como cosida), florcita y el %. */
export function SaleTag({ size = "md", className = "" }: { size?: "sm" | "md"; className?: string }) {
  const s = size === "sm" ? "px-2 py-0.5 text-[10px]" : "px-2.5 py-1 text-[11px]";
  return (
    <span className={`inline-flex items-center gap-1 rounded-full bg-fucsia font-bold lowercase leading-none tracking-wide text-white shadow-sm outline-dashed outline-1 -outline-offset-[3px] outline-lima ${s} ${className}`}>
      <span className="text-lima">✿</span>sale −{SALE.pct}%
    </span>
  );
}

/** Precio de una pieza de la Colección: si está en el end of year sale, tachado + precio rebajado en fucsia. */
export function SalePrice({ price, line, name, tag = false, className = "" }: { price: number; line: string; name: string | null | undefined; tag?: boolean; className?: string }) {
  if (!onSale(line, name)) return <span className={className}>{money(price)}</span>;
  return (
    <span className={`inline-flex flex-wrap items-center gap-x-1.5 gap-y-1 whitespace-nowrap ${className}`}>
      <s className="text-[0.85em] text-gris decoration-fucsia/60">{money(price)}</s>
      <span className="font-semibold text-fucsia">{money(salePrice(price, line, name))}</span>
      {tag && <SaleTag />}
    </span>
  );
}
