"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { UgcImage } from "./UgcImage";
import { photoAlt } from "./alt";

export type GalleryPhoto = {
  id: string;
  image_url: string;
  width: number | null;
  height: number | null;
  customer_name: string | null;
  instagram: string | null;
  caption: string | null;
  product_name: string | null;
  product_href: string | null;
};

/** Galería tipo mosaico con filtro por pieza y visor a pantalla completa (flechas, teclado y deslizar). */
export function UgcGallery({ photos }: { photos: GalleryPhoto[] }) {
  const products = useMemo(() => [...new Set(photos.map((p) => p.product_name).filter(Boolean))] as string[], [photos]);
  const [filter, setFilter] = useState<string | null>(null);
  const list = filter ? photos.filter((p) => p.product_name === filter) : photos;
  const [open, setOpen] = useState<number | null>(null);

  return (
    <>
      {products.length > 1 && (
        <div className="no-scrollbar -mx-4 mb-6 flex gap-2 overflow-x-auto px-4 md:justify-center">
          {[null, ...products].map((name) => {
            const on = filter === name;
            return (
              <button
                key={name ?? "todas"}
                type="button"
                onClick={() => setFilter(name)}
                className={`shrink-0 rounded-full border px-4 py-1.5 text-sm transition ${on ? "border-fucsia bg-fucsia text-white" : "border-black/15 bg-white text-tinta hover:border-fucsia hover:text-fucsia"}`}
              >
                {name ?? "Todas"}
              </button>
            );
          })}
        </div>
      )}

      <div className="columns-2 gap-3 md:columns-3 lg:columns-4">
        {list.map((p, i) => (
          <button
            key={p.id}
            type="button"
            onClick={() => setOpen(i)}
            className="ugc-in group relative mb-3 block w-full break-inside-avoid overflow-hidden bg-fucsia-50 text-left"
            style={{ animationDelay: `${Math.min(i, 12) * 60}ms` }}
            aria-label={`Ver foto: ${photoAlt(p)}`}
          >
            <UgcImage src={p.image_url} alt={photoAlt(p)} width={p.width} height={p.height} sizes="(min-width: 1024px) 25vw, (min-width: 768px) 33vw, 50vw" className="transition duration-700 group-hover:scale-[1.04]" />
            {(p.customer_name || p.instagram) && (
              <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/55 to-transparent px-3 pb-2.5 pt-8 text-white opacity-100 transition md:opacity-0 md:group-hover:opacity-100">
                <div className="font-hand text-base leading-tight">{p.customer_name ?? `@${p.instagram}`}</div>
                {p.product_name && <div className="text-[11px] uppercase tracking-[0.15em] text-white/85">{p.product_name}</div>}
              </div>
            )}
          </button>
        ))}
      </div>

      {open !== null && list[open] && (
        <Lightbox photos={list} index={open} onIndex={setOpen} onClose={() => setOpen(null)} />
      )}
    </>
  );
}

function Lightbox({ photos, index, onIndex, onClose }: { photos: GalleryPhoto[]; index: number; onIndex: (i: number) => void; onClose: () => void }) {
  const p = photos[index];
  const n = photos.length;
  const go = useCallback((d: number) => onIndex((index + d + n) % n), [index, n, onIndex]);
  const touchX = useRef<number | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [go, onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Foto de clienta"
      className="fixed inset-0 z-50 flex flex-col bg-tinta/95 backdrop-blur-sm"
      onClick={onClose}
      onTouchStart={(e) => { touchX.current = e.touches[0].clientX; }}
      onTouchEnd={(e) => {
        if (touchX.current === null) return;
        const dx = e.changedTouches[0].clientX - touchX.current;
        if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1);
        touchX.current = null;
      }}
    >
      <div className="flex items-center justify-between px-4 py-3 text-white">
        <span className="text-xs tracking-[0.2em]">{index + 1} / {n}</span>
        <button type="button" onClick={onClose} aria-label="Cerrar" className="flex h-10 w-10 items-center justify-center">
          <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden><path d="M6 6l12 12M18 6 6 18" /></svg>
        </button>
      </div>

      <div className="relative flex min-h-0 flex-1 items-center justify-center px-2 md:px-16">
        {/* eslint-disable-next-line @next/next/no-img-element -- en el visor se muestra la foto completa a su tamaño */}
        <img
          key={p.id}
          src={p.image_url}
          alt={photoAlt(p)}
          onClick={(e) => e.stopPropagation()}
          className="ugc-pop max-h-full max-w-full object-contain shadow-2xl"
        />
        {n > 1 && (
          <>
            <button type="button" onClick={(e) => { e.stopPropagation(); go(-1); }} aria-label="Anterior" className="absolute left-2 top-1/2 hidden h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/25 md:flex">‹</button>
            <button type="button" onClick={(e) => { e.stopPropagation(); go(1); }} aria-label="Siguiente" className="absolute right-2 top-1/2 hidden h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/25 md:flex">›</button>
          </>
        )}
      </div>

      <div className="px-6 pb-8 pt-4 text-center text-white" onClick={(e) => e.stopPropagation()}>
        {(p.customer_name || p.instagram) && (
          <div className="font-hand text-2xl leading-tight text-lima">
            {p.customer_name}
            {p.instagram && (
              <a href={`https://instagram.com/${p.instagram}`} target="_blank" rel="noreferrer nofollow" className="ml-2 font-sans text-sm text-white/80 underline-offset-4 hover:underline">@{p.instagram}</a>
            )}
          </div>
        )}
        {p.caption && <p className="mx-auto mt-1 max-w-md font-serif text-base italic text-white/90">“{p.caption}”</p>}
        {p.product_href && (
          <Link href={p.product_href} className="mt-3 inline-block border border-white px-5 py-2 text-xs uppercase tracking-[0.2em] transition hover:bg-white hover:text-tinta">
            Ver {p.product_name}
          </Link>
        )}
      </div>
    </div>
  );
}
