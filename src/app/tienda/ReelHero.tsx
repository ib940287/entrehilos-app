"use client";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ShopImage } from "./ShopImage";

const SLIDE_MS = 5000;

/** Un paso del reel: video vertical (con su foto de portada) o foto. */
export type ReelItem = { src: string; alt: string; video?: boolean; poster?: string | null };

type Props = {
  /** Videos y/o fotos que pasan como historias de Instagram. */
  items: ReelItem[];
  instagram: string;
  eyebrow: string;
  /** Canción de fondo (mp3). Arranca apagada: los navegadores no dejan sonar audio sin que la persona toque. */
  music?: string;
};

const HEART = "M12 21s-7.5-4.6-9.6-9.2C.9 8.4 3 4.5 6.7 4.5c2.1 0 3.6 1.2 5.3 3.1 1.7-1.9 3.2-3.1 5.3-3.1 3.7 0 5.8 3.9 4.3 7.3C19.5 16.4 12 21 12 21z";

/**
 * Portada tipo reel de Instagram (fotos y/o videos), con música de fondo opcional.
 * En escritorio: título grande partido en dos con un teléfono en el centro.
 * En celular: el reel ocupa toda la pantalla y el título va encima, abajo.
 * Cada video pasa solo al terminar; tocar la derecha (o deslizar) pasa al siguiente y la izquierda vuelve.
 */
