"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Stars } from "./Stars";
import { UgcImage } from "./UgcImage";
import type { ReviewView } from "./Reviews";

/** Testimonios del inicio: una reseña a la vez con foto, cambia sola cada 7 s (pausa al tocar o pasar el mouse). */
export function TestimonialCarousel({ reviews, avg, count }: { reviews: ReviewView[]; avg: number; count: number }) {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const touchX = useRef<number | null>(null);
  const n = reviews.length;

  useEffect(() => {
    if (n < 2 || paused) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setI((x) => (x + 1) % n), 7000);
    return () => clearInterval(t);
  }, [n, paused]);

  if (n === 0) return null;
  const r = reviews[i];
  const go = (d: number) => setI((x) => (x + d + n) % n);

  return (
    <section className="mx-auto mt-6 max-w-6xl px-4" aria-roledescription="carrusel" aria-label="Lo que dicen nuestras clientas">
      <div
        className="relative overflow-hidden bg-lavanda-50"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        onTouchStart={(e) => { setPaused(true); touchX.current = e.touches[0].clientX; }}
        onTouchEnd={(e) => {
          if (touchX.current !== null) {
            const dx = e.changedTouches[0].clientX - touchX.current;
            if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1);
          }
          touchX.current = null;
        }}
      >
        <div className={`grid items-stretch ${r.photo_url ? "md:grid-cols-[2fr_3fr]" : ""}`}>
          {r.photo_url && (
            <div key={`f-${r.id}`} className="ugc-fade relative min-h-[320px] md:min-h-[440px]">
              <div className="absolute inset-0 [&>div]:!aspect-auto [&>div]:h-full">
                <UgcImage src={r.photo_url} alt={`${r.author_name} con su pieza EntreHilos`} sizes="(min-width: 768px) 40vw, 100vw" />
              </div>
            </div>
          )}
          <div className="relative flex flex-col justify-center px-6 py-10 md:px-12">
            <span aria-hidden className="pointer-events-none absolute right-6 top-0 select-none font-serif text-[9rem] italic leading-none text-fucsia/15">”</span>
            <h2 className="font-serif text-3xl font-bold italic lowercase">lo que dicen ellas</h2>
            {count > 1 && (
              <div className="mt-1 flex items-center gap-2 text-xs uppercase tracking-[0.15em] text-gris">
                <Stars rating={avg} /> {avg.toFixed(1)} · {count} reseñas
              </div>
            )}
            <div key={r.id} className="ugc-fade mt-6" aria-live="polite">
              {count <= 1 && <Stars rating={r.rating} className="mb-3" />}
              <blockquote className={`font-serif italic leading-relaxed ${r.body.length < 140 ? "text-2xl md:text-3xl" : "text-lg md:text-xl"}`}>“{r.body}”</blockquote>
              <div className="mt-5 font-hand text-2xl text-lavanda">{r.author_name}</div>
              <div className="text-[11px] uppercase tracking-[0.15em] text-gris">
                {[r.location, r.product_name].filter(Boolean).join(" · ")}
              </div>
            </div>
            <div className="mt-8 flex items-center justify-between gap-4">
              {n > 1 ? (
                <div className="flex items-center gap-3">
                  <button type="button" onClick={() => go(-1)} aria-label="Reseña anterior" className="flex h-9 w-9 items-center justify-center rounded-full border border-tinta/30 transition hover:border-fucsia hover:text-fucsia">‹</button>
                  <div className="flex gap-1.5">
                    {reviews.map((x, k) => (
                      <button key={x.id} type="button" onClick={() => setI(k)} aria-label={`Ver reseña ${k + 1}`} className={`h-1.5 rounded-full transition-all ${k === i ? "w-6 bg-fucsia" : "w-1.5 bg-tinta/25"}`} />
                    ))}
                  </div>
                  <button type="button" onClick={() => go(1)} aria-label="Siguiente reseña" className="flex h-9 w-9 items-center justify-center rounded-full border border-tinta/30 transition hover:border-fucsia hover:text-fucsia">›</button>
                </div>
              ) : <span />}
              <Link href="/clientas#reviews" className="text-sm underline underline-offset-4">Ver todas</Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
