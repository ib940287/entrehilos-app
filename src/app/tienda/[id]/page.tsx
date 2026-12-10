import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { kindLabel } from "@/lib/constants";
import { money } from "@/lib/format";
import { Wordmark } from "@/components/Wordmark";
import { AddToCart, type SizeStock } from "../AddToCart";

const WA = process.env.NEXT_PUBLIC_WHATSAPP;
const IG = process.env.NEXT_PUBLIC_INSTAGRAM ?? "entrehilos.pa";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function load(id: string) {
  if (!UUID.test(id)) return null;
  const supabase = await createClient();
  const { data } = await supabase
    .from("products")
    .select("id,name,kind,line,price,sizes,image_url,description,product_stock(size,qty)")
    .eq("id", id)
    .eq("is_public", true)
    .eq("active", true)
    .maybeSingle();
  return data;
}

export async function generateMetadata({ params }: PageProps<"/tienda/[id]">): Promise<Metadata> {
  const p = await load((await params).id);
  if (!p) return { title: "EntreHilos · Tienda" };
  return {
    title: `${p.name} · EntreHilos`,
    description: p.description ?? "Bordado a mano en Panamá",
    openGraph: { title: `${p.name} · EntreHilos`, images: p.image_url ? [p.image_url] : undefined },
  };
}

export default async function ProductoPage({ params }: PageProps<"/tienda/[id]">) {
  const p = await load((await params).id);
  if (!p) notFound();

  const stockRows = (p.product_stock ?? []) as SizeStock[];
  // Respeta el orden de tallas del producto
  const sizes: SizeStock[] = (p.sizes?.length ? p.sizes : stockRows.map((s) => s.size)).map((size: string) => ({
    size,
    qty: stockRows.find((s) => s.size === size)?.qty ?? 0,
  }));
  const coleccion = p.line === "coleccion";
  const wa = (text: string) => (WA ? `https://wa.me/${WA}?text=${encodeURIComponent(text)}` : `https://instagram.com/${IG}`);

  return (
    <main className="mx-auto max-w-5xl px-4 py-6">
      <Link href="/tienda" className="text-sm text-gris">← Seguir viendo</Link>
      <div className="mt-4 grid gap-8 md:grid-cols-2">
        <div className="overflow-hidden rounded-3xl bg-fucsia-50 ring-1 ring-black/5">
          {p.image_url
            ? <img src={p.image_url} alt={p.name} className="aspect-square w-full object-cover" />
            : <div className="flex aspect-square items-center justify-center text-6xl"><Wordmark /></div>}
        </div>

        <div className="space-y-5">
          <div>
            <div className="text-xs uppercase tracking-wide text-gris">{kindLabel(p.kind)}</div>
            <h1 className="font-serif text-3xl font-bold leading-tight">{p.name}</h1>
            <div className="mt-2 text-2xl font-bold text-fucsia">{money(p.price)}</div>
          </div>
          {p.description && <p className="whitespace-pre-line text-tinta/80">{p.description}</p>}

          {coleccion ? (
            <AddToCart productId={p.id} sizes={sizes} />
          ) : (
            <div className="space-y-3 rounded-2xl bg-lavanda-50 p-4">
              <p className="text-sm text-lavanda">Esta pieza se hace a pedido con tu diseño. Escríbenos para contarnos tu idea.</p>
              <a href={wa(`Hola! Quiero pedir ${p.name}`)} target="_blank" rel="noreferrer" className="btn-primary w-full py-3">Pedir por WhatsApp</a>
            </div>
          )}

          <ul className="space-y-1 border-t border-black/10 pt-4 text-sm text-gris">
            <li>✿ Bordado a mano en Panamá, cada pieza es única</li>
            <li>✿ Retiro en El Cangrejo o Tumba Muerto, o delivery</li>
            <li>✿ Pago seguro con tarjeta</li>
          </ul>
        </div>
      </div>
    </main>
  );
}
