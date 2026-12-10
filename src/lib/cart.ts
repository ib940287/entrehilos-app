"use client";
import { useSyncExternalStore } from "react";

/** Bordado custom: tamaño (precio fijo), idea escrita y/o foto de referencia. */
export type CustomSpec = { embroidery: string; idea: string; photo: string | null };

/** Carrito de la tienda pública. Vive en el teléfono de la clienta (localStorage). */
export type CartLine = { id: string; productId: string; size: string | null; qty: number; custom?: CustomSpec };

const KEY = "entrehilos-carrito";
const EMPTY: CartLine[] = [];
let cache: CartLine[] | null = null;
const listeners = new Set<() => void>();

const keyOf = (productId: string, size: string | null) => `${productId}|${size ?? ""}`;

function read(): CartLine[] {
  if (cache) return cache;
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    cache = Array.isArray(raw)
      ? raw
          .filter((l) => l && typeof l.productId === "string" && Number(l.qty) > 0)
          .map((l) => ({
            id: typeof l.id === "string" ? l.id : keyOf(l.productId, l.size ?? null),
            productId: l.productId,
            size: l.size ?? null,
            qty: Math.min(20, Math.floor(Number(l.qty))),
            ...(l.custom && typeof l.custom.embroidery === "string"
              ? { custom: { embroidery: l.custom.embroidery, idea: String(l.custom.idea ?? "").slice(0, 1000), photo: typeof l.custom.photo === "string" ? l.custom.photo : null } }
              : {}),
          }))
      : [];
  } catch {
    cache = [];
  }
  return cache;
}

function write(lines: CartLine[]) {
  cache = lines;
  try { localStorage.setItem(KEY, JSON.stringify(lines)); } catch { /* modo privado */ }
  listeners.forEach((l) => l());
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  const onStorage = (e: StorageEvent) => { if (e.key === KEY) { cache = null; cb(); } };
  window.addEventListener("storage", onStorage);
  return () => { listeners.delete(cb); window.removeEventListener("storage", onStorage); };
}

export function useCart() {
  return useSyncExternalStore(subscribe, read, () => EMPTY);
}

export const cart = {
  /** Pieza de la Colección: se junta con la misma talla. */
  add(productId: string, size: string | null, qty = 1) {
    const id = keyOf(productId, size);
    const lines = read();
    write(lines.some((l) => l.id === id)
      ? lines.map((l) => (l.id === id ? { ...l, qty: Math.min(20, l.qty + qty) } : l))
      : [...lines, { id, productId, size, qty }]);
  },
  /** Custom: cada diseño es su propia línea. */
  addCustom(productId: string, size: string | null, custom: CustomSpec, qty = 1) {
    const id = `c-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    write([...read(), { id, productId, size, qty, custom }]);
  },
  setQty(id: string, qty: number) {
    const lines = read();
    write(qty <= 0 ? lines.filter((l) => l.id !== id) : lines.map((l) => (l.id === id ? { ...l, qty: Math.min(20, qty) } : l)));
  },
  clear() { write([]); },
};
