"use client";
import { useEffect, useRef } from "react";
import Link from "next/link";
import { ShopImage } from "../ShopImage";

export type SpottedItem = { id: string; src: string; alt: string; handle: string; href: string; external?: boolean; video?: boolean; poster?: string };

/**
 * "seen on u": fotos de clientas reales. Título grande, @cuenta y flechas; tarjetas altas redondeadas con el @ abajo.
 * Se desliza solo, despacio y en bucle (la lista va dos veces); se pausa al tocar o pasar el mouse.
 * También se mueve con el dedo y con las flechas.
 */
export function SpottedCarousel({ items, instagram, title, id = "spotted-titulo" }: { items: SpottedItem[]; instagram: string; title?: React.ReactNode; id?: string }) {
  const rail = useRef<HTMLDivElement>(null);
  const paused = useRef(false);
  const resumeAt = useRef(0);
  const loop = items.length > 2;

  useEffect(() => {
    const el = rail.current;
    if (!el || !loop || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let pos = el.scrollLeft;
    let last = performance.now();
    let raf = 0;
    const speed = 28; // px por segundo
    const tick = (now: number) => {
      const dt = Math.min(now - last, 100);
      last = now;
      const half = el.scrollWidth / 2;
      if (paused.current || now < resumeAt.current) {
        pos = el.scrollLeft;
      } else {
        pos += (speed * dt) / 1000;
        if (pos >= half) pos -= half;
        el.scrollLeft = pos;
      }
      if (el.scrollLeft >= half && half > 0) { pos = el.scrollLeft - half; el.scrollLeft = pos; }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [loop]);

  if (items.length === 0) return null;

  function hold(ms = 0) { resumeAt.current = performance.now() + ms; }
  function go(dir: 1 | -1) {
    const el = rail.current;
    if (!el) return;
    hold(4000);
    const half = el.scrollWidth / 2;
    if (loop && dir < 0 && el.scrollLeft < el.clientWidth) el.scrollLeft += half;
    el.scrollBy({ left: dir * el.clientWidth * 0.8, behavior: "smooth" });
  }
  const list = loop ? [...items, ...items] : items;

  const arrow = "flex h-12 w-12 items-center justify-center rounded-full border border-tinta/30 text-lg transition hover:border-tinta disabled:opacity-30 md:h-14 md:w-14";
  return (
    <section className="py-12 md:py-16" aria-labelledby={id}>
      <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 md:flex-row md:items-end md:justify-between md:px-8">
        <h2 id={id} className="font-serif text-[2.6rem] font-bold italic lowercase leading-none md:text-[3.25rem]">
          {title ?? <>seen on <span className="text-fucsia">u</span></>}
        </h2>
        <div className="flex items-center gap-3">
          <a href={`https://instagram.com/${instagram}`} target="_blank" rel="noreferrer" className="mr-auto border-b-2 border-tinta pb-0.5 text-base font-semibold md:mr-1">@{instagram}</a>
          <button type="button" onClick={() => go(-1)} aria-label="Anterior" className={`${arrow} hidden md:flex`}>←</button>
          <button type="button" onClick={() => go(1)} aria-label="Siguiente" className={`${arrow} hidden md:flex`}>→</button>
        </div>
      </div>
      <div
        ref={rail}
        onPointerEnter={(e) => { if (e.pointerType === "mouse") paused.current = true; }}
        onPointerLeave={(e) => { if (e.pointerType === "mouse") { paused.current = false; hold(800); } }}
        onTouchStart={() => { paused.current = true; }}
        onTouchEnd={() => { paused.current = false; hold(3000); }}
        onWheel={() => hold(3000)}
        className="no-scrollbar mx-auto mt-6 flex max-w-7xl gap-3 overflow-x-auto px-4 md:gap-4 md:px-8"
      >
        {list.map((it, i) => {
          const copy = i >= items.length;
          const inner = (
            <>
              {it.video ? (
                <AutoVideo src={it.src} poster={it.poster} alt={it.alt} />
              ) : (
                <ShopImage src={it.src} alt={it.alt} sizes="(min-width: 768px) 24vw, 72vw" priority={false} className="transition duration-500 group-hover:scale-[1.03]" />
              )}
              <span aria-hidden className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/55 to-transparent" />
              {it.handle && <span className="absolute bottom-4 left-4 text-sm font-semibold text-white md:text-base">{it.handle}</span>}
            </>
          );
          const cls = "group relative block aspect-[5/7] w-[72%] shrink-0 overflow-hidden rounded-2xl bg-fucsia-50 sm:w-[44%] md:w-[calc(23.5%)]";
          return it.external ? (
            <a key={`${it.id}-${i}`} href={it.href} target="_blank" rel="noreferrer" className={cls} aria-hidden={copy || undefined} tabIndex={copy ? -1 : undefined}>{inner}</a>
          ) : (
            <Link key={`${it.id}-${i}`} href={it.href} className={cls} aria-hidden={copy || undefined} tabIndex={copy ? -1 : undefined}>{inner}</Link>
          );
        })}
      </div>
      <div className="mt-5 flex justify-end gap-2 px-4 md:hidden">
        <button type="button" onClick={() => go(-1)} aria-label="Anterior" className={arrow}>←</button>
        <button type="button" onClick={() => go(1)} aria-label="Siguiente" className={arrow}>→</button>
      </div>
    </section>
  );
}

/** Video que arranca solo (sin sonido) cuando entra en pantalla; iOS pide muted como propiedad, no solo atributo. */
function AutoVideo({ src, poster, alt }: { src: string; poster?: string; alt: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    v.muted = true;
    v.defaultMuted = true;
    const play = () => { v.play().catch(() => {}); };
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) play(); else v.pause(); }, { threshold: 0.2 });
    io.observe(v);
    return () => io.disconnect();
  }, []);
  return (
    <video ref={ref} src={src} poster={poster} aria-label={alt} autoPlay muted loop playsInline preload="metadata" className="absolute inset-0 h-full w-full object-cover" />
  );
}
