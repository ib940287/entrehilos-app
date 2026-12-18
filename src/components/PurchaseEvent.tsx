"use client";
import { useEffect } from "react";

export type PurchaseItem = { id: string; name: string; price: number; qty: number; variant?: string | null };

declare global {
  interface Window { dataLayer?: unknown[]; gtag?: (...args: unknown[]) => void }
}

/** "AW-123456789/AbCdEf" de la acción de conversión de Google Ads (opcional: también se puede importar la compra desde Analytics). */
const ADS_SEND_TO = process.env.NEXT_PUBLIC_GOOGLE_ADS_CONVERSION;

/**
 * Avisa a Google (Analytics y Ads) de una compra pagada, una sola vez por pedido en este navegador.
 * Va en la página a la que llega la clienta después de pagar. El evento "purchase" lleva el número de pedido,
 * así aunque se repita, Google lo cuenta una vez.
 */
export function PurchaseEvent({ transactionId, value, shipping, items }: { transactionId: string; value: number; shipping: number; items: PurchaseItem[] }) {
  useEffect(() => {
    const key = `eh-compra-${transactionId}`;
    try { if (localStorage.getItem(key)) return; } catch {}
    // El Google tag carga después (afterInteractive): si gtag todavía no existe, la cola de dataLayer lo guarda.
    window.dataLayer = window.dataLayer || [];
    const gtag = window.gtag ?? function gtag() { window.dataLayer!.push(arguments); }; // eslint-disable-line prefer-rest-params
    gtag("event", "purchase", {
      transaction_id: transactionId,
      value,
      shipping,
      currency: "USD",
      items: items.map((i) => ({ item_id: i.id, item_name: i.name, item_variant: i.variant ?? undefined, price: i.price, quantity: i.qty })),
    });
    if (ADS_SEND_TO) gtag("event", "conversion", { send_to: ADS_SEND_TO, value, currency: "USD", transaction_id: transactionId });
    try { localStorage.setItem(key, "1"); } catch {}
  }, [transactionId, value, shipping, items]);
  return null;
}
