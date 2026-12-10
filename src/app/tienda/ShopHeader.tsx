"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { CartButton } from "./CartButton";

export type ShopNavItem = { href: string; label: string };

/** Barra de aviso + barra superior (menú, logo al centro, carrito) + menú lateral. */
export function ShopHeader({ nav, instagram, whatsapp }: { nav: ShopNavItem[]; instagram: string; whatsapp?: string }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [open]);

  return (
    <>
      <div className="bg-lima px-4 py-2 text-center text-xs text-tinta">
        Bordado a mano en Panamá ✿ Delivery $5
      </div>
      <header className="sticky top-0 z-30 border-b border-black/5 bg-white/95 backdrop-blur">
        <div className="mx-auto grid max-w-6xl grid-cols-[1fr_auto_1fr] items-center px-4 py-3">
          <button type="button" onClick={() => setOpen(true)} aria-label="Abrir menú" className="-ml-2 flex h-10 w-10 items-center justify-center justify-self-start">
            <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden><path d="M3 7h18M3 12h18M3 17h18" /></svg>
          </button>
          <Link href="/tienda" className="text-[1.9rem] leading-none" aria-label="EntreHilos, inicio">
            <span className="font-serif font-bold text-fucsia">entre</span><span className="font-serif font-bold italic text-lima-700">hilos</span>
          </Link>
          <div className="justify-self-end"><CartButton /></div>
        </div>
      </header>

      {open && (
        <div className="fixed inset-0 z-50 flex flex-col bg-white">
          <div className="grid grid-cols-[1fr_auto_1fr] items-center border-b border-black/5 px-4 py-3">
            <button type="button" onClick={() => setOpen(false)} aria-label="Cerrar menú" className="-ml-2 flex h-10 w-10 items-center justify-center">
              <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden><path d="M6 6l12 12M18 6 6 18" /></svg>
            </button>
            <Link href="/tienda" className="text-[1.9rem] leading-none">
              <span className="font-serif font-bold text-fucsia">entre</span><span className="font-serif font-bold italic text-lima-700">hilos</span>
            </Link>
            <div className="justify-self-end"><CartButton /></div>
          </div>
          <nav className="flex-1 overflow-y-auto px-6 py-8">
            <ul className="space-y-5">
              {nav.map((n) => (
                <li key={n.href}>
                  <Link href={n.href} onClick={() => setOpen(false)} className="text-xl uppercase tracking-wide text-tinta">{n.label}</Link>
                </li>
              ))}
            </ul>
            <div className="mt-10 space-y-3 border-t border-black/10 pt-6 text-sm text-gris">
              <a href={`https://instagram.com/${instagram}`} className="block">Instagram @{instagram}</a>
              {whatsapp && <a href={`https://wa.me/${whatsapp}`} className="block">WhatsApp</a>}
            </div>
          </nav>
        </div>
      )}
    </>
  );
}
