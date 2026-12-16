import Link from "next/link";
import { productAlt, productPath } from "@/lib/seo";
import { ShopImage } from "./ShopImage";
import { preorderLabel } from "@/lib/preorder";
import { SalePrice } from "./SalePrice";
import { SALE, onSale } from "@/lib/sale";

export type ShopProduct = {
  id: string; name: string; price: number; image_url: string | null; line: string; stock: number | null; kind?: string;
  /** Pre-order: se compra sin stock y se entrega a futuro. */
  preorder?: boolean; preorder_date?: string | null;
};

const KIND_LABEL: Record<string, string> = { tshirt: "T-shirt", tank: "Tank top", camisa: "Camisa", tote: "Tote", cartera: "Cartera", accesorio: "Accesorio" };

export function soldOut(p: ShopProduct) {
  return p.line === "coleccion" && !p.preorder && (p.stock ?? 0) <= 0;
}

/** Tarjeta de producto: foto alta redondeada, tipo de pieza, nombre y precio. */
export function ProductCard({ p, className = "" }: { p: ShopProduct; className?: string }) {
  const out = soldOut(p);
  const pre = p.line === "coleccion" && !!p.preorder;
  const tag = out ? "agotado" : pre ? "pre-order" : p.line !== "coleccion" ? "a pedido" : null;
  return (
    <Link href={productPath(p)} className={`group block ${className}`}>
      <div className="relative aspect-[3/4] overflow-hidden rounded-2xl bg-fucsia-50">
        {p.image_url ? (
          <ShopImage src={p.image_url} alt={productAlt(p)} sizes="(min-width: 768px) 25vw, 70vw" className={`transition duration-500 group-hover:scale-[1.03] ${out ? "opacity-60" : ""}`} />
        ) : (
          <div className="flex h-full items-center justify-center font-serif text-3xl"><span className="font-bold text-fucsia">entre</span><span className="font-bold italic text-lima">hilos</span></div>
        )}
        {!out && onSale(p.line) && <span className="absolute right-3 top-3 rounded-full bg-lima px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-tinta">−{SALE.pct}%</span>}
        {tag && <span className={`absolute left-3 top-3 rounded-full px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.18em] ${out ? "bg-white text-tinta" : pre ? "bg-lavanda text-white" : "bg-white text-lavanda"}`}>{tag}</span>}
      </div>
      {p.kind && KIND_LABEL[p.kind] && <div className="mt-3 text-[10px] lowercase tracking-[0.2em] text-gris">{KIND_LABEL[p.kind]}</div>}
      <div className={`flex items-baseline justify-between gap-3 ${p.kind && KIND_LABEL[p.kind] ? "mt-1" : "mt-3"}`}>
        <h3 className="text-sm font-semibold lowercase leading-snug tracking-wide text-tinta">{p.name}</h3>
        <span className="shrink-0 text-sm text-tinta">{p.line === "coleccion" ? <SalePrice price={p.price} line={p.line} /> : "Contáctanos"}</span>
      </div>
      {pre && <div className="mt-1 text-xs text-lavanda">{preorderLabel(p.preorder_date)}</div>}
    </Link>
  );
}

/** Fila con título, "Ver todo" y productos que se deslizan de lado. */
export function ProductRow({ title, href, products }: { title: string; href: string; products: ShopProduct[] }) {
  if (!products.length) return null;
  return (
    <section className="py-8">
      <div className="mx-auto flex max-w-6xl items-baseline justify-between px-4">
        <h2 className="font-serif text-2xl font-bold"><Link href={href}>{title}</Link></h2>
        <Link href={href} className="text-sm underline underline-offset-4">Ver todo</Link>
      </div>
      <div className="mx-auto mt-4 flex max-w-6xl snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-2 [scrollbar-width:none]">
        {products.map((p) => <ProductCard key={p.id} p={p} className="w-[70%] shrink-0 snap-start sm:w-[38%] md:w-[24%]" />)}
      </div>
    </section>
  );
}
