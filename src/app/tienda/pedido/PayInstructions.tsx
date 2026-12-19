"use client";
import { useState } from "react";

type Row = { label: string; value: string; copy?: string };

function CopyBtn({ text }: { text: string }) {
  const [ok, setOk] = useState(false);
  return (
    <button
      type="button"
      onClick={() => {
        navigator.clipboard?.writeText(text).then(() => { setOk(true); setTimeout(() => setOk(false), 1600); }).catch(() => {});
      }}
      className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold transition active:scale-95 ${ok ? "bg-lima text-tinta" : "bg-fucsia-50 text-fucsia-700 hover:bg-fucsia-100"}`}
    >
      {ok ? "✓ copiado" : "copiar"}
    </button>
  );
}

/**
 * Datos para pagar por Yappy o ACH. Solo sale en la página privada del pedido mientras falta el pago
 * (nunca en la tienda pública).
 */
export function PayInstructions({ method, title, rows, amount, number, instagram, whatsapp }: {
  method: "yappy" | "ach"; title: string; rows: Row[]; amount: string; number: string; instagram: string; whatsapp: string | null;
}) {
  const concept = `pedido #${number}`;
  const proof = whatsapp
    ? `https://wa.me/${whatsapp}?text=${encodeURIComponent(`Hola! Aquí va el comprobante de mi ${method === "yappy" ? "Yappy" : "transferencia"} del pedido #${number} 💗`)}`
    : `https://instagram.com/${instagram}`;

  return (
    <div className="relative overflow-hidden rounded-3xl bg-white shadow-lg ring-2 ring-lima">
      {/* banda de arriba */}
      <div className="flex items-center gap-3 bg-lima px-5 py-3 text-tinta md:px-7">
        <span className="eh-pay-dot flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-base">⏳</span>
        <p className="text-sm font-semibold">Falta tu pago · tu pedido entra al taller cuando lo confirmemos</p>
      </div>

      <div className="grid gap-6 p-5 md:grid-cols-[1fr_auto] md:items-start md:gap-10 md:p-7">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-[0.25em] text-gris">Cómo pagar</p>
          <p className="mt-1 font-serif text-3xl font-bold lowercase italic text-fucsia">{title}</p>
          <ul className="mt-4 divide-y divide-dashed divide-black/10">
            {rows.map((r) => (
              <li key={r.label} className="flex items-center justify-between gap-3 py-2.5">
                <span className="text-sm text-gris">{r.label}</span>
                <span className="flex min-w-0 items-center gap-2">
                  <span className="truncate text-right font-semibold tabular-nums">{r.value}</span>
                  {r.copy && <CopyBtn text={r.copy} />}
                </span>
              </li>
            ))}
            <li className="flex items-center justify-between gap-3 py-2.5">
              <span className="text-sm text-gris">En el concepto pon</span>
              <span className="flex items-center gap-2"><span className="font-semibold">{concept}</span><CopyBtn text={concept} /></span>
            </li>
          </ul>
        </div>

        <div className="rounded-2xl bg-fucsia-50 p-5 text-center md:min-w-56">
          <p className="text-[11px] font-semibold uppercase tracking-[0.25em] text-fucsia-700">Monto</p>
          <p className="mt-1 font-serif text-4xl font-bold italic text-fucsia">{amount}</p>
          <div className="mt-2 flex justify-center"><CopyBtn text={amount.replace(/[^\d.]/g, "")} /></div>
          <a href={proof} target="_blank" rel="noreferrer" className="mt-4 inline-flex w-full items-center justify-center rounded-full bg-fucsia px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-fucsia-700 active:scale-[.98]">
            Enviar comprobante
          </a>
          <p className="mt-2 text-xs text-gris">por {whatsapp ? "WhatsApp" : `Instagram @${instagram}`}, así lo confirmamos más rápido</p>
        </div>
      </div>
      <p className="border-t border-dashed border-black/10 px-5 py-3 font-hand text-sm text-lavanda md:px-7">✿ también te enviamos estos datos a tu correo</p>
    </div>
  );
}
