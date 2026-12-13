"use client";
import { useSyncExternalStore } from "react";

export type TrackStep = { title: string; text: string; date?: string | null };

const N_SEEDS = 7; // cuentas pequeñas entre cada bead grande
const DUR = 2.6; // segundos que tarda el hilo en llegar

type Geo = { w: number; h: number; vertical: boolean };
const H: Geo = { w: 1000, h: 180, vertical: false };
const ROW = 140; // alto por etapa en celular (px)
const COL = 92; // ancho de la columna del hilo en celular (px)
/** Geometría vertical con la misma proporción que su caja: así los textos quedan a la altura de cada bead. */
const vGeo = (n: number): Geo => ({ w: 150, h: Math.round((150 * ROW * n) / COL), vertical: true });

/** Punto del hilo en t (0..1): una onda suave que cruza los beads grandes (uno por etapa) en t = k / segs. */
function point(g: Geo, t: number, segs: number): [number, number] {
  const wave = Math.sin(segs * Math.PI * t);
  if (g.vertical) {
    const top = 50, bottom = g.h - 50;
    return [g.w / 2 + 42 * wave, top + (bottom - top) * t];
  }
  // Cada bead queda centrado sobre su columna de texto.
  const left = g.w / (2 * (segs + 1)), right = g.w - left;
  return [left + (right - left) * t, g.h / 2 + 46 * wave];
}
/** El hilo como path + su largo real (Chrome no escala bien el dash con pathLength). */
function pathD(g: Geo, segs: number) {
  const pts: string[] = [];
  let len = 0;
  let prev: [number, number] | null = null;
  for (let i = 0; i <= 240; i++) {
    const p = point(g, i / 240, segs);
    if (prev) len += Math.hypot(p[0] - prev[0], p[1] - prev[1]);
    prev = p;
    pts.push(`${i ? "L" : "M"}${p[0].toFixed(1)} ${p[1].toFixed(1)}`);
  }
  return { d: pts.join(" "), len: Math.ceil(len) };
}

function Thread({ g, segs, progress, current, done, play }: { g: Geo; segs: number; progress: number; current: number; done: boolean; play: boolean }) {
  const { d, len } = pathD(g, segs);
  const seeds: number[] = [];
  for (let s = 0; s < segs; s++) for (let k = 1; k <= N_SEEDS; k++) seeds.push((s + k / (N_SEEDS + 1)) / segs);
  const big = Array.from({ length: segs + 1 }, (_, i) => i / segs);
  const dur = play ? DUR : 0.001;
  const id = g.vertical ? "v" : "h";
  const R = g.vertical ? 18 : 22;

  return (
    <svg viewBox={`0 0 ${g.w} ${g.h}`} className="h-full w-full overflow-visible" role="img" aria-label="Avance de tu pedido">
      <defs>
        <radialGradient id={`bead-on-${id}`} cx="35%" cy="30%" r="75%">
          <stop offset="0%" stopColor="#ff8db5" />
          <stop offset="55%" stopColor="#ec1763" />
          <stop offset="100%" stopColor="#a50c43" />
        </radialGradient>
        <radialGradient id={`bead-off-${id}`} cx="35%" cy="30%" r="75%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="100%" stopColor="#efeae6" />
        </radialGradient>
        <radialGradient id={`seed-on-${id}`} cx="35%" cy="30%" r="80%">
          <stop offset="0%" stopColor="#f3f7a0" />
          <stop offset="100%" stopColor="#a9b01c" />
        </radialGradient>
        <filter id={`soft-${id}`} x="-50%" y="-50%" width="200%" height="200%">
          <feDropShadow dx="0" dy="2" stdDeviation="2.5" floodColor="#2b2d42" floodOpacity="0.18" />
        </filter>
      </defs>

      {/* el patrón por coser */}
      <path d={d} fill="none" stroke="#2b2d42" strokeOpacity="0.18" strokeWidth="2" strokeDasharray="2 9" strokeLinecap="round" />

      {/* el hilo fucsia que ya pasó */}
      <path
        d={d}
        fill="none"
        stroke="#ec1763"
        strokeWidth={g.vertical ? 4 : 5}
        strokeLinecap="round"
        strokeDasharray={`${len} ${len}`}
        style={{ strokeDashoffset: len * (1 - progress), animation: `eh-thread ${dur}s cubic-bezier(.45,.05,.25,1) both`, ["--eh-from" as string]: len, ["--eh-to" as string]: len * (1 - progress) }}
      />

      {/* cuentas pequeñas: se encienden cuando el hilo las atraviesa */}
      {seeds.map((t) => {
        const [x, y] = point(g, t, segs);
        const on = t <= progress;
        return (
          <circle
            key={t}
            cx={x}
            cy={y}
            r={g.vertical ? 6 : 7}
            fill={on ? `url(#seed-on-${id})` : "#fff"}
            stroke={on ? "#8f961a" : "#2b2d42"}
            strokeOpacity={on ? 0.6 : 0.15}
            strokeWidth="1.5"
            className={on ? "eh-seed" : undefined}
            style={on ? { animationDelay: `${(t / Math.max(progress, 0.01)) * dur * 0.9}s`, animationDuration: play ? ".45s" : "0s" } : undefined}
          />
        );
      })}

      {/* beads grandes = etapas */}
      {big.map((t, i) => {
        const [x, y] = point(g, t, segs);
        const reached = i <= current;
        const isNow = i === current && !done;
        return (
          <g key={i} filter={`url(#soft-${id})`}>
            {isNow && <circle cx={x} cy={y} r={R} fill="none" stroke="#ec1763" strokeWidth="2" className="eh-pulse" />}
            <circle
              cx={x}
              cy={y}
              r={R}
              fill={reached ? `url(#bead-on-${id})` : `url(#bead-off-${id})`}
              stroke={reached ? "#a50c43" : "#2b2d42"}
              strokeOpacity={reached ? 0.5 : 0.18}
              strokeWidth="1.5"
              strokeDasharray={reached ? undefined : "4 4"}
              className={reached ? "eh-bead" : undefined}
              style={reached ? { animationDelay: `${progress ? (t / progress) * dur * 0.92 : 0}s`, animationDuration: play ? ".6s" : "0s" } : undefined}
            />
            {/* brillo y agujero del bead */}
            <ellipse cx={x - R * 0.35} cy={y - R * 0.4} rx={R * 0.28} ry={R * 0.16} fill="#fff" opacity={reached ? 0.55 : 0.9} transform={`rotate(-30 ${x - R * 0.35} ${y - R * 0.4})`} />
            {i < current || (done && i === segs) ? (
              <path d={`M${x - R * 0.36} ${y + 1} l${R * 0.25} ${R * 0.26} l${R * 0.5} ${-R * 0.52}`} fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
            ) : (
              <circle cx={x} cy={y} r={R * 0.2} fill={reached ? "#7a0832" : "#2b2d42"} opacity={reached ? 0.55 : 0.12} />
            )}
          </g>
        );
      })}

      {/* la aguja que va cosiendo */}
      {!done && (
        <g>
          <g className="eh-needle">
            <line x1="-26" y1="0" x2="16" y2="0" stroke="#6c7286" strokeWidth="3" strokeLinecap="round" />
            <path d="M16 -2.2 L26 0 L16 2.2 Z" fill="#6c7286" />
            <ellipse cx="-20" cy="0" rx="4.5" ry="1.6" fill="#fffaf7" />
          </g>
          <animateMotion dur={`${dur}s`} fill="freeze" rotate="auto" keyPoints={`0;${Math.max(progress, 0.001)}`} keyTimes="0;1" calcMode="spline" keySplines=".45 .05 .25 1" path={d} />
        </g>
      )}
    </svg>
  );
}

