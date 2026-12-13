"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** Vuelve a leer el pedido cada cierto tiempo mientras la página está a la vista. */
export function AutoRefresh({ every = 60 }: { every?: number }) {
  const router = useRouter();
  useEffect(() => {
    const tick = () => { if (document.visibilityState === "visible") router.refresh(); };
    const id = setInterval(tick, every * 1000);
    document.addEventListener("visibilitychange", tick);
    return () => { clearInterval(id); document.removeEventListener("visibilitychange", tick); };
  }, [router, every]);
  return null;
}
