"use client";
import { useState } from "react";

/** Copiar o compartir el link del seguimiento. */
export function CopyLink({ url }: { url: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className="shop-btn-outline"
      onClick={async () => {
        try {
          if (navigator.share && /Mobi|Android|iPhone/i.test(navigator.userAgent)) { await navigator.share({ title: "Mi pedido entrehilos", url }); return; }
          await navigator.clipboard.writeText(url);
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        } catch { /* canceló o sin permiso */ }
      }}
    >
      {copied ? "✓ Link copiado" : "Guardar el link de mi pedido"}
    </button>
  );
}
