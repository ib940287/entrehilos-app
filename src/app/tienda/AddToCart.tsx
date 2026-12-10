"use client";
import { useState } from "react";
import Link from "next/link";
import { cart, useCart } from "@/lib/cart";

export type SizeStock = { size: string; qty: number };

/** Elegir talla y cantidad, y agregar al carrito. */
export function AddToCart({ productId, sizes }: { productId: string; sizes: SizeStock[] }) {
  const lines = useCart();
  const firstAvailable = sizes.find((s) => s.qty > 0)?.size ?? null;
  const [size, setSize] = useState<string | null>(sizes.length === 1 ? sizes[0].size : firstAvailable);
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);

  const stock = sizes.find((s) => s.size === size)?.qty ?? 0;
  const inCart = lines.find((l) => l.productId === productId && l.size === size)?.qty ?? 0;
  const max = Math.max(0, stock - inCart);
  const soldOut = sizes.every((s) => s.qty <= 0);

  if (soldOut) return <p className="rounded-2xl bg-black/[.04] p-4 text-center font-semibold text-gris">Agotado por ahora</p>;

  return (
    <div className="space-y-4">
      {sizes.length > 1 && (
        <div>
          <div className="mb-2 text-sm font-semibold">Talla</div>
          <div className="flex flex-wrap gap-2">
            {sizes.map((s) => {
              const out = s.qty <= 0;
              return (
                <button
                  key={s.size}
                  type="button"
                  disabled={out}
                  onClick={() => { setSize(s.size); setQty(1); setAdded(false); }}
                  className={`rounded-full px-4 py-2 text-sm ring-1 transition ${size === s.size ? "bg-tinta text-white ring-tinta" : "bg-white ring-black/15"} ${out ? "cursor-not-allowed line-through opacity-40" : ""}`}
                >
                  {s.size}
                </button>
              );
            })}
          </div>
          {size && stock > 0 && stock <= 3 && <p className="mt-2 text-sm text-fucsia">¡Quedan {stock} en {size}!</p>}
        </div>
      )}

      <div className="flex items-center gap-3">
        <div className="flex items-center rounded-full bg-white ring-1 ring-black/15">
          <button type="button" className="h-11 w-11 text-lg" onClick={() => setQty((q) => Math.max(1, q - 1))} aria-label="Menos">−</button>
          <span className="w-6 text-center font-semibold">{qty}</span>
          <button type="button" className="h-11 w-11 text-lg disabled:opacity-30" disabled={qty >= max} onClick={() => setQty((q) => Math.min(max, q + 1))} aria-label="Más">+</button>
        </div>
        <button
          type="button"
          disabled={!size || max <= 0}
          onClick={() => { if (size) { cart.add(productId, size, Math.min(qty, max)); setAdded(true); setQty(1); } }}
          className="btn-primary flex-1 py-3 text-base disabled:opacity-50"
        >
          {!size ? "Elige una talla" : max <= 0 ? "Ya tienes todas en el carrito" : "Agregar al carrito"}
        </button>
      </div>

      {added && (
        <div className="flex items-center justify-between rounded-2xl bg-emerald-50 p-3 text-sm text-emerald-800">
          <span>✓ Agregado al carrito</span>
          <Link href="/tienda/carrito" className="font-semibold underline">Ver carrito</Link>
        </div>
      )}
    </div>
  );
}
