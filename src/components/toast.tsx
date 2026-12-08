"use client";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";

type Toast = { id: number; kind: "ok" | "error"; text: string };
type Listener = (t: Toast) => void;

const listeners = new Set<Listener>();
let seq = 0;
const PENDING_KEY = "eh-toast";

export function toast(text: string, kind: Toast["kind"] = "ok") {
  const t = { id: ++seq, kind, text };
  listeners.forEach((l) => l(t));
}

/** Para acciones que redirigen: el aviso se muestra en la página siguiente. */
export function toastAfterNavigation(text: string) {
  try {
    sessionStorage.setItem(PENDING_KEY, text);
  } catch {}
}

export function Toaster() {
  const [items, setItems] = useState<Toast[]>([]);
  const path = usePathname();

  useEffect(() => {
    const l: Listener = (t) => {
      setItems((x) => [...x, t]);
      setTimeout(() => setItems((x) => x.filter((i) => i.id !== t.id)), t.kind === "error" ? 6000 : 2500);
    };
    listeners.add(l);
    return () => void listeners.delete(l);
  }, []);

  useEffect(() => {
    try {
      const pending = sessionStorage.getItem(PENDING_KEY);
      if (pending) {
        sessionStorage.removeItem(PENDING_KEY);
        toast(pending);
      }
    } catch {}
  }, [path]);

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-50 flex flex-col items-center gap-2 px-4 md:bottom-6" aria-live="polite">
      {items.map((t) => (
        <div
          key={t.id}
          role="status"
          className={`pointer-events-auto flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium shadow-lg ${
            t.kind === "ok" ? "bg-tinta text-white" : "bg-red-600 text-white"
          }`}
        >
          <span>{t.kind === "ok" ? "✓" : "⚠"}</span>
          {t.text}
        </div>
      ))}
    </div>
  );
}
