import type { Metadata } from "next";
import Link from "next/link";
import { KIND_PLURAL, publicProducts } from "./shop-data";
import { ProductCard, ProductRow } from "./ProductCard";

export const metadata: Metadata = {
  title: "EntreHilos · Tienda",
  description: "Ropa y accesorios bordados a mano en Panamá. Cada pieza es única.",
  openGraph: { title: "EntreHilos · Tienda", description: "Bordado a mano en Panamá ✿ made in pty" },
};

const WA = process.env.NEXT_PUBLIC_WHATSAPP;
const IG = process.env.NEXT_PUBLIC_INSTAGRAM ?? "entrehilos.pa";

export default async function Tienda({ searchParams }: PageProps<"/tienda">) {
  const { tipo, ver } = await searchParams;
  const all = await publicProducts();
  const coleccion = all.filter((p) => p.line === "coleccion");
  const custom = all.filter((p) => p.line !== "coleccion");
  const wa = (text: string) => (WA ? `https://wa.me/${WA}?text=${encodeURIComponent(text)}` : `https://instagram.com/${IG}`);

  // ---------- Listado (una categoría o todo) ----------
  if (typeof tipo === "string" || typeof ver === "string") {
    const list = typeof tipo === "string" ? coleccion.filter((p) => p.kind === tipo) : ver === "custom" ? custom : ver === "todo" ? all : coleccion;
    const title = typeof tipo === "string" ? KIND_PLURAL[tipo] ?? tipo : ver === "custom" ? "Custom a pedido" : ver === "todo" ? "Todo" : "Colección EntreHilos";
    const intro = ver === "custom"
      ? "Elige la prenda, el tamaño del bordado y cuéntanos tu idea. Pequeño $50 · Mediano $70 · Grande $85, con la prenda incluida."
      : "Piezas bordadas a mano en Panamá, listas para llevar. Hay pocas de cada una.";
    return (
      <main className="mx-auto max-w-6xl px-4 pb-8 pt-8">
        <h1 className="text-center font-serif text-3xl font-bold">{title}</h1>
        <p className="mx-auto mt-2 max-w-md text-center text-sm text-gris">{intro}</p>
        {list.length === 0 ? (
          <p className="py-20 text-center text-gris">Pronto nuevas piezas ✿</p>
        ) : (
          <div className="mt-8 grid grid-cols-2 gap-x-3 gap-y-8 md:grid-cols-4">
            {list.map((p) => <ProductCard key={p.id} p={p} />)}
          </div>
        )}
        {ver === "custom" && (
          <div className="mx-auto mt-10 max-w-sm"><a href={wa("Hola! Tengo una duda sobre un diseño custom")} target="_blank" rel="noreferrer" className="shop-btn-outline">¿Dudas? Escríbenos</a></div>
        )}
      </main>
    );
  }

  // ---------- Inicio ----------
  const hero = coleccion.find((p) => p.image_url && (p.stock ?? 0) > 0) ?? coleccion.find((p) => p.image_url) ?? all.find((p) => p.image_url);
  const kinds = [...new Set(coleccion.map((p) => p.kind))];

  return (
    <main>
      <section className="relative">
        <div className="relative h-[78vh] max-h-[720px] min-h-[420px] overflow-hidden bg-fucsia">
          {hero?.image_url && <img src={hero.image_url} alt="" className="h-full w-full object-cover" />}
          <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-black/5 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 px-6 pb-10 text-center text-white">
            <p className="font-hand text-xl">bordado a mano en Panamá</p>
            <h1 className="mt-1 font-serif text-4xl font-bold italic md:text-5xl">Colección EntreHilos</h1>
            <Link href="/tienda?ver=coleccion" className="mt-5 inline-block border border-white px-8 py-3 text-sm tracking-wide transition hover:bg-white hover:text-tinta">Ver todo</Link>
          </div>
        </div>
      </section>

      {kinds.length > 1
        ? kinds.map((k) => <ProductRow key={k} title={KIND_PLURAL[k] ?? k} href={`/tienda?tipo=${k}`} products={coleccion.filter((p) => p.kind === k)} />)
        : <ProductRow title="Colección" href="/tienda?ver=coleccion" products={coleccion} />}

      <ProductRow title="Custom a pedido" href="/tienda?ver=custom" products={custom} />

      <section className="mx-auto mt-6 max-w-6xl px-4">
        <div className="grid items-center gap-6 bg-lavanda-50 p-8 md:grid-cols-2">
          <div>
            <h2 className="font-serif text-3xl font-bold">¿Quieres algo único?</h2>
            <p className="mt-2 font-hand text-lg text-lavanda">hacemos diseños a la medida: nombres, fechas, logos, lo que imagines</p>
            <p className="mt-3 text-sm text-gris">Bordado pequeño $50 · mediano $70 · grande $85, con la prenda incluida.</p>
          </div>
          <div className="space-y-3">
            {custom.length > 0 && <Link href="/tienda?ver=custom" className="shop-btn">Diseñar mi custom</Link>}
            <a href={wa("Hola! Tengo una duda sobre un diseño custom")} target="_blank" rel="noreferrer" className="shop-btn-outline">¿Dudas? Escríbenos</a>
          </div>
        </div>
      </section>
    </main>
  );
}
