"use client";
import { useEffect, useState } from "react";
import { SALE } from "@/lib/sale";

const END = Date.parse(SALE.end);
const pad = (n: number) => String(n).padStart(2, "0");

/** Cuenta regresiva hasta que termina el end of year sale: cuadritos con borde cosido. */
export function SaleCountdown({ tone = "fucsia", className = "" }: { tone?: "fucsia" | "crema"; className?: string }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const left = Math.max(0, (END - (now ?? END)) / 1000);
  const parts = [
    { v: Math.floor(left / 86400), l: "días" },
    { v: Math.floor(left / 3600) % 24, l: "horas" },
    { v: Math.floor(left / 60) % 60, l: "min" },
    { v: Math.floor(left) % 60, l: "seg" },
  ];
  const box = tone === "fucsia" ? "border-lima bg-white/10 text-white" : "border-fucsia bg-white text-fucsia";
  const label = tone === "fucsia" ? "text-white/85" : "text-tinta/70";
  return (
    <div className={`text-center ${className}`} role="timer" aria-label="Tiempo que queda del end of year sale">
      <p className={`font-hand text-sm ${label}`}>el sale termina en</p>
      <div className="mt-1.5 flex justify-center gap-2">
        {parts.map((p) => (
          <div key={p.l} className={`w-[60px] rounded-xl border-2 border-dashed py-1.5 ${box}`}>
            <div className="font-serif text-2xl font-black leading-none tabular-nums">{now === null ? "··" : pad(p.v)}</div>
            <div className={`mt-0.5 text-[9px] font-semibold uppercase tracking-[0.18em] ${label}`}>{p.l}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
