import type { Metadata } from "next";
import Link from "next/link";
import { KIND_PLURAL, publicProducts } from "./shop-data";
import { ProductCard, ProductRow } from "./ProductCard";
import { ShopImage } from "./ShopImage";
import { averageRating, galleryPhotos, publicUgc, reviewViews } from "@/lib/ugc";
import { UgcMarquee } from "./ugc/UgcMarquee";
import { TestimonialCarousel } from "./ugc/TestimonialCarousel";
import { JsonLd, SITE_DESCRIPTION, SITE_NAME, SITE_URL, absUrl, productPath, storeJsonLd } from "@/lib/seo";

const LIST_SEO: Record<string, { title: string; description: string }> = {
  coleccion: { title: "Colección EntreHilos: ropa bordada a mano en Panamá", description: "T-shirts, tank tops y carteras bordadas a mano en Panamá, listas para llevar. Pocas piezas de cada diseño. Compra en línea con tarjeta." },
  custom: { title: "Bordado custom a pedido en Panamá", description: "Diseña tu prenda bordada a mano: nombres, fechas, logos o tu idea. T-shirts, totes y más desde $50 con la prenda incluida. Hecho en Panamá." },
  todo: { title: "Toda la tienda", description: SITE_DESCRIPTION },
};
const KIND_SEO: Record<string, string> = {
  tshirt: "T-shirts bordados a mano en Panamá",
  tank: "Tank tops bordados a mano en Panamá",
  camisa: "Camisas bordadas a mano en Panamá",
  tote: "Tote bags bordadas a mano en Panamá",
  cartera: "Carteras bordadas a mano en Panamá",
};

export async function generateMetadata({ searchParams }: PageProps<"/tienda">): Promise<Metadata> {
  const { tipo, ver } = await searchParams;
  const all = await publicProducts();
  const hero = all.find((p) => p.image_url);
  const images = hero?.image_url ? [{ url: absUrl(hero.image_url), alt: "Ropa bordada a mano por EntreHilos" }] : [{ url: `${SITE_URL}/icon-512.png` }];
  let title = `${SITE_NAME} | Ropa bordada a mano en Panamá`;
  let description = SITE_DESCRIPTION;
  let canonical = "/";
  if (typeof tipo === "string") {
    title = `${KIND_SEO[tipo] ?? KIND_PLURAL[tipo] ?? "Tienda"} | ${SITE_NAME}`;
    description = `${KIND_SEO[tipo] ?? KIND_PLURAL[tipo] ?? "Piezas"} por EntreHilos. Diseños únicos y cantidades limitadas. Compra en línea con retiro o delivery en Ciudad de Panamá.`;
    canonical = `/?tipo=${encodeURIComponent(tipo)}`;
  } else if (typeof ver === "string") {
    const l = LIST_SEO[ver] ?? LIST_SEO.coleccion;
    title = `${l.title} | ${SITE_NAME}`;
    description = l.description;
    canonical = `/?ver=${LIST_SEO[ver] ? ver : "coleccion"}`;
  }
  return {
    title: { absolute: title },
    description,
    alternates: { canonical },
    openGraph: { type: "website", url: canonical, title, description, images, siteName: SITE_NAME, locale: "es_PA" },
    twitter: { card: "summary_large_image", title, description, images: images.map((i) => i.url) },
  };
}

function listJsonLd(name: string, items: { name: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name,
    itemListElement: items.map((p, i) => ({ "@type": "ListItem", position: i + 1, url: absUrl(productPath(p)), name: p.name })),
  };
}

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
        <JsonLd data={listJsonLd(title, list)} />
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

  // Fotos y reseñas de clientas: cada sección solo aparece si hay contenido publicado.
  const ugc = await publicUgc();
  const photos = galleryPhotos(ugc.photos);
  const reviews = reviewViews(ugc.reviews);
  // Las reseñas sin foto propia se acompañan con fotos de clientas (sin repetir la misma seguida).
  const spare = photos.filter((ph) => !reviews.some((r) => r.photo_url === ph.image_url));
  const testimonials = reviews.slice(0, 8).map((r, i) => ({ ...r, photo_url: r.photo_url ?? spare[i % Math.max(1, spare.length)]?.image_url ?? null }));

  return (
    <main>
      <JsonLd data={storeJsonLd()} />
      <JsonLd data={listJsonLd("Colección EntreHilos", all)} />
      <section className="relative">
        <div className="relative h-[78vh] max-h-[720px] min-h-[420px] overflow-hidden bg-fucsia">
          {hero?.image_url && <ShopImage src={hero.image_url} alt={`${hero.name}, ropa bordada a mano en Panamá por EntreHilos`} sizes="100vw" priority />}
          <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-black/5 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 px-6 pb-10 text-center text-white">
            <h1>
              <span className="block font-hand text-xl font-normal">bordado a mano en Panamá</span>
              <span className="mt-1 block font-serif text-4xl font-bold italic md:text-5xl">Colección EntreHilos</span>
            </h1>
            <Link href="/?ver=coleccion" className="mt-5 inline-block border border-white px-8 py-3 text-sm tracking-wide transition hover:bg-white hover:text-tinta">Ver todo</Link>
          </div>
        </div>
      </section>

      {kinds.length > 1
        ? kinds.map((k) => <ProductRow key={k} title={KIND_PLURAL[k] ?? k} href={`/?tipo=${k}`} products={coleccion.filter((p) => p.kind === k)} />)
        : <ProductRow title="Colección" href="/?ver=coleccion" products={coleccion} />}

      <UgcMarquee photos={photos} />

      <ProductRow title="Custom a pedido" href="/?ver=custom" products={custom} />

      <TestimonialCarousel reviews={testimonials} avg={averageRating(reviews)} count={reviews.length} />

      <section className="mx-auto mt-6 max-w-6xl px-4">
        <div className="grid items-center gap-6 bg-lavanda-50 p-8 md:grid-cols-2">
          <div>
            <h2 className="font-serif text-3xl font-bold">¿Quieres algo único?</h2>
            <p className="mt-2 font-hand text-lg text-lavanda">hacemos diseños a la medida: nombres, fechas, logos, lo que imagines</p>
            <p className="mt-3 text-sm text-gris">Bordado pequeño $50 · mediano $70 · grande $85, con la prenda incluida.</p>
          </div>
          <div className="space-y-3">
            {custom.length > 0 && <Link href="/?ver=custom" className="shop-btn">Diseñar mi custom</Link>}
            <a href={wa("Hola! Tengo una duda sobre un diseño custom")} target="_blank" rel="noreferrer" className="shop-btn-outline">¿Dudas? Escríbenos</a>
          </div>
        </div>
      </section>

      <section className="mx-auto mt-14 max-w-3xl px-4 text-center">
        <h2 className="font-serif text-2xl font-bold">Ropa bordada a mano en Panamá</h2>
        <p className="mt-3 text-sm leading-relaxed text-gris">
          En EntreHilos bordamos a mano, una por una, t-shirts, tank tops, carteras y tote bags con diseños inspirados en Panamá.
          Cada pieza tiene pequeñas variaciones que la hacen única, por eso hacemos pocas de cada diseño.
          También bordamos tus ideas: nombres, fechas, logos o regalos personalizados.
          Compra en línea con tarjeta y retira gratis en El Cangrejo o Tumba Muerto, o pide delivery en Ciudad de Panamá.
        </p>
      </section>
    </main>
  );
}
