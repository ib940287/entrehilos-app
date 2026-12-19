"use client";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { joinList } from "./actions";
import { ShopImage } from "./ShopImage";
import { saleRunning } from "@/lib/sale";

/** Este navegador ya dejó su correo: no se vuelve a pedir. */
export const SUBSCRIBED_KEY = "entrehilos-suscrita";
/** Código de bienvenida guardado: el checkout lo pone solo. */
export const CODE_KEY = "entrehilos-codigo";
const CLOSED_KEY = "entrehilos-popup-cerrado";
const REASK_DAYS = 3;
const DELAY_MS = 4000;

const COUNTRIES = [
  { flag: "🇵🇦", name: "Panamá", dial: "+507" },
  { flag: "🇨🇴", name: "Colombia", dial: "+57" },
  { flag: "🇨🇷", name: "Costa Rica", dial: "+506" },
  { flag: "🇻🇪", name: "Venezuela", dial: "+58" },
  { flag: "🇺🇸", name: "Estados Unidos", dial: "+1" },
  { flag: "🇲🇽", name: "México", dial: "+52" },
  { flag: "🇪🇸", name: "España", dial: "+34" },
  { flag: "🇩🇴", name: "Rep. Dominicana", dial: "+1" },
  { flag: "🇪🇨", name: "Ecuador", dial: "+593" },
  { flag: "🇵🇪", name: "Perú", dial: "+51" },
  { flag: "🇨🇱", name: "Chile", dial: "+56" },
  { flag: "🇦🇷", name: "Argentina", dial: "+54" },
  { flag: "🇬🇹", name: "Guatemala", dial: "+502" },
  { flag: "🇸🇻", name: "El Salvador", dial: "+503" },
  { flag: "🇭🇳", name: "Honduras", dial: "+504" },
  { flag: "🇳🇮", name: "Nicaragua", dial: "+505" },
  { flag: "🇧🇷", name: "Brasil", dial: "+55" },
  { flag: "🇨🇦", name: "Canadá", dial: "+1" },
];

function store(k: string, v: string) {
  try { localStorage.setItem(k, v); } catch { /* modo privado */ }
}
function read(k: string) {
  try { return localStorage.getItem(k); } catch { return null; }
}

/**
 * Pop-up "10% en tu primer pedido". Sale a los pocos segundos a quien no ha dejado su correo
 * en este navegador; si lo cierra, vuelve a salir a los 3 días. No sale en checkout ni al volver del pago.
 */
