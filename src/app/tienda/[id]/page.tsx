import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { money } from "@/lib/format";
import { deliveryFee } from "@/lib/shop";
import { AddToCart, type SizeStock } from "../AddToCart";
import { CustomizeForm } from "../CustomizeForm";
import { EMBROIDERY_SIZES } from "@/lib/constants";
import { ProductTabs } from "../ProductTabs";
import { ProductRow } from "../ProductCard";
import { publicProducts } from "../shop-data";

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
  const sizes: SizeStock[] = (p.sizes?.length ? p.sizes : stockRows.map((s) => s.size)).map((size: string) => ({
    size,
    qty: stockRows.find((s) => s.size === size)?.qty ?? 0,
  }));
  const coleccion = p.line === "coleccion";

  const others = (await publicProducts()).filter((x) => x.id !== p.id);
  const related = [...others.filter((x) => x.kind === p.kind), ...others.filter((x) => x.kind !== p.kind)].slice(0, 10);

  return (
    <main>
      <div className="mx-auto grid max-w-6xl md:grid-cols-2 md:gap-10 md:px-4 md:pt-8">
        <div className="aspect-[3/4] overflow-hidden bg-fucsia-50 md:sticky md:top-24 md:h-fit">
          {p.image_url
            ? <img src={p.image_url} alt={p.name} className="h-full w-full object-cover" />
            : <div className="flex h-full items-center justify-center font-serif text-5xl"><span className="font-bold text-fucsia">entre</span><span className="font-bold italic text-lima-700">hilos</span></div>}
        </div>

        <div className="space-y-6 px-4 pt-6 md:px-0 md:pt-4">
          <div>
            <div className="text-[11px] uppercase tracking-[0.3em] text-gris">EntreHilos</div>
            <h1 className="mt-1 font-serif text-3xl font-bold leading-tight">{p.name}</h1>
            <div className="mt-2 text-lg">{coleccion ? money(p.price) : `Desde ${money(EMBROIDERY_SIZES[0].price)}`}</div>
          </div>

          {coleccion ? (
            <AddToCart product={{ id: p.id, name: p.name, price: Number(p.price), image_url: p.image_url }} sizes={sizes} />
          ) : (
            <CustomizeForm product={{ id: p.id, name: p.name, image_url: p.image_url }} sizes={p.sizes ?? []} />
          )}

          <ProductTabs description={p.description} fee={deliveryFee()} />
        </div>
      </div>

      {related.length > 0 && (
        <div className="mt-14 bg-crema">
          <ProductRow title="También te puede gustar" href="/tienda?ver=todo" products={related} />
        </div>
      )}
    </main>
  );
}
