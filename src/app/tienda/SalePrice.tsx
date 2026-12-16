import { money } from "@/lib/format";
import { onSale, salePrice } from "@/lib/sale";

/** Precio de una pieza de la Colección: si está en el end of year sale, tachado + precio rebajado en fucsia. */
export function SalePrice({ price, line, className = "" }: { price: number; line: string; className?: string }) {
  if (!onSale(line)) return <span className={className}>{money(price)}</span>;
  return (
    <span className={`whitespace-nowrap ${className}`}>
      <s className="mr-1.5 text-[0.85em] text-gris">{money(price)}</s>
      <span className="font-semibold text-fucsia">{money(salePrice(price, line))}</span>
    </span>
  );
}
