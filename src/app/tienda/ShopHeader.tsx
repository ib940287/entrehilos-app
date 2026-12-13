"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { CartButton } from "./CartButton";

export type ShopNavItem = { href: string; label: string };

const AVISOS = ["Bordado a mano en Panamá", "Delivery $5 en la ciudad", "Piezas limitadas", "Retiro gratis en El Cangrejo y Tumba Muerto", "10% en tu primer pedido"];

/** Barra de aviso + barra superior (menú, logo al centro, carrito) + menú lateral. */
export function ShopHeader({ nav, instagram, whatsapp }: { nav: ShopNavItem[]; instagram: string; whatsapp?: string }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [open]);

  return (
    <>
      <div className="overflow-hidden bg-fucsia-100 py-2 text-[11px] font-medium uppercase tracking-[0.2em] text-tinta" aria-label="Avisos">
        <div className="aviso-track flex w-max">
          {[0, 1].map((copy) => (
            <div key={copy} className="flex shrink-0" aria-hidden={copy === 1 || undefined}>
              {AVISOS.map((t) => <span key={t} className="flex items-center gap-6 pr-6">{t}<span className="text-fucsia">✿</span></span>)}
            </div>
          ))}
        </div>
      </div>
      <header className="sticky top-0 z-30 border-b border-black/5 bg-crema/95 backdrop-blur">
        <div className="mx-auto grid max-w-7xl grid-cols-[1fr_auto_1fr] items-center px-4 py-3 md:px-8">
          <div className="flex items-center justify-self-start">
            <button type="button" onClick={() => setOpen(true)} aria-label="Abrir menú" className="-ml-2 flex h-10 w-10 items-center justify-center xl:hidden">
              <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden><path d="M3 7h18M3 12h18M3 17h18" /></svg>
            </button>
            <nav className="hidden items-center gap-6 xl:flex" aria-label="Tienda">
              {nav.filter((n) => n.href !== "/tienda/carrito" && n.href !== "/pedido").slice(0, 5).map((n) => (
                <Link key={n.href} href={n.href} className="whitespace-nowrap text-[11px] font-semibold uppercase leading-none tracking-[0.12em] text-tinta transition hover:text-fucsia">
                  {n.label === "Custom a pedido" ? "Custom" : n.label}
                </Link>
              ))}
            </nav>
          </div>
          <Link href="/" className="text-[1.9rem] leading-none" aria-label="entrehilos, inicio">
            <span className="font-serif font-bold text-fucsia">entre</span><span className="font-serif font-bold italic text-lima-700">hilos</span>
          </Link>
          <div className="flex items-center gap-1 justify-self-end">
            <Link href="/pedido" aria-label="Sigue tu pedido" className="hidden h-10 items-center gap-1.5 px-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-tinta transition hover:text-fucsia sm:flex">
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden><path d="M3 7.5 12 3l9 4.5v9L12 21l-9-4.5v-9Z" /><path d="m3 7.5 9 4.5 9-4.5M12 12v9" /></svg>
              <span className="hidden xl:inline">Mi pedido</span>
            </Link>
            <CartButton />
          </div>
        </div>
      </header>

      {open && (
        <div className="fixed inset-0 z-50 flex flex-col bg-crema">
          <div className="grid grid-cols-[1fr_auto_1fr] items-center border-b border-black/5 px-4 py-3">
            <button type="button" onClick={() => setOpen(false)} aria-label="Cerrar menú" className="-ml-2 flex h-10 w-10 items-center justify-center">
              <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden><path d="M6 6l12 12M18 6 6 18" /></svg>
            </button>
            <Link href="/" className="text-[1.9rem] leading-none">
              <span className="font-serif font-bold text-fucsia">entre</span><span className="font-serif font-bold italic text-lima-700">hilos</span>
            </Link>
            <div className="justify-self-end"><CartButton /></div>
          </div>
          <nav className="flex-1 overflow-y-auto px-6 py-8">
            <ul className="space-y-5">
              {nav.map((n) => (
                <li key={n.href}>
                  <Link href={n.href} onClick={() => setOpen(false)} className="font-serif text-3xl italic lowercase text-tinta">{n.label}</Link>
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
