"use client";
import { useState } from "react";
import { joinList } from "./actions";
import { CODE_KEY, SUBSCRIBED_KEY } from "./WelcomePopup";

/** "Únete al hilo": correo para enterarse primero de los drops (mismo 10% de bienvenida del pop-up). */
export function JoinSection() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<{ code: string | null } | null>(null);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const email = String(new FormData(e.currentTarget).get("email") ?? "").trim();
    setPending(true);
    setError(null);
    try {
      const r = await joinList(email, null);
      if ("error" in r) { setError(r.error); return; }
      try {
        localStorage.setItem(SUBSCRIBED_KEY, "1");
        if ("code" in r) localStorage.setItem(CODE_KEY, r.code);
      } catch { /* modo privado */ }
      setDone({ code: "code" in r ? r.code : null });
    } catch {
      setError("No pudimos conectar. Revisa tu internet e intenta de nuevo.");
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="bg-lima-50 py-12 md:py-16" aria-labelledby="unete-titulo">
      <div className="mx-auto grid max-w-6xl gap-6 px-4 md:grid-cols-2 md:items-end md:gap-12">
        <div>
          <p className="flex items-center gap-2 text-[11px] uppercase tracking-[0.25em] text-gris"><span className="h-1.5 w-1.5 rounded-full border border-fucsia" aria-hidden />acceso anticipado</p>
          <h2 id="unete-titulo" className="mt-2 font-serif text-4xl italic lowercase md:text-5xl">únete al <span className="text-fucsia">hilo</span></h2>
          <p className="mt-2 text-sm leading-relaxed text-gris md:text-base">Los drops son pequeños y vuelan. Entérate primero y llévate 10% en tu primer pedido.</p>
        </div>
        {done ? (
          <div className="rounded-2xl bg-white p-5 text-center">
            {done.code ? (
              <>
                <p className="font-serif text-2xl italic">¡ya eres parte!</p>
                <p className="mt-1 text-sm text-gris">Tu código de 10% (se aplica solo al pagar):</p>
                <p className="mt-3 inline-block border-2 border-dashed border-fucsia bg-fucsia-50 px-5 py-2 font-mono text-xl font-bold tracking-widest text-fucsia">{done.code}</p>
              </>
            ) : (
              <p className="font-serif text-xl italic">¡gracias! ya estabas en la lista ✿</p>
            )}
          </div>
        ) : (
          <form onSubmit={onSubmit}>
            <label className="flex items-center gap-2 border-b-2 border-tinta pb-2">
              <span className="sr-only">Tu correo</span>
              <input name="email" type="email" required autoComplete="email" placeholder="Tu correo" className="min-w-0 flex-1 bg-transparent py-2 text-base outline-none placeholder:text-gris" />
              <button disabled={pending} className="rounded-full bg-tinta px-6 py-2.5 text-sm font-medium text-white transition hover:bg-black disabled:opacity-50">{pending ? "…" : "Unirme"}</button>
            </label>
            {error && <p className="mt-3 text-sm text-red-700">{error}</p>}
            <p className="mt-3 text-xs text-gris">Sin spam. Una nota antes de cada drop, nada más.</p>
          </form>
        )}
      </div>
    </section>
  );
}
