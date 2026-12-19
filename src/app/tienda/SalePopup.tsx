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
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-6 backdrop-blur-[2px]" onClick={close} role="dialog" aria-modal="true" aria-labelledby="sale-title">
      <div className="sale-pop relative w-full max-w-[300px] rounded-3xl bg-white px-6 pb-6 pt-8 text-center font-serif text-tinta shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <button onClick={close} aria-label="Cerrar" className="absolute right-5 top-5 z-20 flex h-7 w-7 items-center justify-center rounded-full bg-fucsia-50 text-lg leading-none text-fucsia">×</button>

        <div className="relative z-10">
          <div className="text-lg leading-none"><span className="font-bold text-fucsia">entre</span><span className="font-bold italic text-lima">hilos</span></div>
          <h2 id="sale-title" className="mt-3 text-[30px] font-bold italic leading-none text-fucsia">end of year sale!</h2>
          <p className="mt-3 text-[15px] leading-snug">hasta <span className="text-[26px] font-black text-fucsia">{SALE.pct}% OFF</span><br />en piezas seleccionadas</p>
          <p className="mt-2 text-sm">code: <span className="font-bold tracking-[0.12em] text-fucsia">{SALE.code}</span></p>

          <SaleCountdown tone="blanco" className="mt-4" />

          {claimed ? (
            <div className="sale-reveal mt-4">
              <p className="text-sm font-semibold text-fucsia">✿ {copied ? "¡código copiado y guardado!" : "¡código guardado!"}</p>
              <p className="mt-0.5 text-xs text-gris">{SALE.code} se aplica solo al pagar</p>
              <Link href="/?ver=todo" onClick={close} className="mt-3 block rounded-full bg-fucsia py-2.5 text-sm font-bold text-white transition hover:bg-fucsia-700">
                ir a comprar
              </Link>
            </div>
          ) : (
            <button type="button" onClick={() => { claim(); copy(); }} className="mt-4 block w-full rounded-full bg-fucsia py-2.5 text-sm font-bold text-white ring-4 ring-lima/60 transition hover:bg-fucsia-700">
              ✿ reclamar mi {SALE.pct}%
            </button>
          )}
          <button type="button" onClick={close} className="mt-3 text-xs text-gris underline underline-offset-4">ahora no</button>
        </div>
      </div>
    </div>
  );
}
