"use client";
import Link from "next/link";
import { useCart } from "@/lib/cart";

export function CartButton() {
  const lines = useCart();
  const count = lines.reduce((s, l) => s + l.qty, 0);
  return (
    <Link href="/tienda/carrito" aria-label={`Carrito (${count})`} className="relative -mr-2 flex h-10 w-10 items-center justify-center text-tinta">
      <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M5 8h14l-1.2 12H6.2L5 8Z" /><path d="M9 8a3 3 0 0 1 6 0" />
      </svg>
      <span className="absolute right-0.5 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-fucsia px-1 text-[10px] font-semibold text-white">{count}</span>
    </Link>
  );
}
