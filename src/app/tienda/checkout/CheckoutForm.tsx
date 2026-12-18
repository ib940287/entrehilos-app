"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { money } from "@/lib/format";
import { embroideryOf } from "@/lib/constants";
import { usePricedCart } from "../carrito/CartView";
import { preorderLabel } from "@/lib/preorder";
import { previewDiscount, startCheckout } from "../actions";
import { CODE_KEY } from "../WelcomePopup";
import { SALE, SALE_CODE_KEY, saleExcluded, saleRunning } from "@/lib/sale";

const SAVED = "entrehilos-datos";

type Saved = { name: string; phone: string; email: string; address: string };

function loadSaved(): Saved {
  try { return { name: "", phone: "", email: "", address: "", ...JSON.parse(localStorage.getItem(SAVED) ?? "{}") }; } catch { return { name: "", phone: "", email: "", address: "" }; }
}

export function CheckoutForm({ pickupPoints, fee }: { pickupPoints: string[]; fee: number | null }) {
  const { loading, lines, subtotal, problems } = usePricedCart();
  const [saved] = useState<Saved>(() => (typeof window === "undefined" ? { name: "", phone: "", email: "", address: "" } : loadSaved()));
  const [delivery, setDelivery] = useState<"pickup" | "delivery">("pickup");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [codeInput, setCodeInput] = useState("");
  const [applied, setApplied] = useState<{ code: string; pct: number; sale?: true } | null>(null);
  const [codeMsg, setCodeMsg] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);

  // Código guardado por un pop-up: se aplica solo. Durante el sale, solo el del sale (el de bienvenida espera).
  useEffect(() => {
    let saved: string | null = null;
    const key = saleRunning() ? SALE_CODE_KEY : CODE_KEY;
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

  if (loading) return <p className="py-16 text-center text-gris">Cargando…</p>;
  if (!lines.length || problems > 0) {
    return (
      <div className="py-16 text-center">
        <p className="text-gris">{lines.length ? "Hay piezas de tu carrito que ya no están disponibles." : "Tu carrito está vacío."}</p>
        <Link href={lines.length ? "/tienda/carrito" : "/"} className="shop-btn mx-auto mt-6 max-w-xs">{lines.length ? "Revisar carrito" : "Ver la tienda"}</Link>
      </div>
    );
  }

  const shipping = delivery === "delivery" ? fee ?? 0 : 0;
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
        notes: get("notes") || null,
        lines: lines.map((l) => ({ productId: l.productId, size: l.size, qty: l.qty, custom: l.custom ?? null })),
        discount_code: applied?.code ?? null,
      });
      if ("error" in r) {
        // Si el código falló (ya usado, no es primer pedido), se quita para que pueda pagar sin él.
        if (applied && /código|primer pedido|terminó/i.test(r.error)) { setApplied(null); setCodeMsg(r.error); try { localStorage.removeItem(applied.sale ? SALE_CODE_KEY : CODE_KEY); } catch { /* */ } }
        setError(r.error); setPending(false); return;
      }
      window.location.href = r.url;
    } catch {
      setError("No pudimos conectar. Revisa tu internet e intenta de nuevo.");
      setPending(false);
    }
  }

  const field = "shop-field";
  const option = (on: boolean) => `flex cursor-pointer items-start gap-3 border p-4 ${on ? "border-tinta" : "border-black/15"}`;

  return (
    <form onSubmit={onSubmit} className="mt-6 grid gap-6 md:grid-cols-[1fr_320px]">
      <div className="space-y-6">
        <section className="space-y-3">
          <h2 className="text-xs font-semibold uppercase tracking-[0.2em]">Tus datos</h2>
          <input name="name" required autoComplete="name" defaultValue={saved.name} placeholder="Nombre y apellido" className={field} />
          <div className="grid gap-3 sm:grid-cols-2">
            <input name="phone" required type="tel" autoComplete="tel" inputMode="tel" defaultValue={saved.phone} placeholder="Celular" className={field} />
            <input name="email" required type="email" autoComplete="email" defaultValue={saved.email} placeholder="Email (te llega la factura)" className={field} />
          </div>
        </section>

        <section className="space-y-3">
          <h2 className="text-xs font-semibold uppercase tracking-[0.2em]">Entrega</h2>
          <label className={option(delivery === "pickup")}>
            <input type="radio" name="delivery" checked={delivery === "pickup"} onChange={() => setDelivery("pickup")} className="mt-1 accent-tinta" />
            <span className="flex-1">
              <span className="font-semibold">Retiro</span> <span className="text-sm text-gris">· gratis</span>
              {delivery === "pickup" && (
                <select name="pickup_point" required defaultValue={pickupPoints[0]} className={`${field} mt-2`}>
                  {pickupPoints.map((p) => <option key={p}>{p}</option>)}
                </select>
              )}
            </span>
          </label>
          <label className={option(delivery === "delivery")}>
            <input type="radio" name="delivery" checked={delivery === "delivery"} onChange={() => setDelivery("delivery")} className="mt-1 accent-tinta" />
            <span className="flex-1">
              <span className="font-semibold">Delivery</span>{" "}
              <span className="text-sm text-gris">· {fee ? money(fee) : "el costo se coordina contigo"}</span>
              {delivery === "delivery" && (
                <textarea name="address" required rows={2} autoComplete="street-address" defaultValue={saved.address} placeholder="Dirección completa (ciudad, barrio, edificio…)" className={`${field} mt-2`} />
              )}
            </span>
          </label>
          <textarea name="notes" rows={2} placeholder="Nota para nosotras (opcional)" className={field} />
        </section>
      </div>

      <aside className="h-fit space-y-3 bg-crema p-5 md:sticky md:top-24">
        <h2 className="text-xs font-semibold uppercase tracking-[0.2em]">Tu pedido</h2>
        <ul className="space-y-2 text-sm">
          {lines.map((l) => (
            <li key={l.id} className="flex justify-between gap-2">
              <span className="lowercase">{l.qty} × {l.product.name}{l.size && !["única", "propio"].includes(l.size) ? ` · ${l.size}` : ""}{l.custom ? ` · bordado ${embroideryOf(l.custom.embroidery)?.label.toLowerCase()}` : ""}
                {l.product.preorder && !l.custom && <span className="block text-xs text-lavanda">Pre-order · {preorderLabel(l.product.preorder_date)}</span>}
              </span>
              <span className="whitespace-nowrap text-right">
                {l.sale && <s className="mr-1.5 text-xs text-gris">{money(l.listPrice * l.qty)}</s>}
                {money(l.price * l.qty)}
              </span>
            </li>
          ))}
          {saleSaved > 0 ? <li className="rounded-lg bg-lima px-3 py-2 text-xs font-semibold text-tinta">✿ Ahorras {money(saleSaved)} con el {SALE.name} (−{SALE.pct}%)</li> : null}
          {applied && discountAmt > 0 ? <li className="flex justify-between text-fucsia"><span>{applied.sale ? `✿ ${SALE.name}` : "Descuento"} {applied.pct}% · {applied.code}</span><span className="whitespace-nowrap">−{money(discountAmt)}</span></li> : null}
          {delivery === "delivery" && fee ? <li className="flex justify-between"><span>Delivery</span><span>{money(fee)}</span></li> : null}
        </ul>
        <div className="border-t border-black/10 pt-3">
          {applied ? (
            <p className="flex items-center justify-between text-sm">
              <span>Código <b>{applied.code}</b> aplicado ✓</span>
              <button type="button" onClick={() => { setApplied(null); setCodeInput(""); }} className="text-xs text-gris underline">Quitar</button>
            </p>
          ) : (
            <div className="flex gap-2">
              <input value={codeInput} onChange={(e) => setCodeInput(e.target.value.toUpperCase())} placeholder="Código de descuento" autoCapitalize="characters" className="shop-field py-2 text-sm"
                onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); applyCode((e.currentTarget.form?.elements.namedItem("email") as HTMLInputElement | null)?.value ?? ""); } }} />
              <button type="button" disabled={checking || !codeInput.trim()} onClick={(e) => applyCode((e.currentTarget.form?.elements.namedItem("email") as HTMLInputElement | null)?.value ?? "")} className="shrink-0 border border-tinta px-4 text-sm disabled:opacity-40">
                {checking ? "…" : "Aplicar"}
              </button>
            </div>
          )}
          {codeMsg && <p className="mt-2 text-xs text-red-700">{codeMsg}</p>}
          {applied?.sale && (discountAmt === 0 || excludedInCart) && (
            <p className="mt-2 text-xs text-gris">El {SALE.pct}% aplica a piezas de la colección. No entran en el sale los custom orders ni el t-shirt y tank top panamá, ni el denim belt bandana.</p>
          )}
          {!applied && saleRunning() && (
            <p className="mt-2 text-xs text-fucsia">✿ {SALE.name}: usa el código <b>{SALE.code}</b> para tu {SALE.pct}% off.</p>
          )}
        </div>
        <div className="flex justify-between border-t border-black/10 pt-3 text-lg font-bold"><span>Total</span><span>{money(total)}</span></div>
        {error && <p className="bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        <button disabled={pending} className="shop-btn">
          {pending ? "Abriendo pago seguro…" : `Pagar ${money(total)}`}
        </button>
        <p className="text-center text-xs text-gris">Pagas con tarjeta en la página segura de CuboPago. entrehilos nunca ve los datos de tu tarjeta.</p>
        <Link href="/tienda/carrito" className="block text-center text-sm text-gris underline">Volver al carrito</Link>
      </aside>
    </form>
  );
}
