import type { Metadata } from "next";
import { connection } from "next/server";
import { deliveryFees, SHOP_PICKUP_POINTS } from "@/lib/shop";
import { CheckoutForm } from "./CheckoutForm";

export const metadata: Metadata = { title: "Pagar · entrehilos", robots: { index: false } };

export default async function CheckoutPage() {
  await connection(); // el costo del delivery se lee al momento
  return (
    <main className="pb-16">
      {/* encabezado: mismo lenguaje que la página del pedido (fucsia, hilo de puntadas lima) */}
      <section className="relative overflow-hidden bg-fucsia px-4 pb-16 pt-9 text-white md:px-8 md:pb-20 md:pt-12">
        <svg viewBox="0 0 1200 120" preserveAspectRatio="none" className="pointer-events-none absolute inset-x-0 bottom-2 h-16 w-full opacity-50" aria-hidden>
          <path className="eh-stitch" d="M0 80 C 150 20, 300 120, 450 70 S 750 10, 900 60 S 1100 110, 1200 50" fill="none" stroke="#cdd629" strokeWidth="3" strokeDasharray="1 12" strokeLinecap="round" />
        </svg>
        <div className="eh-rise relative mx-auto max-w-5xl">
          <p className="text-[11px] font-semibold uppercase tracking-[0.3em] text-white/80">Checkout</p>
          <h1 className="mt-2 font-serif text-4xl font-bold lowercase italic leading-tight md:text-6xl">casi tuyo ✿</h1>
          <p className="mt-2 font-hand text-xl text-lima">tus datos, tu entrega y cómo quieres pagar</p>
        </div>
      </section>
      <div className="relative mx-auto -mt-10 max-w-5xl px-4 md:px-8">
        <CheckoutForm pickupPoints={SHOP_PICKUP_POINTS} fees={deliveryFees()} />
      </div>
    </main>
  );
}
