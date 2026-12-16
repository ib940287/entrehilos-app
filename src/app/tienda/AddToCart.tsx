"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { cart, useCart } from "@/lib/cart";
import { money } from "@/lib/format";
import { variantLabel } from "@/lib/variants";
import { showVariantPhoto } from "./variant-photo";

export type SizeStock = { size: string; qty: number };

/** Talla (o color), cantidad, "Agregar al carrito" y "Comprar ahora". */
export function AddToCart({ product, sizes, preorder = false, variantPhotos = {} }: {
  product: { id: string; name: string; price: number; image_url: string | null }; sizes: SizeStock[]; preorder?: boolean;
  /** Foto amarrada a cada color: al tocar el color, la galería salta a ella. */
  variantPhotos?: Record<string, string>;
}) {
  const router = useRouter();
  const lines = useCart();
  const single = sizes.length === 1;
  const [size, setSize] = useState<string | null>(single ? sizes[0].size : sizes.find((s) => s.qty > 0)?.size ?? null);
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState<{ size: string | null; qty: number } | null>(null);

  const stock = sizes.find((s) => s.size === size)?.qty ?? 0;
  const inCart = lines.find((l) => !l.custom && l.productId === product.id && l.size === size)?.qty ?? 0;
  const max = Math.max(0, stock - inCart);
  const soldOut = sizes.every((s) => s.qty <= 0);
  const label = variantLabel(sizes[0]?.size);

  function add(goCheckout: boolean) {
    if (!size || max <= 0) return false;
    const n = Math.min(qty, max);
    cart.add(product.id, size, n);
    setQty(1);
    if (goCheckout) router.push("/tienda/checkout");
    else setAdded({ size, qty: n });
    return true;
  }

  if (soldOut) {
    return <button disabled className="shop-btn-outline">Agotado</button>;
  }

  return (
    <div className="space-y-5">
      {!single && (
        <div>
          <div className="mb-2 text-sm lowercase">{label}</div>
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            {sizes.map((s) => {
              const out = s.qty <= 0;
              const on = size === s.size;
              return (
                <button
                  key={s.size}
                  type="button"
                  disabled={out}
                  onClick={() => { setSize(s.size); setQty(1); if (variantPhotos[s.size]) showVariantPhoto(variantPhotos[s.size]); }}
                  className={`pb-0.5 text-sm lowercase tracking-wide ${on ? "border-b border-tinta text-tinta" : "text-gris"} ${out ? "line-through opacity-40" : ""}`}
                >
                  {s.size}
                </button>
              );
            })}
          </div>
          {!preorder && size && stock > 0 && stock <= 3 && <p className="mt-2 text-xs text-fucsia">Quedan {stock} en {size}</p>}
        </div>
      )}

      <div className="inline-flex items-center border border-black/20">
        <button type="button" className="h-11 w-11 text-lg" onClick={() => setQty((q) => Math.max(1, q - 1))} aria-label="Menos">−</button>
        <span className="w-8 text-center text-sm">{qty}</span>
        <button type="button" className="h-11 w-11 text-lg disabled:opacity-30" disabled={qty >= max} onClick={() => setQty((q) => Math.min(max, q + 1))} aria-label="Más">+</button>
      </div>

      <div className="space-y-3">
        <button type="button" className="shop-btn-outline" disabled={!size || max <= 0} onClick={() => add(false)}>
          {!size ? (label === "Color" ? "Elige un color" : "Elige una talla") : max <= 0 ? "Ya están todas en tu carrito" : "Agregar al carrito"}
        </button>
        <button type="button" className="shop-btn" disabled={!size || (max <= 0 && inCart === 0)} onClick={() => { if (!add(true) && inCart > 0) router.push("/tienda/checkout"); }}>
          Comprar ahora
        </button>
      </div>

      {added && (
        <div className="fixed inset-0 z-40 flex items-start justify-center bg-black/30 px-4 pt-20" onClick={() => setAdded(null)}>
          <div className="w-full max-w-sm bg-white p-5 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between text-sm">
              <span>✓ ¡Agregado!{preorder ? " · pre-order" : ""}</span>
              <button type="button" aria-label="Cerrar" onClick={() => setAdded(null)} className="text-lg">×</button>
            </div>
            <div className="mt-4 flex gap-3">
              <div className="h-24 w-[72px] shrink-0 bg-fucsia-50">{(variantPhotos[added.size ?? ""] ?? product.image_url) && <img src={variantPhotos[added.size ?? ""] ?? product.image_url!} alt="" className="h-full w-full object-cover" />}</div>
              <div className="text-sm">
                <div className="font-serif font-bold lowercase">{product.name}</div>
                <div className="text-gris">{money(product.price)}{added.qty > 1 ? ` × ${added.qty}` : ""}</div>
                {added.size && added.size !== "única" && <div className="text-xs lowercase text-gris">{variantLabel(added.size)}: {added.size}</div>}
              </div>
            </div>
            <div className="mt-5 grid grid-cols-2 gap-3">
              <Link href="/tienda/carrito" className="shop-btn-outline">Carrito</Link>
              <Link href="/tienda/checkout" className="shop-btn">Finalizar compra</Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
