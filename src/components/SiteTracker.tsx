"use client";
import { useEffect } from "react";
import { usePathname } from "next/navigation";

/**
 * Cuenta las visitas y clics de la tienda pública para la página de Tráfico del admin.
 * Usa un id al azar guardado en el teléfono (no cookies, no datos de la clienta).
 */
function id(store: Storage, key: string) {
  try {
    let v = store.getItem(key);
    if (!v) {
      v = crypto.randomUUID();
      store.setItem(key, v);
    }
    return v;
  } catch {
    return "anon";
  }
}

function send(data: Record<string, string | null>) {
  const body = JSON.stringify({ ...data, v: id(localStorage, "eh_v"), s: id(sessionStorage, "eh_s") });
  if (!navigator.sendBeacon?.("/api/t", body)) fetch("/api/t", { method: "POST", body, keepalive: true }).catch(() => {});
}

let firstView = true;

function labelOf(el: HTMLElement) {
  const raw = el.dataset.track || el.getAttribute("aria-label") || el.innerText || el.getAttribute("title") || (el as HTMLAnchorElement).href || "";
  return raw.split("\n").map((t) => t.trim()).filter(Boolean)[0]?.replace(/\s+/g, " ").slice(0, 60) ?? "";
}

export function SiteTracker() {
  const path = usePathname();

  useEffect(() => {
    const sp = new URLSearchParams(location.search);
    // De dónde llegó: solo en la primera página que abre (después todo es navegación dentro de la tienda).
    send({ type: "view", path, ref: firstView ? document.referrer : null, utm: firstView ? sp.get("utm_source") : null });
    firstView = false;
  }, [path]);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const el = (e.target as HTMLElement | null)?.closest<HTMLElement>("a, button, [data-track]");
      if (!el) return;
      const label = labelOf(el);
      if (label) send({ type: "click", path: location.pathname, label });
    };
    document.addEventListener("click", onClick, { capture: true });
    return () => document.removeEventListener("click", onClick, { capture: true });
  }, []);

  return null;
}
