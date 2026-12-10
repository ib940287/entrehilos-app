import type { Metadata } from "next";
import { connection } from "next/server";
import { deliveryFee, SHOP_PICKUP_POINTS } from "@/lib/shop";
import { CheckoutForm } from "./CheckoutForm";

export const metadata: Metadata = { title: "Pagar · EntreHilos", robots: { index: false } };

export default async function CheckoutPage() {
  await connection(); // el costo del delivery se lee al momento
  return (
    <main className="mx-auto max-w-4xl px-4 py-8">
      <h1 className="text-center font-serif text-3xl font-bold">Finalizar compra</h1>
      <CheckoutForm pickupPoints={SHOP_PICKUP_POINTS} fee={deliveryFee()} />
    </main>
  );
}
