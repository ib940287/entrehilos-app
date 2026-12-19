"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { CartButton } from "./CartButton";
import { SALE, saleRunning } from "@/lib/sale";

export type ShopNavItem = { href: string; label: string; children?: ShopNavItem[] };

const Chevron = ({ className = "" }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={`transition ${className}`} fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><path d="m6 9 6 6 6-6" /></svg>
);

const AVISOS = ["Bordado a mano en Panamá", "Delivery $5 en la ciudad · $10 al interior", "Piezas limitadas", "Retiro gratis en El Cangrejo y Tumba Muerto", "10% en tu primer pedido"];

/** Cintillo del end of year sale: "END OF YEAR SALE!" repetido, fucsia con puntadas y copos lima. */
function SaleBar() {
  const items = ["END OF YEAR SALE!", `HASTA ${SALE.pct}% OFF EN PIEZAS SELECCIONADAS`, "END OF YEAR SALE!", "HASTA EL 24 DE DICIEMBRE"];
  const marks = ["✿", "❄", "✦"];
  return (
    <Link href="/?ver=todo" className="sale-bar block overflow-hidden bg-fucsia py-2.5 text-[11px] font-bold uppercase tracking-[0.22em] text-white" aria-label={`End of year sale, hasta el 24 de diciembre. Ver la tienda`}>
      <div className="aviso-track flex w-max">
        {[0, 1].map((copy) => (
          <div key={copy} className="flex shrink-0" aria-hidden>
            {[...items, ...items].map((t, i) => (
              <span key={i} className="flex items-center gap-5 pr-5">{t}<span className="text-lima">{marks[i % marks.length]}</span></span>
            ))}
          </div>
        ))}
      </div>
    </Link>
  );
}

/** Barra de aviso + barra superior (menú, logo al centro, carrito) + menú lateral. */
export function ShopHeader({ nav, instagram, whatsapp }: { nav: ShopNavItem[]; instagram: string; whatsapp?: string }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [open]);

  // Escritorio: 3 links a la izquierda del logo y el resto a la derecha, para que el logo quede centrado y con aire.
  const deskNav = nav.filter((n) => n.href !== "/tienda/carrito" && n.href !== "/pedido");

  return (
    <>
      {saleRunning() ? <SaleBar /> : <div className="overflow-hidden bg-fucsia-100 py-2 text-[11px] font-medium uppercase tracking-[0.2em] text-tinta" aria-label="Avisos">
        <div className="aviso-track flex w-max">
          {[0, 1].map((copy) => (
            <div key={copy} className="flex shrink-0" aria-hidden={copy === 1 || undefined}>
              {AVISOS.map((t) => <span key={t} className="flex items-center gap-6 pr-6">{t}<span className="text-fucsia">✿</span></span>)}
            </div>
          ))}
        </div>
      </div>}
      <header className="sticky top-0 z-30 border-b border-black/5 bg-crema/95 backdrop-blur">
        <div className="mx-auto grid max-w-7xl grid-cols-[1fr_auto_1fr] items-center gap-x-10 px-4 py-3 md:px-8">
          <div className="flex items-center justify-self-start">
            <button type="button" onClick={() => setOpen(true)} aria-label="Abrir menú" className="-ml-2 flex h-10 w-10 items-center justify-center xl:hidden">
              <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden><path d="M3 7h18M3 12h18M3 17h18" /></svg>
            </button>
            <nav className="hidden items-center gap-6 xl:flex" aria-label="Tienda">
              {deskNav.slice(0, 3).map((n) =>
                n.children ? (
                  <div key={n.label} className="group relative">
                    <button type="button" aria-haspopup="true" className="flex items-center gap-1 whitespace-nowrap py-2 text-[11px] font-semibold uppercase leading-none tracking-[0.12em] text-tinta transition hover:text-fucsia group-focus-within:text-fucsia">
                      {n.label}<Chevron className="h-3 w-3 group-hover:rotate-180 group-focus-within:rotate-180" />
                    </button>
                    <div className="invisible absolute left-0 top-full z-40 pt-2 opacity-0 transition group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100">
                      <ul className="min-w-48 rounded-2xl bg-white p-2 shadow-lg ring-1 ring-black/5">
                        {n.children.map((c) => (
                          <li key={c.href}><Link href={c.href} className="block whitespace-nowrap rounded-xl px-3 py-2 text-sm lowercase text-tinta hover:bg-fucsia-50 hover:text-fucsia">{c.label}</Link></li>
                        ))}
                      </ul>
                    </div>
                  </div>
                ) : (
                  <Link key={n.href} href={n.href} className="whitespace-nowrap text-[11px] font-semibold uppercase leading-none tracking-[0.12em] text-tinta transition hover:text-fucsia">
                    {n.label}
                  </Link>
                ),
              )}
            </nav>
          </div>
          <Link href="/" className="text-[1.9rem] leading-none" aria-label="entrehilos, inicio">
            <span className="font-serif font-bold text-fucsia">entre</span><span className="font-serif font-bold italic text-lima">hilos</span>
          </Link>
          <div className="flex items-center gap-1 justify-self-end">
            <nav className="mr-4 hidden items-center gap-6 xl:flex" aria-label="Más">
              {deskNav.slice(3).map((n) => (
                <Link key={n.href} href={n.href} className="whitespace-nowrap text-[11px] font-semibold uppercase leading-none tracking-[0.12em] text-tinta transition hover:text-fucsia">
                  {n.label}
                </Link>
              ))}
            </nav>
            <Link href="/pedido" aria-label="Track your order" className="hidden h-10 items-center gap-1.5 px-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-tinta transition hover:text-fucsia sm:flex">
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden><path d="M3 7.5 12 3l9 4.5v9L12 21l-9-4.5v-9Z" /><path d="m3 7.5 9 4.5 9-4.5M12 12v9" /></svg>
              <span className="hidden xl:inline">Track order</span>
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
              <span className="font-serif font-bold text-fucsia">entre</span><span className="font-serif font-bold italic text-lima">hilos</span>
            </Link>
            <div className="justify-self-end"><CartButton /></div>
          </div>
          <nav className="flex-1 overflow-y-auto px-6 py-8">
            <ul className="space-y-5">
              {nav.map((n) => (
                <li key={n.href}>
                  {n.children ? (
                    <details className="group">
                      <summary className="flex cursor-pointer list-none items-center gap-2 font-serif text-3xl italic lowercase text-tinta [&::-webkit-details-marker]:hidden">
                        {n.label}<Chevron className="h-5 w-5 group-open:rotate-180" />
                      </summary>
                      <ul className="mt-3 space-y-3 border-l border-fucsia/30 pl-4">
                        {n.children.map((c) => (
                          <li key={c.href}><Link href={c.href} onClick={() => setOpen(false)} className="text-lg lowercase text-tinta">{c.label}</Link></li>
                        ))}
                      </ul>
                    </details>
                  ) : (
                    <Link href={n.href} onClick={() => setOpen(false)} className="font-serif text-3xl italic lowercase text-tinta">{n.label}</Link>
                  )}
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
