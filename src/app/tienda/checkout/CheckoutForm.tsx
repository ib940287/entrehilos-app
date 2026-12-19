"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { money } from "@/lib/format";
import { embroideryOf } from "@/lib/constants";
import { usePricedCart } from "../carrito/CartView";
import { preorderLabel } from "@/lib/preorder";
import { previewDiscount, startCheckout } from "../actions";
import { CODE_KEY } from "../WelcomePopup";
import { SaleCountdown } from "../SaleCountdown";
import { SALE, saleExcluded, saleRunning } from "@/lib/sale";
import { SHOP_PAY_METHODS, type ShopPayMethod } from "@/lib/pay-methods";
import { DELIVERY_NOTE, DELIVERY_ZONES, type DeliveryFees, type DeliveryZone } from "@/lib/shipping";

/** Colores de cada forma de pago (verde oficial #CDD629 siempre con texto oscuro). */
const METHOD_THEME: Record<ShopPayMethod, { ring: string; soft: string; solid: string; dash: string; button: string }> = {
  card: { ring: "border-fucsia", soft: "bg-fucsia-50", solid: "bg-fucsia text-white", dash: "border-fucsia/40 bg-fucsia-50/50", button: "bg-fucsia text-white hover:bg-fucsia-700" },
  yappy: { ring: "border-lavanda", soft: "bg-lavanda-50", solid: "bg-lavanda text-white", dash: "border-lavanda/40 bg-lavanda-50/60", button: "bg-lavanda text-white hover:brightness-110" },
  ach: { ring: "border-lima", soft: "bg-lima-50", solid: "bg-lima text-tinta", dash: "border-lima bg-lima-50", button: "bg-lima text-tinta hover:brightness-95" },
};

/** Qué pasos ya están completos: [tus datos, entrega]. */
function isFilled(f: HTMLFormElement): [boolean, boolean] {
  const el = (k: string) => f.elements.namedItem(k) as HTMLInputElement | null;
  const v = (k: string) => String(el(k)?.value ?? "").trim();
  const datos = v("name").length > 1 && v("phone").replace(/\D/g, "").length >= 7 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v("email"));
  const entrega = el("address") ? v("address").length >= 6 : true;
  return [datos, entrega];
}

/** Bead con el número del paso: se llena de fucsia cuando el paso está listo. */
function Step({ n, title, done, accent, children }: { n: number; title: string; done: boolean; accent?: boolean; children: React.ReactNode }) {
  return (
    <section className={`relative rounded-3xl bg-white p-5 shadow-sm ring-1 md:p-6 ${accent ? "ring-2 ring-fucsia/20" : "ring-black/5"}`}>
      <div className="mb-4 flex items-center gap-3">
        <span className={`relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-bold transition ${done ? "text-white" : "bg-white text-fucsia ring-2 ring-dashed ring-fucsia/40"}`}
          style={done ? { background: "radial-gradient(circle at 35% 30%, #ff8db5, #ec1763 55%, #a50c43)" } : undefined}>
          {done ? "✓" : n}
        </span>
        <h2 className="font-serif text-xl font-bold lowercase italic">{title}</h2>
      </div>
      <div className="space-y-3">{children}</div>
    </section>
  );
}

