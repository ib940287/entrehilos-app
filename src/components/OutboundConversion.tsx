"use client";
import { useEffect } from "react";

/** Acción "Clic saliente" de Google Ads (cuenta/etiqueta del snippet que manda Google Ads). */
const SEND_TO = process.env.NEXT_PUBLIC_GOOGLE_ADS_OUTBOUND ?? "AW-992400763/t3GiCNqDk9EZEPuqm9kD";

/**
 * Avisa a Google Ads cada vez que alguien en la tienda toca un link que sale del sitio
 * (WhatsApp, Instagram, etc.). Google Ads solo lo cuenta como conversión si la persona llegó por un anuncio.
 */
export function OutboundConversion() {
  useEffect(() => {
    if (!SEND_TO) return;
    const onClick = (e: MouseEvent) => {
      const a = (e.target as HTMLElement | null)?.closest<HTMLAnchorElement>("a[href]");
      if (!a) return;
      let url: URL;
      try { url = new URL(a.href, location.href); } catch { return; }
      if (!/^https?:$/.test(url.protocol) || url.host === location.host) return;
      window.dataLayer = window.dataLayer || [];
      const gtag = window.gtag ?? function gtag() { window.dataLayer!.push(arguments); }; // eslint-disable-line prefer-rest-params
      // transport_type beacon: el aviso sale aunque el link abra otra app o cambie de página enseguida.
      gtag("event", "conversion", { send_to: SEND_TO, value: 1.0, currency: "USD", transport_type: "beacon" });
    };
    document.addEventListener("click", onClick, { capture: true });
    return () => document.removeEventListener("click", onClick, { capture: true });
  }, []);
  return null;
}
