import Link from "next/link";
import { SALE, saleRunning } from "@/lib/sale";
import { SaleCountdown } from "./SaleCountdown";

/** Portada durante el end of year sale: el descuento en grande y un link a toda la tienda. Se quita sola al terminar. */
export function SaleHero() {
  if (!saleRunning()) return null;
  return (
    <section aria-labelledby="sale-hero-title">
      <div className="bg-fucsia px-4 py-5 text-white md:px-8 md:py-8">
        <div className="relative mx-auto max-w-3xl overflow-hidden rounded-[1.75rem] border-2 border-dashed border-lima px-6 py-9 text-center md:py-12">
          <span aria-hidden className="absolute left-4 top-3 text-lg text-lima">❄</span>
          <span aria-hidden className="absolute right-5 top-4 text-lg text-lima">✿</span>
          <span aria-hidden className="absolute bottom-4 left-6 text-lg text-lima">✦</span>
          <span aria-hidden className="absolute bottom-3 right-4 text-lg text-lima">❄</span>

          <p className="font-hand text-base text-white/90">bordado a mano, bead by bead</p>
          <div className="mt-2 flex items-center justify-center gap-2">
            <div className="text-left">
              <div className="text-sm font-semibold uppercase tracking-[0.3em] text-white/90">hasta</div>
              <div className="font-serif text-[9rem] font-black leading-none text-white md:text-[12rem]">{SALE.pct}</div>
            </div>
            <div className="self-end pb-3 text-left font-serif leading-[0.85] text-lima">
              <div className="text-6xl font-black md:text-7xl">%</div>
              <div className="text-5xl font-black italic md:text-6xl">off</div>
            </div>
          </div>
          <p className="mt-2 text-sm text-white/95">en piezas seleccionadas · code: <span className="font-mono font-bold tracking-[0.15em]">{SALE.code}</span></p>
          <h2 id="sale-hero-title" className="mt-5 font-serif text-4xl font-bold italic leading-none md:text-5xl">end of year sale!</h2>
          <Link href="/?ver=todo" className="mt-7 inline-block whitespace-nowrap rounded-full bg-white px-7 py-3 text-[13px] font-bold uppercase tracking-[0.14em] text-fucsia ring-4 ring-lima transition hover:bg-crema">
            Ver todos los productos
          </Link>
          <SaleCountdown className="mt-7" />
        </div>
      </div>
      <p className="bg-lima px-4 py-2.5 text-center text-xs font-semibold text-tinta">hasta el 24 de diciembre · retiro gratis en El Cangrejo o Tumba Muerto</p>
    </section>
  );
}
