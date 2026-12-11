import type { Metadata } from "next";
import { KIND_PLURAL, publicProducts } from "./shop-data";
import { ProductCard } from "./ProductCard";
import { AtelierSection, CustomExamples, CustomPick, PanamaBanner, XmasSection, reelSlides } from "./BrandSections";
import { OG_IMAGE, isXmasSeason } from "./brand-photos";
import { ReelHero } from "./ReelHero";
import { LineTabs, type Line } from "./LineTabs";
import { JoinSection } from "./JoinSection";
import { SpottedCarousel, type SpottedItem } from "./ugc/SpottedCarousel";
import { photoAlt } from "./ugc/alt";
import { heroMedia } from "@/lib/shop-settings";
import { averageRating, galleryPhotos, instagramEmbed, publicUgc, reviewViews } from "@/lib/ugc";
import { TestimonialCarousel } from "./ugc/TestimonialCarousel";
import { JsonLd, SITE_DESCRIPTION, SITE_NAME, SITE_URL, absUrl, productPath, storeJsonLd } from "@/lib/seo";

const LIST_SEO: Record<string, { title: string; description: string }> = {
  coleccion: { title: "Colección entrehilos: ropa bordada a mano en Panamá", description: "T-shirts, tank tops y carteras bordadas a mano en Panamá, listas para llevar. Pocas piezas de cada diseño. Compra en línea con tarjeta." },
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
  const first = all.find((p) => p.image_url);
  const listImage = first?.image_url ? { url: absUrl(first.image_url), alt: "Ropa bordada a mano por entrehilos" } : { url: `${SITE_URL}/icon-512.png` };
  // Portada: foto de la marca; listados: la primera pieza con foto.
  const images = typeof tipo === "string" || typeof ver === "string" ? [listImage] : [{ url: absUrl(OG_IMAGE.src), alt: OG_IMAGE.alt }];
  let title = `${SITE_NAME} | Ropa bordada a mano en Panamá`;
  let description = SITE_DESCRIPTION;
  let canonical = "/";
  if (typeof tipo === "string") {
    title = `${KIND_SEO[tipo] ?? KIND_PLURAL[tipo] ?? "Tienda"} | ${SITE_NAME}`;
    description = `${KIND_SEO[tipo] ?? KIND_PLURAL[tipo] ?? "Piezas"} por entrehilos. Diseños únicos y cantidades limitadas. Compra en línea con retiro o delivery en Ciudad de Panamá.`;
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
    const title = typeof tipo === "string" ? KIND_PLURAL[tipo] ?? tipo : ver === "custom" ? "Custom a pedido" : ver === "todo" ? "Todo" : "Colección entrehilos";
    const intro = ver === "custom"
      ? "Elige la prenda, el tamaño del bordado y cuéntanos tu idea. Pequeño $50 · Mediano $70 · Grande $85, con la prenda incluida."
      : "Piezas bordadas a mano en Panamá, listas para llevar. Hay pocas de cada una.";
    return (
      <main className="mx-auto max-w-6xl px-4 pb-8 pt-8">
        <JsonLd data={listJsonLd(title, list)} />
        <h1 className="text-center font-serif text-3xl font-bold">{title}</h1>
        <p className="mx-auto mt-2 max-w-md text-center text-sm text-gris">{intro}</p>
        {ver === "custom" && <div className="mt-6"><CustomExamples /></div>}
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

  // ---------- Inicio (estructura tipo reel: portada, líneas, taller, destacado, custom, spotted, únete) ----------
  const kinds = [...new Set(coleccion.map((p) => p.kind))];
  const lines: Line[] = [
    ...(kinds.length > 1 ? [{ key: "todo", label: "Lo nuevo", href: "/?ver=coleccion", products: coleccion }] : []),
    ...kinds.map((k) => ({ key: k, label: KIND_PLURAL[k] ?? k, href: `/?tipo=${k}`, products: coleccion.filter((p) => p.kind === k) })),
    { key: "custom", label: "Custom", href: "/?ver=custom", products: custom },
  ];

  const [ugc, hero] = await Promise.all([publicUgc(), heroMedia()]);
  const photos = galleryPhotos(ugc.photos);
  const reviews = reviewViews(ugc.reviews);
  // Las reseñas sin foto propia se acompañan con fotos de clientas (sin repetir la misma seguida).
  const spare = photos.filter((ph) => !reviews.some((r) => r.photo_url === ph.image_url));
  const testimonials = reviews.slice(0, 8).map((r, i) => ({ ...r, photo_url: r.photo_url ?? spare[i % Math.max(1, spare.length)]?.image_url ?? null }));

  // "seen on u": solo fotos de clientas reales (nunca fotos de la marca ni de inventario). Sin fotos, la sección no sale.
  const spotted: SpottedItem[] = [...ugc.embeds.map((e) => ({ id: e.id, src: "", alt: `${e.customer_name ?? "Clienta"} con su pieza entrehilos en Instagram`, handle: e.instagram ? `@${e.instagram}` : e.customer_name ?? "", href: instagramEmbed(e.url)!.url, external: true, embed: instagramEmbed(e.url)!.embed })), ...photos.slice(0, 16).map((p) => ({ id: p.id, src: p.image_url, alt: photoAlt(p), handle: p.instagram ? `@${p.instagram}` : p.customer_name ?? "", href: p.product_href ?? "/clientas" }))];

  return (
    <main>
      <JsonLd data={storeJsonLd()} />
      <JsonLd data={listJsonLd("Colección entrehilos", all)} />
      <ReelHero video={hero.video} poster={hero.poster} slides={reelSlides()} instagram={IG} eyebrow={isXmasSeason() ? "xmas drop" : "nuevo drop"} />

      <LineTabs lines={lines} />

      <AtelierSection />

      <XmasSection />

      <CustomPick whatsappHref={wa("Hola! Tengo una duda sobre un diseño custom")} hasCustom={custom.length > 0} />

      <SpottedCarousel items={spotted} instagram={IG} />

      <TestimonialCarousel reviews={testimonials} avg={averageRating(reviews)} count={reviews.length} />

      <JoinSection />

      <PanamaBanner>
        <h2 className="font-serif text-2xl font-bold">Ropa bordada a mano en Panamá</h2>
        <p className="mt-3 text-sm leading-relaxed text-gris">
          En entrehilos bordamos a mano, una por una, t-shirts, tank tops, carteras y tote bags con diseños inspirados en Panamá.
          Cada pieza tiene pequeñas variaciones que la hacen única, por eso hacemos pocas de cada diseño.
          También bordamos tus ideas: nombres, fechas, logos o regalos personalizados.
          Compra en línea con tarjeta y retira gratis en El Cangrejo o Tumba Muerto, o pide delivery en Ciudad de Panamá.
        </p>
      </PanamaBanner>
    </main>
  );
}
