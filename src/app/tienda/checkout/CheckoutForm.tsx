"use client";
import { useState } from "react";
import Link from "next/link";
import { money } from "@/lib/format";
import { usePricedCart } from "../carrito/CartView";
import { startCheckout } from "../actions";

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

  if (loading) return <p className="py-16 text-center text-gris">Cargando…</p>;
  if (!lines.length || problems > 0) {
    return (
      <div className="py-16 text-center">
        <p className="text-gris">{lines.length ? "Hay piezas de tu carrito que ya no están disponibles." : "Tu carrito está vacío."}</p>
        <Link href={lines.length ? "/tienda/carrito" : "/tienda"} className="btn-primary mt-4">{lines.length ? "Revisar carrito" : "Ver la tienda"}</Link>
      </div>
    );
  }

  const shipping = delivery === "delivery" ? fee ?? 0 : 0;
  const total = subtotal + shipping;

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
        lines: lines.map((l) => ({ productId: l.productId, size: l.size, qty: l.qty })),
      });
      if ("error" in r) { setError(r.error); setPending(false); return; }
      window.location.href = r.url;
    } catch {
      setError("No pudimos conectar. Revisa tu internet e intenta de nuevo.");
      setPending(false);
    }
  }

  const field = "w-full rounded-2xl bg-white px-4 py-3 ring-1 ring-black/15 focus:outline-none focus:ring-2 focus:ring-fucsia";
  const option = (on: boolean) => `flex cursor-pointer items-start gap-3 rounded-2xl p-4 ring-1 ${on ? "bg-fucsia-50 ring-fucsia" : "bg-white ring-black/15"}`;

  return (
    <form onSubmit={onSubmit} className="mt-6 grid gap-6 md:grid-cols-[1fr_320px]">
      <div className="space-y-6">
        <section className="space-y-3">
          <h2 className="font-serif text-xl font-bold">Tus datos</h2>
          <input name="name" required autoComplete="name" defaultValue={saved.name} placeholder="Nombre y apellido" className={field} />
          <div className="grid gap-3 sm:grid-cols-2">
            <input name="phone" required type="tel" autoComplete="tel" inputMode="tel" defaultValue={saved.phone} placeholder="Celular" className={field} />
            <input name="email" required type="email" autoComplete="email" defaultValue={saved.email} placeholder="Email (te llega la factura)" className={field} />
          </div>
        </section>

        <section className="space-y-3">
          <h2 className="font-serif text-xl font-bold">Entrega</h2>
          <label className={option(delivery === "pickup")}>
            <input type="radio" name="delivery" checked={delivery === "pickup"} onChange={() => setDelivery("pickup")} className="mt-1 accent-fucsia" />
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
            <input type="radio" name="delivery" checked={delivery === "delivery"} onChange={() => setDelivery("delivery")} className="mt-1 accent-fucsia" />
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

      <aside className="h-fit space-y-3 rounded-3xl bg-white p-5 ring-1 ring-black/5 md:sticky md:top-20">
        <h2 className="font-serif text-xl font-bold">Tu pedido</h2>
        <ul className="space-y-2 text-sm">
          {lines.map((l) => (
            <li key={`${l.productId}-${l.size}`} className="flex justify-between gap-2">
              <span>{l.qty} × {l.product.name}{l.size && l.size !== "única" ? ` · ${l.size}` : ""}</span>
              <span className="whitespace-nowrap">{money(l.product.price * l.qty)}</span>
            </li>
          ))}
          {delivery === "delivery" && fee ? <li className="flex justify-between"><span>Delivery</span><span>{money(fee)}</span></li> : null}
        </ul>
        <div className="flex justify-between border-t border-black/10 pt-3 text-lg font-bold"><span>Total</span><span>{money(total)}</span></div>
        {error && <p className="rounded-2xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        <button disabled={pending} className="btn-primary w-full py-3 text-base disabled:opacity-60">
          {pending ? "Abriendo pago seguro…" : `Pagar ${money(total)}`}
        </button>
        <p className="text-center text-xs text-gris">Pagas con tarjeta en la página segura de CuboPago. EntreHilos nunca ve los datos de tu tarjeta.</p>
        <Link href="/tienda/carrito" className="block text-center text-sm text-gris underline">Volver al carrito</Link>
      </aside>
    </form>
  );
}
