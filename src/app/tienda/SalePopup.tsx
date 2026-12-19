"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { SaleCountdown } from "./SaleCountdown";
import { SALE, SALE_CODE_KEY, saleRunning } from "@/lib/sale";

const SEEN_KEY = "entrehilos-sale-visto";
/** Primera vez a los pocos segundos de entrar; después vuelve a salir, hasta 3 veces al día con 20 min entre una y otra. */
const FIRST_MS = 9000;
const GAP_MS = 20 * 60 * 1000;
const PER_DAY = 3;

function seen(): number[] {
  try {
    const raw = JSON.parse(localStorage.getItem(SEEN_KEY) ?? "[]");
    return Array.isArray(raw) ? raw.filter((n) => typeof n === "number" && Date.now() - n < 864e5) : [];
  } catch { return []; }
}
function markSeen() {
  try { localStorage.setItem(SEEN_KEY, JSON.stringify([...seen(), Date.now()])); } catch { /* modo privado */ }
}

/**
 * Pop-up del end of year sale (aparte del de 10%). Sale varias veces mientras dure el sale, nunca encima de otro
 * pop-up ni en el checkout/pago. Muestra el 15% solo cuando ya está activo en los precios.
 */
export function SalePopup() {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [claimed, setClaimed] = useState(false);
  const [copied, setCopied] = useState(false);
  const blocked = path.startsWith("/tienda/checkout") || path.startsWith("/tienda/gracias") || path.startsWith("/pedido") || path.startsWith("/tienda/pedido") || path.startsWith("/pagar");

  useEffect(() => {
    if (blocked || !saleRunning()) return;
    const enteredAt = Date.now();
    const t = setInterval(() => {
      if (Date.now() - enteredAt < FIRST_MS) return;
      if (document.querySelector('[role="dialog"][aria-modal="true"]')) return; // el pop-up del 10% u otro está abierto
      const s = seen();
      if (s.length >= PER_DAY || (s.length && Date.now() - Math.max(...s) < GAP_MS)) return;
      markSeen();
      setOpen(true);
    }, 3000);
    return () => clearInterval(t);
  }, [blocked]);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => { document.body.style.overflow = prev; window.removeEventListener("keydown", onKey); };
  }, [open]);

  if (!open) return null;
  const close = () => setOpen(false);
  function claim() {
    try { localStorage.setItem(SALE_CODE_KEY, SALE.code); } catch { /* modo privado */ }
    setClaimed(true);
  }
  async function copy() {
    try { await navigator.clipboard.writeText(SALE.code); setCopied(true); } catch { /* sin permiso */ }
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-5 backdrop-blur-[2px]" onClick={close} role="dialog" aria-modal="true" aria-labelledby="sale-title">
      <div className="relative max-h-full w-full max-w-[330px] overflow-y-auto rounded-3xl bg-white pb-5 text-center text-tinta shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <button onClick={close} aria-label="Cerrar" className="absolute right-3 top-3 z-20 flex h-7 w-7 items-center justify-center rounded-full bg-white/90 text-lg leading-none text-lavanda shadow-sm">×</button>
        <h2 id="sale-title" className="sr-only">end of year sale: hasta {SALE.pct}% off en productos seleccionados, code {SALE.code}</h2>
        <SaleArt />

        <div className="px-6">
          <SaleCountdown tone="blanco" className="-mt-1" />

          {claimed ? (
            <div className="sale-reveal mt-4">
              <p className="text-sm font-bold text-fucsia">✿ {copied ? "¡código copiado y guardado!" : "¡código guardado!"}</p>
              <p className="mt-0.5 text-xs text-gris">{SALE.code} se aplica solo al pagar</p>
              <Link href="/?ver=todo" onClick={close} className="mt-3 block rounded-full bg-fucsia py-2.5 text-sm font-bold text-white transition hover:bg-fucsia-700">
                ir a comprar
              </Link>
            </div>
          ) : (
            <button type="button" onClick={() => { claim(); copy(); }} className="mt-4 block w-full rounded-full bg-fucsia py-2.5 text-sm font-bold text-white transition hover:bg-fucsia-700">
              reclamar mi {SALE.pct}%
            </button>
          )}
          <button type="button" onClick={close} className="mt-2.5 text-xs text-gris underline underline-offset-4">ahora no</button>
        </div>
      </div>
    </div>
  );
}

/** Estrella de 8 puntas (4 largas + 4 diagonales más cortas), como en el arte del sale. */
function Star({ x, y, r, color }: { x: number; y: number; r: number; color: string }) {
  return (
    <g transform={`translate(${x} ${y})`} fill={color}>
      {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => {
        const len = a % 90 === 0 ? r : r * 0.82;
        return <ellipse key={a} cx={len / 2} cy={0} rx={len / 2} ry={r * 0.11} transform={`rotate(${a})`} />;
      })}
    </g>
  );
}

const PETALS = 16;
/** Arte del pop-up, igual al diseño de Ibrahim: flor fucsia, texto en arco y estrellitas en las esquinas. */
function SaleArt() {
  const cx = 200, cy = 272;
  return (
    <svg viewBox="0 0 400 470" className="block w-full" aria-hidden="true">
      <defs>
        <path id="sale-arc" d="M 100 86 Q 200 22 300 86" />
      </defs>
      <Star x={34} y={50} r={44} color="#f47b2a" />
      <Star x={356} y={86} r={24} color="#cfe9ee" />
      <Star x={6} y={418} r={40} color="#f7c6da" />
      <Star x={392} y={418} r={38} color="#5568af" />

      <text className="font-sans" fill="#5568af" fontSize="25" fontWeight="800" letterSpacing="0.5">
        <textPath href="#sale-arc" startOffset="50%" textAnchor="middle">end of year sale</textPath>
      </text>

      <g fill="#ec1763">
        <circle cx={cx} cy={cy} r={118} />
        {Array.from({ length: PETALS }, (_, i) => {
          const a = (360 / PETALS) * i - 90;
          const len = i % 2 === 0 ? 188 : 170;
          return <ellipse key={i} cx={cx + len / 2} cy={cy} rx={len / 2} ry={27} transform={`rotate(${a} ${cx} ${cy})`} />;
        })}
      </g>

      <g textAnchor="start">
        <text x={124} y={204} className="font-sans" fill="#fff" fontSize="27" fontWeight="800">UP TO</text>
        <text x={121} y={287} className="font-serif" fill="#cdd629" fontSize="92" fontWeight="900" letterSpacing="-4" style={{ fontVariantNumeric: "lining-nums" }}>15</text>
        <text x={216} y={262} className="font-serif" fill="#cdd629" fontSize="60" fontWeight="900" style={{ fontVariantNumeric: "lining-nums" }}>%</text>
        <text x={218} y={289} className="font-sans" fill="#fff" fontSize="27" fontWeight="800">OFF</text>
      </g>
      <text x={200} y={307} textAnchor="middle" className="font-sans" fill="#fff" fontSize="10.5" fontWeight="800">en productos seleccionados</text>
      <rect x={134} y={317} width={132} height={26} rx={13} fill="#cdd629" stroke="#fff" strokeWidth="0.8" />
      <text x={200} y={335.5} textAnchor="middle" className="font-sans" fill="#fff" fontSize="15" fontWeight="800">code: {SALE.code}</text>
    </svg>
  );
}
