"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ShopImage } from "./ShopImage";
import type { BrandPhoto } from "./brand-photos";

const SLIDE_MS = 5000;

type Props = {
  /** Video vertical subido desde el admin. Sin video, el reel pasa las fotos como historias. */
  video: string | null;
  poster: string | null;
  slides: BrandPhoto[];
  instagram: string;
  eyebrow: string;
};

/**
 * Portada tipo reel de Instagram. En escritorio: título grande partido en dos con un teléfono en el centro.
 * En celular: igual que en escritorio pero apilado: título arriba, teléfono al centro y "para vestirse básicas." abajo.
 */
export function ReelHero({ video, poster, slides, instagram, eyebrow }: Props) {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const [liked, setLiked] = useState(false);
  const [burst, setBurst] = useState(0);
  const videoRef = useRef<HTMLVideoElement>(null);
  const count = video ? 1 : Math.max(1, slides.length);

  // Fotos: avanzan solas como historias (se detienen con pausa o con "reducir movimiento").
  useEffect(() => {
    if (video || paused || count < 2) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setTimeout(() => setI((n) => (n + 1) % count), SLIDE_MS);
    return () => clearTimeout(t);
  }, [i, paused, video, count]);

  // iOS solo arranca solo si muted está puesto como propiedad (React lo pone después de cargar).
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    v.muted = true;
    v.defaultMuted = true;
    v.play().catch(() => {});
  }, [video]);

  function togglePause() {
    const v = videoRef.current;
    if (v) { if (v.paused) { v.play().catch(() => {}); setPaused(false); } else { v.pause(); setPaused(true); } }
    else setPaused((p) => !p);
  }

  function like() {
    setLiked(true);
    setBurst((b) => b + 1);
  }

  const bg = poster ?? slides[i]?.src ?? null;

  return (
    <section className="relative overflow-hidden bg-crema" aria-label="Portada">
      {/* Fondo difuminado */}
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <div className="absolute -left-40 top-10 h-[34rem] w-[34rem] rounded-full bg-fucsia-100/70 blur-3xl" />
        <div className="absolute -right-32 bottom-0 h-[30rem] w-[30rem] rounded-full bg-lima-50 blur-3xl" />
        <div className="absolute left-1/3 top-1/2 h-[26rem] w-[26rem] rounded-full bg-lavanda-50 blur-3xl" />
        {bg && (
          <div className="absolute inset-0 scale-125 opacity-35 blur-3xl">
            <ShopImage src={bg} alt="" sizes="40vw" />
          </div>
        )}
        <div className="absolute inset-0 bg-crema/40" />
      </div>

      <div className="relative mx-auto grid max-w-7xl items-center gap-3 px-4 pb-6 pt-4 md:min-h-[calc(100svh-6.5rem)] md:grid-cols-[1fr_auto_1fr] md:gap-10 md:px-6 md:py-10">
        <p aria-hidden className="text-center font-serif text-[clamp(1.9rem,8.5vw,2.6rem)] italic leading-[0.95] lowercase text-tinta md:text-right md:text-[clamp(2.6rem,5.2vw,5rem)]">
          para las que<br />no nacieron
        </p>

        {/* El teléfono / reel */}
        <div className="relative">
          <div
            className="group relative mx-auto aspect-[9/16] h-[clamp(340px,calc(100svh-17.5rem),560px)] overflow-hidden rounded-[2rem] bg-tinta shadow-[0_30px_80px_-20px_rgba(43,45,66,0.45)] ring-[5px] ring-white md:h-[min(78svh,700px)] md:w-auto md:rounded-[2.4rem] md:ring-[6px]"
            onDoubleClick={like}
          >
            {video ? (
              <video
                ref={videoRef}
                src={video}
                poster={poster ?? undefined}
                autoPlay
                muted
                loop
                playsInline
                preload="metadata"
                aria-label="Video de entrehilos: piezas bordadas a mano en Panamá"
                className="absolute inset-0 h-full w-full object-cover"
              />
            ) : (
              slides.map((s, n) => (
                <div key={s.src} className={`absolute inset-0 transition-opacity duration-700 ${n === i ? "opacity-100" : "opacity-0"}`} aria-hidden={n !== i}>
                  <ShopImage src={s.src} alt={s.alt} sizes="(min-width: 768px) 400px, 100vw" priority={n === 0 || undefined} className={n === i && !paused ? "reel-zoom" : ""} />
                </div>
              ))
            )}

            <div aria-hidden className="absolute inset-0 bg-gradient-to-b from-black/45 via-transparent to-black/70" />

            {/* Arriba: barras de historia, perfil y pausa */}
            <div className="absolute inset-x-0 top-0 px-3 pt-3 text-white">
              <div className="flex gap-1" aria-hidden>
                {Array.from({ length: count }, (_, n) => (
                  <span key={n} className="h-[3px] flex-1 overflow-hidden rounded-full bg-white/35">
                    <span
                      key={`${n}-${i}-${paused}`}
                      className={`block h-full rounded-full bg-white ${video ? "w-full" : n < i ? "w-full" : n === i ? (paused ? "w-1/2" : "reel-progress") : "w-0"}`}
                      style={n === i && !video ? { animationDuration: `${SLIDE_MS}ms` } : undefined}
                    />
                  </span>
                ))}
              </div>
              <div className="mt-2.5 flex items-center gap-1.5 md:mt-3 md:gap-2">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white font-serif text-xs font-bold italic text-fucsia ring-2 ring-fucsia md:h-9 md:w-9 md:text-sm">eh</span>
                <span className="truncate text-xs font-semibold md:text-sm">{instagram}</span>
                <span className="hidden whitespace-nowrap text-sm text-white/75 md:inline">{eyebrow}</span>
                <button type="button" onClick={togglePause} aria-label={paused ? "Reproducir" : "Pausar"} className="ml-auto flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-black/20 backdrop-blur md:h-9 md:w-9">
                  {paused ? (
                    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden><path d="M8 5v14l11-7z" /></svg>
                  ) : (
                    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden><path d="M7 5h3v14H7zM14 5h3v14h-3z" /></svg>
                  )}
                </button>
              </div>
            </div>

            {/* Corazón al tocar dos veces */}
            {burst > 0 && (
              <svg key={burst} viewBox="0 0 24 24" aria-hidden className="reel-heart pointer-events-none absolute left-1/2 top-1/2 h-28 w-28 -translate-x-1/2 -translate-y-1/2 fill-fucsia drop-shadow-lg">
                <path d="M12 21s-7.5-4.6-9.6-9.2C.9 8.4 3 4.5 6.7 4.5c2.1 0 3.6 1.2 5.3 3.1 1.7-1.9 3.2-3.1 5.3-3.1 3.7 0 5.8 3.9 4.3 7.3C19.5 16.4 12 21 12 21z" />
              </svg>
            )}

            {/* Lado derecho: me gusta, tienda, Instagram */}
            <div className="absolute bottom-[38%] right-2 flex flex-col gap-2 text-white md:right-3 md:gap-3">
              <button type="button" onClick={() => (liked ? setLiked(false) : like())} aria-label="Me encanta" aria-pressed={liked} className="flex h-8 w-8 items-center justify-center rounded-full bg-white/20 backdrop-blur md:h-11 md:w-11 transition active:scale-90">
                <svg viewBox="0 0 24 24" className={`h-4 w-4 md:h-5 md:w-5 ${liked ? "fill-fucsia stroke-fucsia" : "fill-none stroke-current"}`} strokeWidth="1.8" aria-hidden>
                  <path d="M12 21s-7.5-4.6-9.6-9.2C.9 8.4 3 4.5 6.7 4.5c2.1 0 3.6 1.2 5.3 3.1 1.7-1.9 3.2-3.1 5.3-3.1 3.7 0 5.8 3.9 4.3 7.3C19.5 16.4 12 21 12 21z" />
                </svg>
              </button>
              <Link href="/?ver=coleccion" aria-label="Ver la colección" className="flex h-8 w-8 items-center justify-center rounded-full bg-white/20 backdrop-blur md:h-11 md:w-11">
                <svg viewBox="0 0 24 24" className="h-4 w-4 md:h-5 md:w-5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden><path d="M6 8h12l-1 12H7L6 8z" /><path d="M9 8V6a3 3 0 0 1 6 0v2" /></svg>
              </Link>
              <a href={`https://instagram.com/${instagram}`} target="_blank" rel="noreferrer" aria-label="Instagram de entrehilos" className="flex h-8 w-8 items-center justify-center rounded-full bg-white/20 backdrop-blur md:h-11 md:w-11">
                <svg viewBox="0 0 24 24" className="h-4 w-4 md:h-5 md:w-5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.5" cy="6.5" r="1" fill="currentColor" /></svg>
              </a>
            </div>

            {/* Abajo: etiqueta, título (en celular), botones */}
            <div className="absolute inset-x-0 bottom-0 p-2.5 pb-3 text-white md:p-4 md:pb-5">
              <Link href="/?ver=coleccion" className="inline-flex items-center gap-1.5 rounded-full bg-black/30 px-2.5 py-0.5 text-[9px] uppercase tracking-[0.2em] backdrop-blur md:gap-2 md:px-3 md:py-1 md:text-[11px]">
                <span className="h-1.5 w-1.5 rounded-full bg-lima" aria-hidden />{eyebrow}
              </Link>
              <h1 className="sr-only">
                para las que no nacieron para vestirse <span className="text-lima">básicas.</span>
              </h1>
              <p className="mt-1.5 max-w-xs text-[10.5px] leading-snug text-white/90 md:mt-2 md:text-[13px]">Bordado a mano en Panamá, bead by bead.</p>
              <div className="mt-2.5 flex gap-1.5 md:mt-4 md:gap-2">
                <Link href="/?ver=coleccion" className="whitespace-nowrap rounded-full bg-fucsia px-2.5 py-1.5 text-[10.5px] font-medium text-white transition hover:bg-fucsia-700 md:px-4 md:py-2.5 md:text-sm">Ver la colección</Link>
                <Link href="/?ver=custom" className="whitespace-nowrap rounded-full border border-white/80 px-2.5 py-1.5 text-[10.5px] transition hover:bg-white hover:text-tinta md:px-4 md:py-2.5 md:text-sm">Diseña la tuya</Link>
              </div>
            </div>
          </div>
          <p aria-hidden className="mt-3 hidden text-center text-[11px] uppercase tracking-[0.25em] text-gris md:block">toca dos veces el reel</p>
        </div>

        <p aria-hidden className="text-center font-serif text-[clamp(1.9rem,8.5vw,2.6rem)] italic leading-[0.95] lowercase text-tinta md:text-left md:text-[clamp(2.6rem,5.2vw,5rem)]">
          para vestirse<br /><span className="text-fucsia">básicas.</span>
        </p>
      </div>
    </section>
  );
}
