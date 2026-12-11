"use client";
import { useRef, useState } from "react";
import Link from "next/link";
import { ShopImage } from "../ShopImage";

export type SpottedItem = { id: string; src: string; alt: string; handle: string; href: string; external?: boolean; embed?: string };

/** Alto de la barra de perfil del embed de Instagram: se esconde para que la tarjeta muestre solo el post. */
const IG_HEADER = 54;

/**
 * "seen on u": fotos de clientas reales. Título grande, @cuenta y flechas; tarjetas altas redondeadas con el @ abajo.
 * Se desliza con el dedo en celular y con las flechas en escritorio.
 */
export function SpottedCarousel({ items, instagram }: { items: SpottedItem[]; instagram: string }) {
  const rail = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ start: true, end: items.length <= 1 });
  if (items.length === 0) return null;

  function update() {
    const el = rail.current;
    if (el) setEdges({ start: el.scrollLeft < 8, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 8 });
  }
  function go(dir: 1 | -1) {
    const el = rail.current;
    if (el) el.scrollBy({ left: dir * el.clientWidth * 0.8, behavior: "smooth" });
  }

  const arrow = "flex h-12 w-12 items-center justify-center rounded-full border border-tinta/30 text-lg transition hover:border-tinta disabled:opacity-30 md:h-14 md:w-14";
  return (
    <section className="py-12 md:py-16" aria-labelledby="spotted-titulo">
      <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 md:flex-row md:items-end md:justify-between md:px-8">
        <h2 id="spotted-titulo" className="font-serif text-[2.6rem] font-bold italic lowercase leading-none md:text-[3.25rem]">
          seen on <span className="text-fucsia">u</span>
        </h2>
        <div className="flex items-center gap-3">
          <a href={`https://instagram.com/${instagram}`} target="_blank" rel="noreferrer" className="mr-auto border-b-2 border-tinta pb-0.5 text-base font-semibold md:mr-1">@{instagram}</a>
          <button type="button" onClick={() => go(-1)} disabled={edges.start} aria-label="Anterior" className={`${arrow} hidden md:flex`}>←</button>
          <button type="button" onClick={() => go(1)} disabled={edges.end} aria-label="Siguiente" className={`${arrow} hidden md:flex`}>→</button>
        </div>
      </div>
      <div ref={rail} onScroll={update} className="no-scrollbar mx-auto mt-6 flex max-w-7xl snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 md:scroll-px-8 md:gap-4 md:px-8">
        {items.map((it, i) => {
          const inner = (
            <>
              <ShopImage src={it.src} alt={it.alt} sizes="(min-width: 768px) 24vw, 72vw" priority={false} className="transition duration-500 group-hover:scale-[1.03]" />
              <span aria-hidden className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/55 to-transparent" />
              {it.handle && <span className="absolute bottom-4 left-4 text-sm font-semibold text-white md:text-base">{it.handle}</span>}
            </>
          );
          if (it.embed) {
            return (
              <div key={`${it.id}-${i}`} className="relative aspect-[5/7] w-[72%] shrink-0 snap-start overflow-hidden rounded-2xl bg-tinta sm:w-[44%] md:w-[calc(23.5%)]">
                <iframe
                  src={it.embed}
                  title={it.alt}
                  loading="lazy"
                  scrolling="no"
                  allow="autoplay; encrypted-media; picture-in-picture"
                  className="absolute border-0 bg-white"
                  // El post de Instagram es 4:5: un poco más ancho que la tarjeta (5:7) para llenarla de alto.
                  style={{ top: -IG_HEADER, left: "-6%", width: "112%", height: `calc(100% + ${IG_HEADER + 400}px)` }}
                />
                {it.handle && <span className="pointer-events-none absolute left-3 top-3 rounded-full bg-black/45 px-3 py-1 text-xs font-semibold text-white backdrop-blur">{it.handle}</span>}
              </div>
            );
          }
          const cls = "group relative block aspect-[5/7] w-[72%] shrink-0 snap-start overflow-hidden rounded-2xl bg-fucsia-50 sm:w-[44%] md:w-[calc(23.5%)]";
          return it.external ? (
            <a key={`${it.id}-${i}`} href={it.href} target="_blank" rel="noreferrer" className={cls}>{inner}</a>
          ) : (
            <Link key={`${it.id}-${i}`} href={it.href} className={cls}>{inner}</Link>
          );
        })}
      </div>
      <div className="mt-5 flex justify-end gap-2 px-4 md:hidden">
        <button type="button" onClick={() => go(-1)} disabled={edges.start} aria-label="Anterior" className={arrow}>←</button>
        <button type="button" onClick={() => go(1)} disabled={edges.end} aria-label="Siguiente" className={arrow}>→</button>
      </div>
    </section>
  );
}