export function ReelHero({ items, instagram, eyebrow, music }: Props) {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const [progress, setProgress] = useState(0);
  const [liked, setLiked] = useState(false);
  const [burst, setBurst] = useState(0);
  const [sound, setSound] = useState(false);
  const [visible, setVisible] = useState(true);
  const videoRef = useRef<HTMLVideoElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const sectionRef = useRef<HTMLElement>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const count = Math.max(1, items.length);
  const cur = items[i] ?? items[0];

  const go = (dir: 1 | -1) => { setProgress(0); setI((n) => (n + dir + count) % count); };

  // Fotos: avanzan solas como historias (se detienen con pausa o con "reducir movimiento").
  useEffect(() => {
    if (!cur || cur.video || paused || count < 2) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setTimeout(() => go(1), SLIDE_MS);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [i, paused, cur, count]);

  // Video actual: iOS solo arranca solo si muted está puesto como propiedad.
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    v.muted = true;
    v.defaultMuted = true;
    if (!paused) v.play().catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [i]);

  // Música: suena solo si la persona la prendió, el reel no está en pausa y la portada se ve en pantalla.
  useEffect(() => {
    const el = sectionRef.current;
    if (!el || !music) return;
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0.25 });
    io.observe(el);
    return () => io.disconnect();
  }, [music]);

  useEffect(() => {
    const a = audioRef.current;
    if (!a) return;
    a.volume = 0.6;
    if (sound && !paused && visible) a.play().catch(() => setSound(false));
    else a.pause();
  }, [sound, paused, visible]);

  function togglePause() {
    const v = videoRef.current;
    if (v) { if (v.paused) { v.play().catch(() => {}); setPaused(false); } else { v.pause(); setPaused(true); } }
    else setPaused((p) => !p);
  }

  function like() {
    setLiked((l) => !l);
    if (!liked) setBurst((b) => b + 1);
  }

  function onTouchEnd(e: React.TouchEvent) {
    const s = touch.current;
    touch.current = null;
    if (!s) return;
    const dx = e.changedTouches[0].clientX - s.x;
    const dy = e.changedTouches[0].clientY - s.y;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) { e.preventDefault(); go(dx < 0 ? 1 : -1); }
  }

  if (!cur) return null;
  const nextPoster = count > 1 ? items[(i + 1) % count].poster ?? null : null;
  const bg = cur.poster ?? (cur.video ? null : cur.src);
  const icon = "h-4 w-4 md:h-5 md:w-5";
  const side = "flex h-11 w-11 items-center justify-center rounded-full bg-white/20 backdrop-blur";
  const arrow = "flex h-10 w-10 items-center justify-center rounded-full border border-tinta/25 bg-white/70 text-tinta backdrop-blur transition hover:border-tinta";

  return (
    <section ref={sectionRef} className="relative overflow-hidden md:bg-crema" aria-label="Portada">
      {music && <audio ref={audioRef} src={music} loop preload="none" />}
      {/* Fondo difuminado (solo escritorio) */}
      <div aria-hidden className="pointer-events-none absolute inset-0 hidden md:block">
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

      <div className="relative mx-auto grid max-w-7xl items-center md:min-h-[calc(100svh-6.5rem)] md:grid-cols-[1fr_auto_1fr] md:gap-10 md:px-6 md:py-10">
        <p aria-hidden className="hidden text-right font-serif text-[clamp(2.6rem,5.2vw,5rem)] italic leading-[0.95] lowercase text-tinta md:block">
          para las que<br />no nacieron
        </p>

        {/* El teléfono / reel */}
        <div className="relative">
          <div
            className="group relative h-[calc(100svh-6.5rem)] max-h-[860px] min-h-[540px] w-full select-none overflow-hidden bg-tinta md:aspect-[9/16] md:h-[min(74svh,680px)] md:min-h-0 md:w-auto md:rounded-[2.4rem] md:shadow-[0_30px_80px_-20px_rgba(43,45,66,0.45)] md:ring-[6px] md:ring-white"
            onTouchStart={(e) => { touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }; }}
            onTouchEnd={onTouchEnd}
          >
            {cur.video ? (
              <video
                key={cur.src}
                ref={videoRef}
                src={cur.src}
                poster={cur.poster ?? undefined}
                autoPlay
                muted
                playsInline
                loop={count < 2}
                preload="auto"
                aria-label={cur.alt}
                onTimeUpdate={(e) => { const v = e.currentTarget; if (v.duration) setProgress(v.currentTime / v.duration); }}
                onEnded={() => go(1)}
                className="absolute inset-0 h-full w-full object-cover"
              />
            ) : (
              <div key={cur.src} className="absolute inset-0">
                <ShopImage src={cur.src} alt={cur.alt} sizes="(min-width: 768px) 400px, 100vw" priority={i === 0 || undefined} className={paused ? "" : "reel-zoom"} />
              </div>
            )}
            {/* Precarga la portada del siguiente para que el cambio sea inmediato */}
            {nextPoster && <link rel="preload" as="image" href={nextPoster} />}

            <div aria-hidden className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/45 via-transparent to-black/70" />

            {/* Zonas para tocar: izquierda vuelve, derecha pasa al siguiente (como las historias). */}
            {count > 1 && (
              <div className="absolute inset-x-0 bottom-[30%] top-20 flex">
                <button type="button" onClick={() => go(-1)} aria-label="Anterior" className="h-full w-[35%] cursor-w-resize focus:outline-none" />
                <button type="button" onClick={() => go(1)} aria-label="Siguiente" className="h-full flex-1 cursor-e-resize focus:outline-none" />
              </div>
            )}

            {/* Arriba: barras de historia, perfil y pausa */}
            <div className="absolute inset-x-0 top-0 px-3 pt-3 text-white">
              <div className="flex gap-1" aria-hidden>
                {items.map((it, n) => (
                  <span key={`${it.src}-${n}`} className="h-[3px] flex-1 overflow-hidden rounded-full bg-white/35">
                    {n === i && !it.video ? (
                      <span key={`${n}-${i}-${paused}`} className={`block h-full rounded-full bg-white ${paused ? "w-1/2" : "reel-progress"}`} style={{ animationDuration: `${SLIDE_MS}ms` }} />
                    ) : (
                      <span className="block h-full rounded-full bg-white" style={{ width: n < i ? "100%" : n === i ? `${Math.round(progress * 100)}%` : "0%" }} />
                    )}
                  </span>
                ))}
              </div>
              <div className="mt-3 flex items-center gap-2">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white ring-2 ring-fucsia"><Image src="/marca/logo-entre-hilos.png" alt="entrehilos" width={240} height={189} className="h-auto w-[72%]" /></span>
                <span className="text-sm font-semibold">{instagram}</span>
                <span className="text-sm text-white/75">{eyebrow}</span>
                {music && (
                  <button type="button" onClick={() => setSound((on) => !on)} aria-label={sound ? "Silenciar la música" : "Escuchar la música"} aria-pressed={sound} className="relative z-10 ml-auto flex h-9 w-9 items-center justify-center rounded-full bg-black/20 backdrop-blur">
                    {!sound && <span aria-hidden className="absolute inset-0 animate-pulse rounded-full ring-2 ring-white/70" />}
                    {sound ? (
                      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden><path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor" /><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" /></svg>
                    ) : (
                      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden><path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor" /><path d="M17 9l5 6M22 9l-5 6" /></svg>
                    )}
                  </button>
                )}
                <button type="button" onClick={togglePause} aria-label={paused ? "Reproducir" : "Pausar"} className={`relative z-10 ${music ? "" : "ml-auto "}flex h-9 w-9 items-center justify-center rounded-full bg-black/20 backdrop-blur`}>
                  {paused ? (
                    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden><path d="M8 5v14l11-7z" /></svg>
                  ) : (
                    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden><path d="M7 5h3v14H7zM14 5h3v14h-3z" /></svg>
                  )}
                </button>
              </div>
            </div>

            {/* Corazón al dar me gusta */}
            {burst > 0 && (
              <svg key={burst} viewBox="0 0 24 24" aria-hidden className="reel-heart pointer-events-none absolute left-1/2 top-1/2 h-28 w-28 -translate-x-1/2 -translate-y-1/2 fill-fucsia drop-shadow-lg">
                <path d={HEART} />
              </svg>
            )}

            {/* Lado derecho: me gusta, tienda, Instagram */}
            <div className="absolute bottom-[42%] right-3 z-10 flex flex-col gap-3 text-white md:bottom-[40%]">
              <button type="button" onClick={like} aria-label="Me encanta" aria-pressed={liked} className={`${side} transition active:scale-90`}>
                <svg viewBox="0 0 24 24" className={`${icon} ${liked ? "fill-fucsia stroke-fucsia" : "fill-none stroke-current"}`} strokeWidth="1.8" aria-hidden><path d={HEART} /></svg>
              </button>
              <Link href="/coleccion" aria-label="Ver la colección" className={side}>
                <svg viewBox="0 0 24 24" className={icon} fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden><path d="M6 8h12l-1 12H7L6 8z" /><path d="M9 8V6a3 3 0 0 1 6 0v2" /></svg>
              </Link>
              <a href={`https://instagram.com/${instagram}`} target="_blank" rel="noreferrer" aria-label="Instagram de entrehilos" className={side}>
                <svg viewBox="0 0 24 24" className={icon} fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.5" cy="6.5" r="1" fill="currentColor" /></svg>
              </a>
            </div>

            {/* Abajo: etiqueta, título (en celular), botones */}
            <div className="absolute inset-x-0 bottom-0 z-10 p-5 pb-7 text-white md:p-4 md:pb-5">
              <Link href="/clientas" className="inline-flex items-center gap-2 rounded-full bg-black/30 px-3 py-1 text-[11px] uppercase tracking-[0.2em] backdrop-blur">
                <span className="h-1.5 w-1.5 rounded-full bg-lima" aria-hidden />{eyebrow}
              </Link>
              <h1 className="mt-3 font-serif text-[2.6rem] italic leading-[0.95] lowercase md:sr-only">
                para las que no nacieron para vestirse <span className="text-lima">básicas.</span>
              </h1>
              <p className="mt-2 max-w-xs text-sm text-white/90 md:text-[13px]">Bordado a mano en Panamá, bead by bead.</p>
              <div className="mt-4 flex gap-2">
                <Link href="/coleccion" className="rounded-full bg-fucsia px-5 py-3 text-sm font-medium text-white transition hover:bg-fucsia-700 md:px-4 md:py-2.5">Ver la colección</Link>
                <Link href="/bordado-personalizado" className="rounded-full border border-white/80 px-5 py-3 text-sm transition hover:bg-white hover:text-tinta md:px-4 md:py-2.5">Diseña la tuya</Link>
              </div>
            </div>
          </div>
          {count > 1 && (
            <div className="mt-3 hidden items-center justify-center gap-3 md:flex">
              <button type="button" onClick={() => go(-1)} aria-label="Anterior" className={arrow}>←</button>
              <span className="text-[11px] uppercase tracking-[0.25em] text-gris">{i + 1} / {count}</span>
              <button type="button" onClick={() => go(1)} aria-label="Siguiente" className={arrow}>→</button>
            </div>
          )}
        </div>

        <p aria-hidden className="hidden font-serif text-[clamp(2.6rem,5.2vw,5rem)] italic leading-[0.95] lowercase text-tinta md:block">
          para vestirse<br /><span className="text-fucsia">básicas.</span>
        </p>
      </div>
    </section>
  );
}
