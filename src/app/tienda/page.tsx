import type { Metadata } from "next";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { PRODUCT_KINDS, kindLabel } from "@/lib/constants";
import { money } from "@/lib/format";
import { Wordmark } from "@/components/Wordmark";

export const metadata: Metadata = {
  title: "EntreHilos · Tienda",
  description: "Ropa y accesorios bordados a mano en Panamá. Cada pieza es única.",
  openGraph: { title: "EntreHilos · Tienda", description: "Bordado a mano en Panamá ✿ made in pty" },
};

const WA = process.env.NEXT_PUBLIC_WHATSAPP;
const IG = process.env.NEXT_PUBLIC_INSTAGRAM ?? "entrehilos.pa";

export default async function Tienda({ searchParams }: PageProps<"/tienda">) {
  const { tipo, drop } = await searchParams;
  const supabase = await createClient();
  let q = supabase
    .from("products")
    .select("id,name,kind,design,price,sizes,stock,image_url,cuanto_url,description,drop_id,drops(name)")
    .eq("is_public", true)
    .eq("active", true)
    .order("created_at", { ascending: false });
  if (tipo) q = q.eq("kind", tipo as string);
  if (drop) q = q.eq("drop_id", drop as string);
  const { data } = await q;
  const products = data ?? [];
  const { data: all } = await supabase.from("products").select("kind, drop_id, drops(name)").eq("is_public", true).eq("active", true);
  const kinds = PRODUCT_KINDS.filter((k) => all?.some((p) => p.kind === k.key));
  const dropsMap = new Map<string, string>();
  all?.forEach((p) => { const d = p.drops as unknown as { name: string } | null; if (p.drop_id && d) dropsMap.set(p.drop_id, d.name); });
  const wa = (text: string) => (WA ? `https://wa.me/${WA}?text=${encodeURIComponent(text)}` : `https://instagram.com/${IG}`);
  const chip = (active: boolean) => `rounded-full px-4 py-1.5 text-sm ring-1 ${active ? "bg-fucsia text-white ring-fucsia" : "bg-white ring-black/10"}`;

  return (
    <div className="min-h-screen bg-crema">
      <header className="bg-fucsia px-4 pb-10 pt-8 text-center text-white">
        <div className="text-6xl md:text-7xl">
          <span className="font-serif font-bold">entre</span><span className="font-serif italic font-bold text-lima">hilos</span>
        </div>
        <p className="mt-3 font-hand text-lg">bordado a mano en Panamá · cada pieza es única, como tú</p>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-8">
        <nav className="mb-6 flex flex-wrap justify-center gap-2">
          <Link href="/tienda" className={chip(!tipo && !drop)}>Todo</Link>
          {[...dropsMap.entries()].map(([id, name]) => <Link key={id} href={`/tienda?drop=${id}`} className={chip(drop === id)}>{name}</Link>)}
          {kinds.map((k) => <Link key={k.key} href={`/tienda?tipo=${k.key}`} className={chip(tipo === k.key)}>{k.label}</Link>)}
        </nav>

        {products.length === 0 ? (
          <p className="py-20 text-center text-gris">Pronto nuevas piezas ✿ Síguenos en <a className="text-fucsia" href={`https://instagram.com/${IG}`}>@{IG}</a></p>
        ) : (
          <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
            {products.map((p) => {
              const soldOut = p.stock !== null && p.stock <= 0;
              return (
                <article key={p.id} className="overflow-hidden rounded-3xl bg-white ring-1 ring-black/5">
                  <div className="relative aspect-square bg-fucsia-50">
                    {p.image_url ? <img src={p.image_url} alt={p.name} className={`h-full w-full object-cover ${soldOut ? "opacity-50 grayscale" : ""}`} /> : <div className="flex h-full items-center justify-center text-5xl"><Wordmark /></div>}
                    {soldOut && <span className="absolute left-3 top-3 rounded-full bg-tinta px-3 py-1 text-xs text-white">Agotado</span>}
                    {!soldOut && p.stock !== null && p.stock <= 3 && <span className="absolute left-3 top-3 rounded-full bg-lima px-3 py-1 text-xs text-tinta">¡Quedan {p.stock}!</span>}
                    {p.stock === null && <span className="absolute left-3 top-3 rounded-full bg-white/90 px-3 py-1 text-xs text-lavanda">Hecho a pedido</span>}
                  </div>
                  <div className="p-4">
                    <div className="text-xs uppercase tracking-wide text-gris">{kindLabel(p.kind)}</div>
                    <h2 className="font-serif text-lg font-bold leading-tight">{p.name}</h2>
                    {p.description && <p className="mt-1 line-clamp-2 text-sm text-gris">{p.description}</p>}
                    {p.sizes?.length > 0 && <p className="mt-1 text-xs text-gris">{p.sizes.join(" · ")}</p>}
                    <div className="mt-3 flex items-center justify-between gap-2">
                      <span className="text-lg font-bold text-fucsia">{money(p.price, 0)}</span>
                      {soldOut ? (
                        <a href={wa(`Hola! Me interesa ${p.name} cuando vuelva a estar disponible`)} target="_blank" rel="noreferrer" className="btn-secondary btn-sm">Avísame</a>
                      ) : p.cuanto_url ? (
                        <a href={p.cuanto_url} target="_blank" rel="noreferrer" className="btn-primary btn-sm">Comprar</a>
                      ) : (
                        <a href={wa(`Hola! Quiero pedir ${p.name}`)} target="_blank" rel="noreferrer" className="btn-primary btn-sm">Pedir</a>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        <section className="mt-12 rounded-3xl bg-lavanda-50 p-8 text-center">
          <h2 className="font-serif text-2xl font-bold">¿Quieres algo único?</h2>
          <p className="mt-2 font-hand text-lg text-lavanda">hacemos diseños a la medida: nombres, fechas, logos, lo que imagines</p>
          <a href={wa("Hola! Quiero un diseño custom")} target="_blank" rel="noreferrer" className="btn-primary mt-4">Pedir un custom</a>
        </section>
        <footer className="py-10 text-center text-sm text-gris">
          Pagos con tarjeta vía Cuanto App · <a href={`https://instagram.com/${IG}`} className="text-fucsia">@{IG}</a> · made in pty ✿
        </footer>
      </main>
    </div>
  );
}
