"use client";
import { useEffect, useRef, useState } from "react";
import { ShopImage } from "./ShopImage";
import type { ProductPhoto } from "./product-photos";
import { onVariantPhoto } from "./variant-photo";

/**
 * Galería de la página del producto: se desliza en celular, flechas en escritorio y puntitos abajo.
 * Cuando la clienta elige un color que tiene foto amarrada, salta a esa foto.
 */
export function ProductGallery({ photos }: { photos: ProductPhoto[] }) {
  const [i, setI] = useState(0);
  const track = useRef<HTMLDivElement>(null);
  const many = photos.length > 1;

  const goTo = (n: number) => {
    const el = track.current;
    if (!el) return;
    const next = (n + photos.length) % photos.length;
    el.scrollTo({ left: next * el.clientWidth, behavior: "smooth" });
  };

  useEffect(() => onVariantPhoto((src) => {
    const n = photos.findIndex((ph) => ph.src === src);
    const el = track.current;
    if (n < 0 || !el) return;
    el.scrollTo({ left: n * el.clientWidth, behavior: "smooth" });
    // En celular la foto queda arriba de los colores: si casi no se ve, sube un poco para que se vea.
    const r = el.getBoundingClientRect();
    const visible = Math.max(0, Math.min(r.bottom, window.innerHeight) - Math.max(r.top, 0));
    if (visible < r.height * 0.35) el.scrollIntoView({ behavior: "smooth", block: "start" });
  }), [photos]);

  const arrow = "absolute top-1/2 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/80 text-tinta shadow backdrop-blur transition hover:bg-white md:flex";

  return (
    <div className="relative h-full w-full">
      <div
        ref={track}
        onScroll={(e) => { const el = e.currentTarget; setI(Math.round(el.scrollLeft / Math.max(1, el.clientWidth))); }}
        className="flex h-full w-full snap-x snap-mandatory overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {photos.map((ph, n) => (
          <div key={ph.src} className="relative h-full w-full shrink-0 snap-center">
            <ShopImage src={ph.src} alt={ph.alt} sizes="(min-width: 768px) 50vw, 100vw" priority={n === 0 || undefined} />
          </div>
        ))}
      </div>
      {many && (
        <>
          <button type="button" onClick={() => goTo(i - 1)} aria-label="Foto anterior" className={`${arrow} left-3`}>←</button>
          <button type="button" onClick={() => goTo(i + 1)} aria-label="Foto siguiente" className={`${arrow} right-3`}>→</button>
          <div className="absolute inset-x-0 bottom-3 flex justify-center gap-1.5">
            {photos.map((ph, n) => (
              <button key={ph.src} type="button" onClick={() => goTo(n)} aria-label={`Ver foto ${n + 1} de ${photos.length}`} aria-current={n === i || undefined}
                className={`h-2 rounded-full transition-all ${n === i ? "w-5 bg-white" : "w-2 bg-white/60"}`} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