function MethodIcon({ method, small }: { method: ShopPayMethod; small?: boolean }) {
  const c = small ? "h-5 w-5" : "h-6 w-6";
  const p = { fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  if (method === "card") return <svg viewBox="0 0 24 24" className={c} aria-hidden><rect x="2.5" y="5" width="19" height="14" rx="3" {...p} /><path d="M2.5 10h19M6.5 15h4" {...p} /></svg>;
  if (method === "yappy") return <svg viewBox="0 0 24 24" className={c} aria-hidden><rect x="6.5" y="2.5" width="11" height="19" rx="2.5" {...p} /><path d="M10.5 18.5h3M9.5 8.5l2.5 3 2.5-3M12 11.5v3" {...p} /></svg>;
  return <svg viewBox="0 0 24 24" className={c} aria-hidden><path d="M3 9.5 12 4l9 5.5M5 10v7M9.5 10v7M14.5 10v7M19 10v7M3 20h18" {...p} /></svg>;
}

const SAVED = "entrehilos-datos";

type Saved = { name: string; phone: string; email: string; address: string };

function loadSaved(): Saved {
  try { return { name: "", phone: "", email: "", address: "", ...JSON.parse(localStorage.getItem(SAVED) ?? "{}") }; } catch { return { name: "", phone: "", email: "", address: "" }; }
}

export function CheckoutForm({ pickupPoints, fees }: { pickupPoints: string[]; fees: DeliveryFees }) {
  const { loading, lines, subtotal, problems } = usePricedCart();
  const [saved] = useState<Saved>(() => (typeof window === "undefined" ? { name: "", phone: "", email: "", address: "" } : loadSaved()));
  const [delivery, setDelivery] = useState<"pickup" | "delivery">("pickup");
  const [zone, setZone] = useState<DeliveryZone>("ciudad");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [codeInput, setCodeInput] = useState("");
  const [applied, setApplied] = useState<{ code: string; pct: number; sale?: true } | null>(null);
  const [codeMsg, setCodeMsg] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const [method, setMethod] = useState<ShopPayMethod>("card");
  const [filled, setFilled] = useState<[boolean, boolean] | null>(null);

  // Código guardado por el pop-up de bienvenida: se aplica solo. Durante el sale no (las ofertas no se combinan).
  useEffect(() => {
    let saved: string | null = null;
    if (saleRunning()) return;
    const key = CODE_KEY;
    try { saved = localStorage.getItem(key); } catch { /* modo privado */ }
    if (!saved) return;
    previewDiscount(saved, null).then((r) => {
      if ("error" in r) { try { localStorage.removeItem(key); } catch { /* */ } }
      else { setCodeInput(r.code); setApplied(r); }
    }).catch(() => {});
  }, []);

  async function applyCode(email: string) {
    if (!codeInput.trim()) return;
    setChecking(true);
    setCodeMsg(null);
    try {
      const r = await previewDiscount(codeInput, email || null);
      if ("error" in r) { setApplied(null); setCodeMsg(r.error); } else setApplied(r);
    } catch {
      setCodeMsg("No pudimos revisar el código. Intenta de nuevo.");
    } finally {
      setChecking(false);
    }
  }

  if (loading) return <p className="rounded-3xl bg-white py-16 text-center text-gris shadow-sm">Cargando…</p>;
  if (!lines.length || problems > 0) {
    return (
      <div className="rounded-3xl bg-white px-4 py-16 text-center shadow-sm">
        <p className="text-gris">{lines.length ? "Hay piezas de tu carrito que ya no están disponibles." : "Tu carrito está vacío."}</p>
        <Link href={lines.length ? "/tienda/carrito" : "/"} className="shop-btn mx-auto mt-6 max-w-xs">{lines.length ? "Revisar carrito" : "Ver la tienda"}</Link>
      </div>
    );
  }

  const fee = fees[zone];
  const shipping = delivery === "delivery" ? fee ?? 0 : 0;
  const zoneName = DELIVERY_ZONES.find((z) => z.key === zone)?.label ?? "";
  // Igual que en el servidor: descuento línea por línea, redondeado a centavos.
  // No se combinan ofertas: mientras el sale está activo, el 10% de bienvenida no aplica (queda guardado).
  // Código del sale: solo piezas de la Colección (no custom) que no tengan ya el sale en el precio.
  const codeLines = applied?.sale ? lines.filter((l) => !l.custom && !l.sale && !saleExcluded(l.product.name)) : lines;
  const excludedInCart = applied?.sale && lines.some((l) => !l.custom && saleExcluded(l.product.name));
  const discountAmt = applied ? Math.round(codeLines.reduce((s, l) => s + (l.price - Math.round(l.price * (100 - applied.pct)) / 100) * l.qty, 0) * 100) / 100 : 0;
  const saleSaved = Math.round(lines.reduce((s, l) => s + (l.listPrice - l.price) * l.qty, 0) * 100) / 100;
  const total = Math.round((subtotal - discountAmt + shipping) * 100) / 100;

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const get = (k: string) => String(fd.get(k) ?? "").trim();
    const data = { name: get("name"), phone: get("phone"), email: get("email"), address: get("address") };
    try { localStorage.setItem(SAVED, JSON.stringify(data)); } catch { /* sin espacio */ }
    setPending(true);
    setError(null);
    try {
      const r = await startCheckout({
        ...data,
        delivery,
        pickup_point: delivery === "pickup" ? get("pickup_point") : null,
        address: delivery === "delivery" ? data.address : null,
        zone: delivery === "delivery" ? zone : null,
        notes: get("notes") || null,
        lines: lines.map((l) => ({ productId: l.productId, size: l.size, qty: l.qty, custom: l.custom ?? null })),
        discount_code: applied?.code ?? null,
        method,
      });
      if ("error" in r) {
        // Si el código falló (ya usado, no es primer pedido), se quita para que pueda pagar sin él.
        if (applied && /código|primer pedido|terminó/i.test(r.error)) { setApplied(null); setCodeMsg(r.error); try { if (!applied.sale) localStorage.removeItem(CODE_KEY); } catch { /* */ } }
        setError(r.error); setPending(false); return;
      }
      window.location.href = r.url;
    } catch {
      setError("No pudimos conectar. Revisa tu internet e intenta de nuevo.");
      setPending(false);
    }
  }

  const field = "w-full rounded-xl border border-black/15 bg-white px-4 py-3 text-base outline-none transition focus:border-fucsia focus:ring-4 focus:ring-fucsia/10";
  const manual = method !== "card";
  const theme = METHOD_THEME[method];
  const option = (on: boolean) => `flex cursor-pointer items-start gap-3 rounded-2xl border-2 p-4 transition ${on ? "border-fucsia bg-fucsia-50/60" : "border-black/10 hover:border-fucsia/40"}`;

  return (
    <form onSubmit={onSubmit} onInput={(e) => setFilled(isFilled(e.currentTarget))} ref={(f) => { if (f && filled === null) setFilled(isFilled(f)); }} className="grid gap-6 md:grid-cols-[1fr_340px]">
      <div className="space-y-5">
        <Step n={1} title="tus datos" done={!!filled?.[0]}>
          <input name="name" required autoComplete="name" defaultValue={saved.name} placeholder="Nombre y apellido" className={field} />
          <div className="grid gap-3 sm:grid-cols-2">
            <input name="phone" required type="tel" autoComplete="tel" inputMode="tel" defaultValue={saved.phone} placeholder="Celular" className={field} />
            <input name="email" required type="email" autoComplete="email" defaultValue={saved.email} placeholder="Email (aquí te escribimos)" className={field} />
          </div>
        </Step>

        <Step n={2} title="entrega" done={!!filled?.[1]}>
          <label className={option(delivery === "pickup")}>
            <input type="radio" name="delivery" checked={delivery === "pickup"} onChange={() => { setDelivery("pickup"); setFilled((f) => (f ? [f[0], true] : f)); }} className="mt-1 accent-fucsia" />
            <span className="flex-1">
              <span className="font-semibold">Retiro</span> <span className="text-sm text-gris">· gratis</span>
              {delivery === "pickup" && (
                <select name="pickup_point" required defaultValue={pickupPoints[0]} className={`${field} eh-drop mt-2`}>
                  {pickupPoints.map((p) => <option key={p}>{p}</option>)}
                </select>
              )}
            </span>
          </label>
          <label className={option(delivery === "delivery")}>
            <input type="radio" name="delivery" checked={delivery === "delivery"} onChange={() => { setDelivery("delivery"); setFilled((f) => (f ? [f[0], (saved.address ?? "").trim().length >= 6] : f)); }} className="mt-1 accent-fucsia" />
            <span className="flex-1">
              <span className="font-semibold">Delivery</span>{" "}
              <span className="text-sm text-gris">· {fees.ciudad && fees.interior ? `${money(Math.min(fees.ciudad, fees.interior))} o ${money(Math.max(fees.ciudad, fees.interior))} según la zona` : "el costo depende de la zona"}</span>
              {delivery === "delivery" && (
                <span role="radiogroup" aria-label="Zona de entrega" className="eh-drop mt-3 grid grid-cols-2 gap-2">
                  {DELIVERY_ZONES.map((z) => {
                    const on = zone === z.key;
                    const f = fees[z.key];
                    return (
                      <button key={z.key} type="button" role="radio" aria-checked={on} onClick={(e) => { e.preventDefault(); setZone(z.key); }}
                        className={`rounded-xl border-2 px-3 py-2.5 text-left transition ${on ? "border-fucsia bg-white shadow-sm" : "border-black/10 bg-white/60 hover:border-fucsia/40"}`}>
                        <span className="block font-serif text-base font-bold lowercase italic leading-tight">{z.label}</span>
                        <span className="block text-xs leading-snug text-gris">{z.hint}</span>
                        <span className={`mt-1 block text-sm font-semibold ${on ? "text-fucsia" : "text-tinta/70"}`}>{f ? money(f) : "a coordinar"}</span>
                      </button>
                    );
                  })}
                </span>
              )}
              {delivery === "delivery" && (
                <textarea name="address" required rows={2} autoComplete="street-address" defaultValue={saved.address} placeholder={zone === "interior" ? "Dirección completa (provincia, ciudad, barrio…)" : "Dirección completa (barrio, calle, edificio…)"} className={`${field} eh-drop mt-2`} />
              )}
            </span>
          </label>
          <p className="text-xs text-gris">✿ {DELIVERY_NOTE}</p>
          <textarea name="notes" rows={2} placeholder="Nota para nosotras (opcional)" className={field} />
        </Step>

        <Step n={3} title="¿cómo quieres pagar?" done={false} accent>
          <div role="radiogroup" aria-label="Forma de pago" className="grid gap-3 sm:grid-cols-3">
            {SHOP_PAY_METHODS.map((m) => {
              const on = method === m.key;
              const t = METHOD_THEME[m.key];
              return (
                <button
                  key={m.key}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => setMethod(m.key)}
                  className={`group relative flex items-center gap-3 rounded-2xl border-2 p-4 text-left transition sm:flex-col sm:items-start sm:gap-2 ${on ? `${t.ring} ${t.soft} shadow-md` : "border-black/10 bg-white hover:-translate-y-0.5 hover:shadow-sm"}`}
                >
                  <span key={on ? "on" : "off"} className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${on ? `${t.solid} eh-wiggle` : "bg-black/5 text-gris"}`}>
                    <MethodIcon method={m.key} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-serif text-lg font-bold lowercase italic leading-tight">{m.label}</span>
                    <span className="block text-xs leading-snug text-gris">{m.hint}</span>
                  </span>
                  <span className={`absolute right-3 top-3 flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-bold transition ${on ? `${t.solid} scale-100` : "scale-0"}`}>✓</span>
                </button>
              );
            })}
          </div>

          <div key={method} className={`eh-drop rounded-2xl border-2 border-dashed p-4 text-sm ${theme.dash}`}>
            {manual ? (
              <>
                <p className="font-semibold">Así funciona con {method === "yappy" ? "Yappy" : "transferencia"}:</p>
                <ol className="mt-3 grid gap-2 sm:grid-cols-4">
                  {["haces tu pedido", "te mostramos los datos para pagar (y te llegan al correo)", "pagas y nos mandas el comprobante", "confirmamos y empieza el bordado ✿"].map((t, i) => (
                    <li key={t} className="flex items-start gap-2 sm:flex-col">
                      <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${theme.solid}`}>{i + 1}</span>
                      <span className="leading-snug text-tinta/80">{t}</span>
                    </li>
                  ))}
                </ol>
                <p className="mt-3 text-xs text-gris">Tu pedido entra al taller cuando confirmemos el pago. Te avisamos por correo.</p>
              </>
            ) : (
              <p className="flex items-start gap-2"><span aria-hidden>🔒</span><span>Pagas en la página segura de CuboPago y tu pedido se confirma al instante. entrehilos nunca ve los datos de tu tarjeta.</span></p>
            )}
          </div>
        </Step>
      </div>

      <aside className="h-fit space-y-4 rounded-3xl bg-white p-5 shadow-sm ring-2 ring-fucsia/15 md:sticky md:top-24">
        <h2 className="font-serif text-2xl font-bold lowercase italic text-fucsia">tu pedido</h2>
        <ul className="space-y-3 text-sm">
          {lines.map((l) => {
            const photo = l.product.variant_photos?.[l.size ?? ""] ?? l.product.image_url;
            return (
              <li key={l.id} className="flex items-center gap-3">
                <span className="relative h-14 w-12 shrink-0 overflow-hidden rounded-lg bg-crema">
                  {photo ? <img src={photo} alt="" className="h-full w-full object-cover" /> : <span className="flex h-full items-center justify-center text-fucsia">✿</span>}
                  {l.qty > 1 && <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-fucsia px-1 text-[10px] font-bold text-white">{l.qty}</span>}
                </span>
                <span className="min-w-0 flex-1 lowercase leading-snug">{l.product.name}{l.size && !["única", "propio"].includes(l.size) ? ` · ${l.size}` : ""}{l.custom ? ` · bordado ${embroideryOf(l.custom.embroidery)?.label.toLowerCase()}` : ""}
                  {l.product.preorder && !l.custom && <span className="block text-xs normal-case text-lavanda">Pre-order · {preorderLabel(l.product.preorder_date)}</span>}
                </span>
                <span className="whitespace-nowrap text-right">
                  {l.sale && <s className="mr-1.5 text-xs text-gris">{money(l.listPrice * l.qty)}</s>}
                  {money(l.price * l.qty)}
                </span>
              </li>
            );
          })}
          {saleSaved > 0 ? <li className="rounded-lg bg-lima px-3 py-2 text-xs font-semibold text-tinta">✿ Ahorras {money(saleSaved)} con el {SALE.name} (−{SALE.pct}%)</li> : null}
          {applied && discountAmt > 0 ? <li className="flex justify-between text-fucsia"><span>{applied.sale ? `✿ ${SALE.name}` : "Descuento"} {applied.pct}% · {applied.code}</span><span className="whitespace-nowrap">−{money(discountAmt)}</span></li> : null}
          {delivery === "delivery" && fee ? <li className="flex justify-between"><span>Delivery · {zoneName}</span><span>{money(fee)}</span></li> : null}
        </ul>
        <div className="border-t border-dashed border-black/15 pt-3">
          {applied ? (
            <p className="flex items-center justify-between text-sm">
              <span>Código <b>{applied.code}</b> aplicado ✓</span>
              <button type="button" onClick={() => { setApplied(null); setCodeInput(""); }} className="text-xs text-gris underline">Quitar</button>
            </p>
          ) : (
            <div className="flex gap-2">
              <input value={codeInput} onChange={(e) => setCodeInput(e.target.value.toUpperCase())} placeholder="Código de descuento" autoCapitalize="characters" className="w-full rounded-full border border-black/15 px-4 py-2 text-sm outline-none focus:border-fucsia"
                onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); applyCode((e.currentTarget.form?.elements.namedItem("email") as HTMLInputElement | null)?.value ?? ""); } }} />
              <button type="button" disabled={checking || !codeInput.trim()} onClick={(e) => applyCode((e.currentTarget.form?.elements.namedItem("email") as HTMLInputElement | null)?.value ?? "")} className="shrink-0 rounded-full border border-tinta px-4 text-sm disabled:opacity-40">
                {checking ? "…" : "Aplicar"}
              </button>
            </div>
          )}
          {codeMsg && <p className="mt-2 text-xs text-red-700">{codeMsg}</p>}
          {applied?.sale && (discountAmt === 0 || excludedInCart) && (
            <p className="mt-2 text-xs text-gris">El {SALE.pct}% aplica a piezas de la colección. No entran en el sale los custom orders ni el t-shirt y tank top panamá, ni el denim fringe belt.</p>
          )}
          {!applied && saleRunning() && (
            <p className="mt-2 text-xs text-fucsia">✿ {SALE.name}: el {SALE.pct}% ya va en los precios de las piezas seleccionadas. Tu código de bienvenida queda para después.</p>
          )}
          {saleRunning() && <SaleCountdown tone="crema" className="mt-3" />}
        </div>
        <div className="flex items-end justify-between border-t border-dashed border-black/15 pt-3">
          <span className="font-semibold">Total</span>
          <span className="font-serif text-3xl font-bold italic text-fucsia">{money(total)}</span>
        </div>
        {error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        <button disabled={pending} className={`relative inline-flex w-full items-center justify-center gap-2 overflow-hidden rounded-full px-5 py-4 text-base font-semibold transition active:scale-[.98] disabled:opacity-60 ${theme.button}`}>
          <MethodIcon method={method} small />
          {pending ? (manual ? "Guardando tu pedido…" : "Abriendo pago seguro…") : manual ? `Hacer mi pedido · ${money(total)}` : `Pagar ${money(total)}`}
        </button>
        <p className="text-center text-xs text-gris">
          {manual
            ? `Después de hacer tu pedido te mostramos los datos de ${method === "yappy" ? "Yappy" : "la cuenta"} para pagar.`
            : "Con tarjeta en la página segura de CuboPago."}
        </p>
        <Link href="/tienda/carrito" className="block text-center text-sm text-gris underline">Volver al carrito</Link>
      </aside>
    </form>
  );
}
