"use client";
import { useSyncExternalStore } from "react";

/** Carrito de la tienda pública. Vive en el teléfono de la clienta (localStorage). */
export type CartLine = { productId: string; size: string | null; qty: number };

const KEY = "entrehilos-carrito";
const EMPTY: CartLine[] = [];
let cache: CartLine[] | null = null;
const listeners = new Set<() => void>();

function read(): CartLine[] {
  if (cache) return cache;
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    cache = Array.isArray(raw)
      ? raw.filter((l) => l && typeof l.productId === "string" && Number(l.qty) > 0).map((l) => ({ productId: l.productId, size: l.size ?? null, qty: Math.min(20, Math.floor(Number(l.qty))) }))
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

const same = (a: CartLine, productId: string, size: string | null) => a.productId === productId && a.size === size;

export const cart = {
  add(productId: string, size: string | null, qty = 1) {
    const lines = read();
    const found = lines.find((l) => same(l, productId, size));
    write(found
      ? lines.map((l) => (same(l, productId, size) ? { ...l, qty: Math.min(20, l.qty + qty) } : l))
      : [...lines, { productId, size, qty }]);
  },
  setQty(productId: string, size: string | null, qty: number) {
    const lines = read();
    write(qty <= 0 ? lines.filter((l) => !same(l, productId, size)) : lines.map((l) => (same(l, productId, size) ? { ...l, qty: Math.min(20, qty) } : l)));
  },
  clear() { write([]); },
};
