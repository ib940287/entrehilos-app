"use client";
import { useState } from "react";

/** Link de pago para compartir con la clienta: copiar o mandar por WhatsApp. */
export function PayLink({ url, phone, text }: { url: string; phone: string | null; text: string }) {
  const [copied, setCopied] = useState(false);
  const digits = (phone ?? "").replace(/\D/g, "");
  const wa = digits.length === 8 || digits.length === 7 ? `507${digits}` : digits;
  const msg = encodeURIComponent(`${text}\n${url}`);
  return (
    <div className="space-y-2">
      <input readOnly value={url} className="input text-xs" onFocus={(e) => e.currentTarget.select()} />
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className="btn-secondary btn-sm"
          onClick={async () => {
            try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* sin permiso */ }
          }}
        >
          {copied ? "✓ Copiado" : "Copiar link"}
        </button>
        <a className="btn-primary btn-sm" target="_blank" rel="noreferrer" href={`https://wa.me/${wa}?text=${msg}`}>Mandar por WhatsApp</a>
        <a className="btn-ghost btn-sm" target="_blank" rel="noreferrer" href={url}>Ver como clienta</a>
      </div>
    </div>
  );
}
