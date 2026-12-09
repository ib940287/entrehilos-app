"use client";
import { useSyncExternalStore } from "react";

const KEY = "eh-privado";
const EVENT = "eh-privado-change";
function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb);
  return () => window.removeEventListener(EVENT, cb);
}

/** Botón 👁 para ocultar/mostrar los montos ($) de la empresa en todo el app. Se recuerda en este dispositivo. */
export function PrivacyToggle({ className = "" }: { className?: string }) {
  const hidden = useSyncExternalStore(subscribe, () => document.documentElement.classList.contains("privado"), () => false);

  function toggle() {
    const next = !hidden;
    document.documentElement.classList.toggle("privado", next);
    try {
      localStorage.setItem(KEY, next ? "1" : "0");
    } catch {}
    window.dispatchEvent(new Event(EVENT));
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={hidden}
      title={hidden ? "Mostrar montos" : "Ocultar montos"}
      className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition ${
        hidden ? "bg-tinta text-white" : "bg-black/5 text-gris"
      } ${className}`}
    >
      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        {hidden ? (
          <>
            <path d="M3 3l18 18" />
            <path d="M10.6 5.1A10.5 10.5 0 0 1 12 5c5 0 9 4.5 10 7-.4 1-1.2 2.3-2.4 3.6M6.6 6.6C4.4 8 2.8 10.1 2 12c1 2.5 5 7 10 7 1.7 0 3.3-.5 4.6-1.3" />
            <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
          </>
        ) : (
          <>
            <path d="M2 12c1-2.5 5-7 10-7s9 4.5 10 7c-1 2.5-5 7-10 7S3 14.5 2 12z" />
            <circle cx="12" cy="12" r="3" />
          </>
        )}
      </svg>
      {hidden ? "Mostrar $" : "Ocultar $"}
    </button>
  );
}

/** Se ejecuta antes de pintar la página para que los montos no "parpadeen" visibles. */
export const PRIVACY_BOOT = `try{if(localStorage.getItem("${KEY}")==="1")document.documentElement.classList.add("privado")}catch(e){}`;
