import Link from "next/link";
import { money } from "@/lib/format";
import { EMBROIDERY_SIZES } from "@/lib/constants";
import { productAlt, productPath } from "@/lib/seo";
import { ShopImage } from "./ShopImage";

export type ShopProduct = {
  id: string; name: string; price: number; image_url: string | null; line: string; stock: number | null;
};

export function soldOut(p: ShopProduct) {
  return p.line === "coleccion" && (p.stock ?? 0) <= 0;
}

/** Tarjeta de producto: foto alta, nombre y precio. */
export function ProductCard({ p, className = "" }: { p: ShopProduct; className?: string }) {
  const out = soldOut(p);
  return (
    <Link href={productPath(p)} className={`group block ${className}`}>
      <div className="relative aspect-[3/4] overflow-hidden bg-fucsia-50">
        {p.image_url ? (
          <ShopImage src={p.image_url} alt={productAlt(p)} sizes="(min-width: 768px) 25vw, 70vw" className={`transition duration-500 group-hover:scale-[1.03] ${out ? "opacity-60" : ""}`} />
        ) : (
          <div className="flex h-full items-center justify-center font-serif text-3xl"><span className="font-bold text-fucsia">entre</span><span className="font-bold italic text-lima-700">hilos</span></div>
        )}
        {out && <span className="absolute left-3 top-3 text-[11px] uppercase tracking-[0.2em] text-tinta">Agotado</span>}
        {!out && p.line !== "coleccion" && <span className="absolute left-3 top-3 text-[11px] uppercase tracking-[0.2em] text-lavanda">A pedido</span>}
      </div>
      <h3 className="mt-2 text-sm font-normal leading-snug text-tinta">{p.name}</h3>
      <div className="text-xs text-gris">{p.line === "coleccion" ? money(p.price) : `Desde ${money(EMBROIDERY_SIZES[0].price)}`}</div>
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
