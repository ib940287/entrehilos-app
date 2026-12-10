"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { cart, useCart, type CartLine } from "@/lib/cart";
import { money } from "@/lib/format";
import { cartProducts, type CartProduct } from "../actions";

export type PricedLine = CartLine & { product: CartProduct; available: number };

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
    const priced = lines.flatMap((l) => {
      const product = products.get(l.productId);
      if (!product) return [];
      const available = product.line === "coleccion" ? product.stock[l.size ?? ""] ?? 0 : 0;
      return [{ ...l, product, available }];
    });
    const subtotal = priced.reduce((s, l) => s + l.product.price * Math.min(l.qty, l.available), 0);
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
        <Link href="/tienda" className="btn-primary mt-4">Ver la tienda</Link>
      </div>
    );
  }

  const count = lines.reduce((s, l) => s + Math.min(l.qty, l.available), 0);

  return (
    <div className="mt-6 grid gap-6 md:grid-cols-[1fr_280px]">
      <ul className="space-y-3">
        {lines.map((l) => {
          const out = l.available <= 0;
          const short = !out && l.qty > l.available;
          return (
            <li key={`${l.productId}-${l.size}`} className="flex gap-3 rounded-3xl bg-white p-3 ring-1 ring-black/5">
              <Link href={`/tienda/${l.productId}`} className="h-24 w-24 shrink-0 overflow-hidden rounded-2xl bg-fucsia-50">
                {l.product.image_url && <img src={l.product.image_url} alt={l.product.name} className={`h-full w-full object-cover ${out ? "grayscale" : ""}`} />}
              </Link>
              <div className="flex min-w-0 flex-1 flex-col">
                <div className="flex justify-between gap-2">
                  <Link href={`/tienda/${l.productId}`} className="font-serif font-bold leading-tight">{l.product.name}</Link>
                  <span className="whitespace-nowrap font-semibold">{money(l.product.price * l.qty)}</span>
                </div>
                {l.size && l.size !== "única" && <span className="text-sm text-gris">Talla: {l.size}</span>}
                {out && <span className="text-sm text-red-600">Se agotó. Quítala para seguir.</span>}
                {short && <span className="text-sm text-red-600">Solo quedan {l.available}.</span>}
                <div className="mt-auto flex items-center justify-between pt-2">
                  <div className="flex items-center rounded-full ring-1 ring-black/15">
                    <button type="button" className="h-8 w-8" aria-label="Menos" onClick={() => cart.setQty(l.productId, l.size, l.qty - 1)}>−</button>
                    <span className="w-6 text-center text-sm font-semibold">{l.qty}</span>
                    <button type="button" className="h-8 w-8 disabled:opacity-30" aria-label="Más" disabled={l.qty >= l.available} onClick={() => cart.setQty(l.productId, l.size, l.qty + 1)}>+</button>
                  </div>
                  <button type="button" className="text-sm text-gris underline" onClick={() => cart.setQty(l.productId, l.size, 0)}>Quitar</button>
                </div>
              </div>
            </li>
          );
        })}
      </ul>

      <aside className="h-fit space-y-3 rounded-3xl bg-white p-5 ring-1 ring-black/5 md:sticky md:top-20">
        <div className="flex justify-between"><span>Subtotal ({count} {count === 1 ? "pieza" : "piezas"})</span><strong>{money(subtotal)}</strong></div>
        <p className="text-xs text-gris">La entrega se elige en el siguiente paso.</p>
        {problems > 0
          ? <button disabled className="btn-primary w-full py-3 opacity-50">Revisa tu carrito</button>
          : <Link href="/tienda/checkout" className="btn-primary w-full py-3 text-base">Continuar</Link>}
        <Link href="/tienda" className="block text-center text-sm text-gris underline">Seguir comprando</Link>
      </aside>
    </div>
  );
}
