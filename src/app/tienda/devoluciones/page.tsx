import type { Metadata } from "next";
import Link from "next/link";
import { RETURN_POLICY } from "@/lib/policy";
import { SITE_NAME } from "@/lib/seo";

export const metadata: Metadata = {
  title: `Cambios y devoluciones | ${SITE_NAME}`,
  description: "Política de cambios y devoluciones de entrehilos: 30 días para piezas de stock sin usar; los pedidos personalizados no tienen devolución.",
  alternates: { canonical: "/cambios-y-devoluciones" },
};

/** Política de cambios y devoluciones (la misma que va en la factura). URL pública: /cambios-y-devoluciones. */
export default function DevolucionesPage() {
  return (
    <main className="mx-auto max-w-2xl px-4 pb-16 pt-10 md:pt-14">
      <p className="text-[11px] uppercase tracking-[0.3em] text-lavanda">políticas</p>
      <h1 className="mt-2 font-serif text-4xl font-bold italic lowercase leading-tight">cambios y devoluciones</h1>
      <ul className="mt-8 space-y-5">
        {RETURN_POLICY.map((p) => (
          <li key={p.title} className="text-sm leading-relaxed text-gris">
            <span className="font-semibold text-tinta">{p.title}</span> {p.body.replace("con esta factura", "con tu factura")}
          </li>
        ))}
      </ul>
      <Link href="/" className="shop-btn-outline mt-10">Volver a la tienda</Link>
    </main>
  );
}
