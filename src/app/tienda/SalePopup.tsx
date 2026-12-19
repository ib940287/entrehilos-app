"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ShopImage } from "./ShopImage";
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

const FLAKES = [
  { l: "6%", d: "0s", s: "7s", c: "❄" }, { l: "18%", d: "2.5s", s: "9s", c: "✿" }, { l: "31%", d: "1s", s: "8s", c: "✦" },
  { l: "46%", d: "3.5s", s: "10s", c: "❄" }, { l: "60%", d: "0.5s", s: "7.5s", c: "✿" }, { l: "73%", d: "2s", s: "9.5s", c: "❄" },
  { l: "86%", d: "4s", s: "8.5s", c: "✦" }, { l: "94%", d: "1.5s", s: "11s", c: "✿" },
];

/**
 * Pop-up del end of year sale (aparte del de 10%). Sale varias veces mientras dure el sale, nunca encima de otro
 * pop-up ni en el checkout/pago. Muestra el 15% solo cuando ya está activo en los precios.
 */
export function SalePopup({ image, alt }: { image: string | null; alt: string }) {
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
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/55 p-5 backdrop-blur-[2px]" onClick={close} role="dialog" aria-modal="true" aria-labelledby="sale-title">
      <div className="sale-pop relative max-h-[92vh] w-full max-w-[350px] overflow-y-auto overflow-x-hidden rounded-3xl bg-fucsia text-white shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <button onClick={close} aria-label="Cerrar" className="absolute right-3 top-3 z-20 flex h-8 w-8 items-center justify-center rounded-full bg-black/30 text-xl leading-none text-white backdrop-blur">×</button>

        {image && (
          <div className="relative aspect-[16/10]">
            <ShopImage src={image} alt={alt} sizes="350px" className="object-[center_58%]" />
            <div className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-b from-transparent to-fucsia" />
          </div>
        )}

        <div aria-hidden className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
          {FLAKES.map((f, i) => (
            <span key={i} className="sale-flake absolute -top-4 text-sm text-lima/80" style={{ left: f.l, animationDelay: f.d, animationDuration: f.s }}>{f.c}</span>
          ))}
        </div>

        <div className="relative z-10 px-6 pb-9 pt-1 text-center">
          <div className="font-serif text-xl leading-none"><span className="font-bold text-white">entre</span><span className="font-bold italic text-lima">hilos</span></div>
          <h2 id="sale-title" className="mt-2 font-serif text-[38px] font-bold italic leading-[0.95]">end of year sale!</h2>

          <p className="mt-2 text-[15px] leading-snug text-white">hasta <span className="font-serif text-[34px] font-black leading-none text-lima">{SALE.pct}% OFF</span><br />en piezas seleccionadas</p>
          <p className="mt-2 text-sm uppercase tracking-[0.2em] text-white/90">code: <span className="font-mono text-lg font-bold tracking-[0.2em] text-white">{SALE.code}</span></p>

          <SaleCountdown className="mt-3" />

          {claimed ? (
            <div className="sale-reveal mt-4">
              <p className="text-sm font-semibold text-white">✿ {copied ? "¡código copiado y guardado!" : "¡código guardado!"}</p>
              <p className="mt-0.5 text-xs text-white/85">{SALE.code} se aplica solo al pagar</p>
              <Link href="/?ver=todo" onClick={close} className="mt-4 block rounded-full bg-white py-3 text-sm font-bold uppercase tracking-[0.2em] text-fucsia transition hover:bg-crema">
                Ir a comprar
              </Link>
            </div>
          ) : (
            <button type="button" onClick={() => { claim(); copy(); }} className="mt-4 block w-full rounded-full bg-white py-3 text-sm font-bold uppercase tracking-[0.2em] text-fucsia ring-4 ring-lima transition hover:bg-crema">
              ✿ Reclamar mi {SALE.pct}%
            </button>
          )}
          <button type="button" onClick={close} className="mt-3 text-xs text-white/80 underline underline-offset-4">Ahora no</button>
        </div>
      </div>
    </div>
  );
}
