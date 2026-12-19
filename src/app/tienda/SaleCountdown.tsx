"use client";
import { useEffect, useState } from "react";
import { SALE } from "@/lib/sale";

const END = Date.parse(SALE.end);
const pad = (n: number) => String(n).padStart(2, "0");

/** Cuenta regresiva hasta que termina el end of year sale: cuadritos con borde cosido. */
export function SaleCountdown({ tone = "fucsia", className = "" }: { tone?: "fucsia" | "crema" | "blanco"; className?: string }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const first = setTimeout(tick, 0);
    const t = setInterval(tick, 1000);
    return () => { clearTimeout(first); clearInterval(t); };
  }, []);
  const left = Math.max(0, (END - (now ?? END)) / 1000);
  const parts = [
    { v: Math.floor(left / 86400), l: "días" },
    { v: Math.floor(left / 3600) % 24, l: "horas" },
    { v: Math.floor(left / 60) % 60, l: "min" },
    { v: Math.floor(left) % 60, l: "seg" },
  ];
  const box = tone === "fucsia" ? "border-lima bg-white/10 text-white" : tone === "blanco" ? "border-lima bg-fucsia-50 text-fucsia" : "border-fucsia bg-white text-fucsia";
  const label = tone === "fucsia" ? "text-white/85" : "text-tinta/70";
  const serifOnly = tone === "blanco"; // el pop-up usa una sola letra
  return (
    <div className={`text-center ${className}`} role="timer" aria-label="Tiempo que queda del end of year sale">
      <p className={`${serifOnly ? "font-serif italic" : "font-hand"} text-sm ${label}`}>el sale termina en</p>
      <div className="mt-1.5 flex justify-center gap-2">
        {parts.map((p) => (
          <div key={p.l} className={`${serifOnly ? "w-[52px]" : "w-[60px]"} rounded-xl border-2 border-dashed py-1.5 ${box}`}>
            <div className="font-serif text-2xl font-black leading-none tabular-nums">{now === null ? "··" : pad(p.v)}</div>
            <div className={`mt-0.5 text-[9px] font-semibold ${serifOnly ? "font-serif tracking-[0.08em]" : "uppercase tracking-[0.18em]"} ${label}`}>{p.l}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