const MOTION = "(prefers-reduced-motion: reduce)";
function subscribeMotion(cb: () => void) {
  const m = window.matchMedia(MOTION);
  m.addEventListener("change", cb);
  return () => m.removeEventListener("change", cb);
}
const reducedMotion = () => window.matchMedia(MOTION).matches;

/** Hilo fucsia que atraviesa los beads hasta la etapa actual del pedido. */
export function ThreadTracker({ steps, current, done }: { steps: TrackStep[]; current: number; done: boolean }) {
  const play = !useSyncExternalStore(subscribeMotion, reducedMotion, () => false);
  // Hasta un poco más allá del bead actual: se ve que ya está trabajando en esa etapa.
  const segs = steps.length - 1;
  const V = vGeo(steps.length);
  const progress = done ? 1 : Math.min(1, current / segs + (current < segs ? 0.05 : 0));

  return (
    <div>
      {/* escritorio: horizontal */}
      <div className="hidden md:block">
        <div className="relative mx-auto aspect-[1000/180] w-full">
          <Thread g={H} segs={segs} progress={progress} current={current} done={done} play={play} />
        </div>
        <ol className="relative mt-2 grid gap-3" style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }}>
          {steps.map((s, i) => (
            <li key={s.title} className={`text-center transition ${i > current ? "opacity-45" : ""}`}>
              <p className={`text-[11px] font-semibold uppercase tracking-[0.2em] ${i === current ? "text-fucsia" : "text-gris"}`}>Paso {i + 1}</p>
              <p className="mt-1 font-serif text-lg font-bold lowercase italic">{s.title}</p>
              <p className="mx-auto mt-1 max-w-[16rem] text-sm text-gris">{s.text}</p>
              {s.date && i <= current && <p className="mt-1 font-hand text-sm text-lavanda">{s.date}</p>}
            </li>
          ))}
        </ol>
      </div>

      {/* celular: vertical */}
      <div className="relative grid md:hidden" style={{ height: ROW * steps.length, gridTemplateColumns: `${COL}px 1fr` }}>
        <div className="h-full"><Thread g={V} segs={segs} progress={progress} current={current} done={done} play={play} /></div>
        <ol className="relative h-full">
          {steps.map((s, i) => (
            <li
              key={s.title}
              className={`absolute left-2 right-0 -translate-y-4 transition ${i > current ? "opacity-45" : ""}`}
              style={{ top: `${((50 + ((V.h - 100) * i) / segs) / V.h) * 100}%` }}
            >
              <p className={`text-[10px] font-semibold uppercase tracking-[0.2em] ${i === current ? "text-fucsia" : "text-gris"}`}>Paso {i + 1}</p>
              <p className="font-serif text-lg font-bold lowercase italic leading-tight">{s.title}</p>
              <p className="mt-0.5 text-sm leading-snug text-gris">{s.text}</p>
              {s.date && i <= current && <p className="font-hand text-sm text-lavanda">{s.date}</p>}
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
