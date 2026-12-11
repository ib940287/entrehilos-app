"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ProductCard, type ShopProduct } from "./ProductCard";

export type Line = { key: string; label: string; href: string; products: ShopProduct[] };

/** "Elige tu línea": pestañas por tipo de pieza y un carrusel con flechas. */
export function LineTabs({ lines, eyebrow = "las líneas", title = "elige tu línea, sigue el hilo" }: { lines: Line[]; eyebrow?: string; title?: string }) {
  const shown = lines.filter((l) => l.products.length > 0);
  const [active, setActive] = useState(shown[0]?.key);
  const rail = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ start: true, end: false });
  const line = shown.find((l) => l.key === active) ?? shown[0];

  function update() {
    const el = rail.current;
    if (!el) return;
    setEdges({ start: el.scrollLeft < 8, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 8 });
  }
  useEffect(() => {
    rail.current?.scrollTo({ left: 0 });
    update();
  }, [active]);

  function go(dir: 1 | -1) {
    const el = rail.current;
    if (el) el.scrollBy({ left: dir * el.clientWidth * 0.85, behavior: "smooth" });
  }

  if (!line) return null;
  return (
    <section className="py-10 md:py-14" aria-labelledby="lineas-titulo">
      <div className="mx-auto max-w-6xl px-4">
        <p className="flex items-center gap-2 text-[11px] uppercase tracking-[0.25em] text-gris"><span className="h-1.5 w-1.5 rounded-full border border-fucsia" aria-hidden />{eyebrow}</p>
        <h2 id="lineas-titulo" className="mt-2 font-serif text-3xl italic lowercase md:text-4xl">{title}</h2>
        {shown.length > 1 && (
          <div role="tablist" aria-label={title} className="no-scrollbar mt-5 flex gap-7 overflow-x-auto border-b border-black/10">
            {shown.map((l) => (
              <button
                key={l.key}
                type="button"
                role="tab"
                aria-selected={l.key === line.key}
                onClick={() => setActive(l.key)}
                className={`-mb-px shrink-0 border-b-2 pb-3 text-base transition ${l.key === line.key ? "border-tinta font-semibold text-tinta" : "border-transparent text-gris hover:text-tinta"}`}
              >
                {l.label}<sup className="ml-0.5 text-[10px] font-normal text-fucsia">{l.products.length}</sup>
              </button>
            ))}
          </div>
        )}
      </div>
      <div role="tabpanel" aria-label={line.label}>
        <div ref={rail} onScroll={update} className="no-scrollbar mx-auto mt-6 flex max-w-6xl snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-2">
          {line.products.map((p) => <ProductCard key={p.id} p={p} className="w-[72%] shrink-0 snap-start sm:w-[40%] md:w-[calc(25%-9px)]" />)}
        </div>
        <div className="mx-auto mt-5 flex max-w-6xl items-center justify-between px-4">
          <Link href={line.href} className="border-b border-tinta pb-0.5 text-sm font-semibold">Ver todo · {line.label} →</Link>
          <div className="flex gap-2">
            <button type="button" onClick={() => go(-1)} disabled={edges.start} aria-label="Anterior" className="flex h-11 w-11 items-center justify-center rounded-full border border-tinta/30 transition hover:border-tinta disabled:opacity-30">←</button>
            <button type="button" onClick={() => go(1)} disabled={edges.end} aria-label="Siguiente" className="flex h-11 w-11 items-center justify-center rounded-full border border-tinta/30 transition hover:border-tinta disabled:opacity-30">→</button>
          </div>
        </div>
      </div>
    </section>
  );
}
