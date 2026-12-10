import type { Metadata } from "next";
import { CartView } from "./CartView";

export const metadata: Metadata = { title: "Tu carrito · EntreHilos", robots: { index: false } };

export default function CarritoPage() {
  return (
    <main className="mx-auto max-w-4xl px-4 py-8">
      <h1 className="text-center font-serif text-3xl font-bold">Tu carrito</h1>
      <CartView />
    </main>
  );
}
