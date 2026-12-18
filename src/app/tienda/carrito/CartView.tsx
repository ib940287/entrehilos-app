"use client";
import { useEffect, useMemo, useState } from "react";
import { variantLabel } from "@/lib/variants";
import Link from "next/link";
import { cart, useCart, type CartLine } from "@/lib/cart";
import { money } from "@/lib/format";
import { embroideryOf } from "@/lib/constants";
import { cartProducts, type CartProduct } from "../actions";
import { productPath } from "@/lib/seo";
import { PREORDER_MAX, preorderLabel } from "@/lib/preorder";
import { SALE, onSale, salePrice } from "@/lib/sale";

/** price = lo que paga (con sale si aplica); listPrice = precio normal. */
export type PricedLine = CartLine & { product: CartProduct; available: number; price: number; listPrice: number; sale: boolean };

/** Junta el carrito con los datos actuales de cada pieza. */
export function usePricedCart() {
  const lines = useCart();
  const [products, setProducts] = useState<Map<string, CartProduct> | null>(null);
  const key = lines.map((l) => l.productId).sort().join(",");

  useEffect(() => {
    let alive = true;
    cartProducts(key ? key.split(",") : []).then((ps) => { if (alive) setProducts(new Map(ps.map((p) => [p.id, p]))); });
    return () => { alive = false; };
  }, [key]);

  return useMemo(() => {
    if (!products) return { loading: true as const, lines: [] as PricedLine[], subtotal: 0, problems: 0 };
    const priced = lines.flatMap((l): PricedLine[] => {
      const product = products.get(l.productId);
      if (!product) return [];
      if (l.custom) {
        const e = embroideryOf(l.custom.embroidery);
        return product.line === "coleccion" || !e ? [] : [{ ...l, product, available: 20, price: e.price, listPrice: e.price, sale: false }];
      }
      const available = product.line !== "coleccion" ? 0 : product.preorder ? PREORDER_MAX : product.stock[l.size ?? ""] ?? 0;
      return [{ ...l, product, available, price: salePrice(product.price, product.line), listPrice: product.price, sale: onSale(product.line) }];
    });
    const subtotal = priced.reduce((s, l) => s + l.price * Math.min(l.qty, l.available), 0);
    const problems = priced.filter((l) => l.qty > l.available).length + (lines.length - priced.length);
    return { loading: false as const, lines: priced, subtotal, problems };
  }, [lines, products]);
}

export function CartView() {
  const { loading, lines, subtotal, problems } = usePricedCart();

  if (loading) return <p className="py-16 text-center text-gris">Cargando…</p>;
  if (!lines.length) {
    return (
      <div className="py-16 text-center">
        <p className="text-gris">Tu carrito está vacío.</p>
        <Link href="/" className="shop-btn mx-auto mt-6 max-w-xs">Ver la tienda</Link>
      </div>
    );
  }

  const count = lines.reduce((s, l) => s + Math.min(l.qty, l.available), 0);

  return (
    <div className="mt-6 grid gap-6 md:grid-cols-[1fr_280px]">
      <ul className="border-t border-black/10">
        {lines.map((l) => {
          const out = l.available <= 0;
          const short = !out && l.qty > l.available;
          return (
            <li key={l.id} className="flex gap-4 border-b border-black/10 py-4">
              <Link href={productPath(l.product)} className="h-28 w-[84px] shrink-0 overflow-hidden bg-fucsia-50">
                {(l.product.variant_photos[l.size ?? ""] ?? l.product.image_url) && <img src={l.product.variant_photos[l.size ?? ""] ?? l.product.image_url!} alt={l.product.name} className={`h-full w-full object-cover ${out ? "grayscale" : ""}`} />}
              </Link>
              <div className="flex min-w-0 flex-1 flex-col">
                <div className="flex justify-between gap-2">
                  <Link href={productPath(l.product)} className="text-sm lowercase leading-snug">{l.product.name}</Link>
                  <span className="whitespace-nowrap text-right text-sm">
                    {l.sale && <s className="mr-1.5 text-xs text-gris">{money(l.listPrice * l.qty)}</s>}
                    <span className={l.sale ? "font-semibold text-fucsia" : ""}>{money(l.price * l.qty)}</span>
                  </span>
                </div>
                {l.sale && <span className="mt-0.5 w-fit rounded-full bg-lima px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.15em] text-tinta">sale −{SALE.pct}%</span>}
                {l.size && l.size !== "única" && l.size !== "propio" && <span className="text-xs lowercase text-gris">{variantLabel(l.size)}: {l.size}</span>}
                {l.product.preorder && !l.custom && <span className="text-xs text-lavanda">Pre-order · {preorderLabel(l.product.preorder_date)}</span>}
                {l.custom && (
                  <span className="text-xs text-gris">
                    Bordado {embroideryOf(l.custom.embroidery)?.label.toLowerCase()}
                    {l.custom.idea && <span className="block line-clamp-2 italic">“{l.custom.idea}”</span>}
                    {l.custom.photo && <span className="block">📎 Foto de referencia</span>}
                  </span>
                )}
                {out && <span className="text-sm text-red-600">Se agotó. Quítala para seguir.</span>}
                {short && <span className="text-sm text-red-600">Solo quedan {l.available}.</span>}
                <div className="mt-auto flex items-center justify-between pt-2">
                  <div className="flex items-center border border-black/20">
                    <button type="button" className="h-8 w-8" aria-label="Menos" onClick={() => cart.setQty(l.id, l.qty - 1)}>−</button>
                    <span className="w-6 text-center text-sm font-semibold">{l.qty}</span>
                    <button type="button" className="h-8 w-8 disabled:opacity-30" aria-label="Más" disabled={l.qty >= l.available} onClick={() => cart.setQty(l.id, l.qty + 1)}>+</button>
                  </div>
                  <button type="button" className="text-sm text-gris underline" onClick={() => cart.setQty(l.id, 0)}>Quitar</button>
                </div>
              </div>
            </li>
          );
        })}
      </ul>

      <aside className="h-fit space-y-4 bg-crema p-5 md:sticky md:top-24">
        <div className="flex justify-between"><span>Subtotal ({count} {count === 1 ? "pieza" : "piezas"})</span><strong>{money(subtotal)}</strong></div>
        <p className="text-xs text-gris">Retiro gratis o delivery: se elige en el siguiente paso.</p>
        {problems > 0
          ? <button disabled className="shop-btn">Revisa tu carrito</button>
          : <Link href="/tienda/checkout" className="shop-btn">Finalizar compra</Link>}
        <Link href="/" className="block text-center text-sm text-gris underline">Seguir comprando</Link>
      </aside>
    </div>
  );
}