export function WelcomePopup({ image, alt = "Ropa bordada a mano por entrehilos" }: { image: string | null; alt?: string }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [country, setCountry] = useState(0);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<{ code: string | null } | null>(null);
  const [copied, setCopied] = useState(false);

  const blocked = path.startsWith("/tienda/checkout") || path.startsWith("/tienda/gracias") || path.startsWith("/pedido") || path.startsWith("/tienda/pedido") || path.startsWith("/pagar");

  useEffect(() => {
    // Pausado mientras dure el end of year sale (Ibrahim, 19 dic): en su lugar sale de una vez el pop-up del sale.
    if (blocked || saleRunning() || read(SUBSCRIBED_KEY)) return;
    const closed = Number(read(CLOSED_KEY) ?? 0);
    if (closed && Date.now() - closed < REASK_DAYS * 864e5) return;
    const t = setTimeout(() => setOpen(true), DELAY_MS);
    return () => clearTimeout(t);
  }, [blocked]);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => { document.body.style.overflow = prev; window.removeEventListener("keydown", onKey); };
  });

  function close() {
    if (!done) store(CLOSED_KEY, String(Date.now()));
    setOpen(false);
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const email = String(fd.get("email") ?? "").trim();
    const local = String(fd.get("phone") ?? "").replace(/\D/g, "");
    const phone = local ? `${COUNTRIES[country].dial}${local}` : null;
    setPending(true);
    setError(null);
    try {
      const r = await joinList(email, phone);
      if ("error" in r) { setError(r.error); return; }
      store(SUBSCRIBED_KEY, "1");
      if ("code" in r) { store(CODE_KEY, r.code); setDone({ code: r.code }); }
      else setDone({ code: null });
    } catch {
      setError("No pudimos conectar. Revisa tu internet e intenta de nuevo.");
    } finally {
      setPending(false);
    }
  }

  async function copy(code: string) {
    try { await navigator.clipboard.writeText(code); setCopied(true); } catch { /* sin permiso */ }
  }

  if (!open) return null;
  const c = COUNTRIES[country];

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-5 backdrop-blur-[2px]" onClick={close} role="dialog" aria-modal="true" aria-labelledby="welcome-title">
      <div className="relative max-h-[88vh] w-full max-w-[340px] overflow-y-auto rounded-3xl bg-white shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <button onClick={close} aria-label="Cerrar" className="absolute right-3 top-3 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-black/30 text-xl leading-none text-white backdrop-blur">×</button>
        <div className="relative aspect-[2/1] bg-fucsia">
          {image && <ShopImage src={image} alt={alt} sizes="340px" />}
        </div>
        <div className="p-5">
          {done ? (
            <div className="text-center">
              {done.code ? (
                <>
                  <h2 id="welcome-title" className="font-serif text-3xl font-bold italic">¡ya eres parte!</h2>
                  <p className="mt-2 text-sm text-gris">{saleRunning() ? "Este es tu código de 10% para tu primer pedido. Las ofertas no se combinan, así que úsalo después del end of year sale (desde el 25 de diciembre). Ya quedó guardado." : "Este es tu código de 10% para tu primer pedido. Ya quedó guardado y se aplica solo al pagar."}</p>
                  <button onClick={() => copy(done.code!)} className="mt-5 w-full rounded-2xl border-2 border-dashed border-fucsia bg-fucsia-50 px-4 py-4 font-mono text-2xl font-bold tracking-widest text-fucsia">
                    {done.code}
                  </button>
                  <p className="mt-1 h-4 text-xs text-gris">{copied ? "Copiado ✓" : "Toca para copiarlo"}</p>
                </>
              ) : (
                <>
                  <h2 id="welcome-title" className="font-serif text-3xl font-bold italic">¡gracias por volver!</h2>
                  <p className="mt-2 text-sm text-gris">Ya estabas en nuestra lista y tu código de bienvenida ya se usó. Te avisaremos de los próximos drops.</p>
                </>
              )}
              <button onClick={close} className="shop-btn mt-5 rounded-full">Ver la tienda</button>
            </div>
          ) : (
            <form onSubmit={onSubmit}>
              <h2 id="welcome-title" className="font-serif text-[28px] font-bold italic leading-tight">10% off en tu primer pedido</h2>
              <p className="mt-2 text-[13px] leading-relaxed text-gris">
                {saleRunning()
                  ? "Únete a entrehilos y guarda 10% para tu primer pedido después del end of year sale (no se combina con el sale). Además, te enteras primero de los nuevos drops."
                  : "Únete a entrehilos y recibe 10% de descuento en tu primer pedido, además de enterarte primero de los nuevos drops y piezas únicas."}
              </p>
              <input name="email" type="email" required autoComplete="email" placeholder="Tu correo" className="shop-field mt-4 rounded-xl py-2.5" />
              <div className="mt-3 flex">
                <label className="relative flex shrink-0 items-center gap-1 rounded-l-xl border border-r-0 border-black/20 px-3 text-xl">
                  <span aria-hidden>{c.flag}</span>
                  <span aria-hidden className="text-xs text-gris">▾</span>
                  <select aria-label="País del teléfono" value={country} onChange={(e) => setCountry(Number(e.target.value))} className="absolute inset-0 cursor-pointer opacity-0">
                    {COUNTRIES.map((x, i) => <option key={x.name} value={i}>{x.flag} {x.name} {x.dial}</option>)}
                  </select>
                </label>
                <div className="flex flex-1 items-center rounded-r-xl border border-black/20 focus-within:border-tinta">
                  <span className="pl-4 text-base text-tinta">{c.dial}</span>
                  <input name="phone" type="tel" inputMode="tel" autoComplete="tel-national" placeholder="Celular (opcional)" className="w-full min-w-0 rounded-r-xl px-2 py-2.5 text-base outline-none" />
                </div>
              </div>
              {error && <p className="mt-3 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
              <button disabled={pending} className="shop-btn mt-4 rounded-full py-3 uppercase tracking-[0.2em]">{pending ? "Guardando…" : "Quiero mi 10%"}</button>
              <button type="button" onClick={close} className="mt-3 w-full text-center text-xs text-gris underline underline-offset-4">No, gracias</button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
