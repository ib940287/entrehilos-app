import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd, SITE_NAME, SITE_URL, INSTAGRAM, absUrl } from "@/lib/seo";
import { averageRating, galleryPhotos, instagramEmbed, publicUgc, reviewViews } from "@/lib/ugc";
import { UgcGallery } from "../ugc/UgcGallery";
import { photoAlt } from "../ugc/alt";
import { RatingSummary, ReviewsWall } from "../ugc/Reviews";
import { SpottedCarousel } from "../ugc/SpottedCarousel";

const WA = process.env.NEXT_PUBLIC_WHATSAPP;
const TITLE = "Nuestras clientas: fotos y reseñas";
const DESCRIPTION = "Fotos reales de clientas usando sus t-shirts y piezas bordadas a mano por entrehilos en Panamá, y lo que dicen de nosotras.";

export async function generateMetadata(): Promise<Metadata> {
  const { photos, reviews } = await publicUgc();
  const empty = photos.length === 0 && reviews.length === 0;
  const images = photos.slice(0, 4).map((p) => ({ url: absUrl(p.image_url), alt: photoAlt(p) }));
  return {
    title: { absolute: `${TITLE} | ${SITE_NAME}` },
    description: DESCRIPTION,
    alternates: { canonical: "/clientas" },
    robots: empty ? { index: false, follow: true } : undefined,
    openGraph: { type: "website", url: "/clientas", title: `${TITLE} | ${SITE_NAME}`, description: DESCRIPTION, images: images.length ? images : [{ url: `${SITE_URL}/icon-512.png` }], siteName: SITE_NAME, locale: "es_PA" },
    twitter: { card: "summary_large_image", title: `${TITLE} | ${SITE_NAME}`, description: DESCRIPTION, images: images.map((i) => i.url) },
  };
}

export default async function ClientasPage() {
  const ugc = await publicUgc();
  const photos = galleryPhotos(ugc.photos);
  const reviews = reviewViews(ugc.reviews);
  const avg = averageRating(reviews);
  const sendText = "Hola! Les quiero mandar una foto con mi pieza entrehilos ✿";
  const sendHref = WA ? `https://wa.me/${WA}?text=${encodeURIComponent(sendText)}` : `https://instagram.com/${INSTAGRAM}`;

  const ld = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        "@id": `${SITE_URL}/clientas#pagina`,
        url: `${SITE_URL}/clientas`,
        name: TITLE,
        description: DESCRIPTION,
        inLanguage: "es-PA",
        isPartOf: { "@id": `${SITE_URL}/#web` },
        about: { "@id": `${SITE_URL}/#tienda` },
        ...(photos.length > 0 && {
          mainEntity: {
            "@type": "ImageGallery",
            name: "Clientas usando entrehilos",
            associatedMedia: photos.slice(0, 30).map((p) => ({
              "@type": "ImageObject",
              contentUrl: absUrl(p.image_url),
              caption: p.caption || photoAlt(p),
              ...(p.width && p.height && { width: p.width, height: p.height }),
            })),
          },
        }),
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Tienda", item: `${SITE_URL}/` },
          { "@type": "ListItem", position: 2, name: "Clientas", item: `${SITE_URL}/clientas` },
        ],
      },
    ],
  };

  return (
    <main>
      <JsonLd data={ld} />
      <header className="relative overflow-hidden bg-fucsia-50 px-4 pb-10 pt-12 text-center">
        <span aria-hidden className="pointer-events-none absolute -left-6 top-2 select-none font-serif text-[10rem] italic leading-none text-fucsia/10">✿</span>
        <span aria-hidden className="pointer-events-none absolute -right-4 bottom-0 select-none font-serif text-[8rem] italic leading-none text-lima/40">✿</span>
        <p className="text-[11px] uppercase tracking-[0.3em] text-gris">comunidad entrehilos</p>
        <h1 className="mt-2 font-serif text-4xl font-bold italic lowercase md:text-5xl">nuestras clientas</h1>
        <p className="mt-2 font-hand text-xl text-lavanda">fotos reales de quienes llevan entrehilos</p>
        {reviews.length > 0 && <div className="mt-6"><RatingSummary avg={avg} count={reviews.length} /></div>}
        {photos.length > 0 && reviews.length > 0 && (
          <nav className="mt-6 flex justify-center gap-2 text-sm" aria-label="Secciones">
            <a href="#fotos" className="rounded-full border border-tinta/20 bg-white px-5 py-2 transition hover:border-fucsia hover:text-fucsia">Fotos · {photos.length}</a>
            <a href="#reviews" className="rounded-full border border-tinta/20 bg-white px-5 py-2 transition hover:border-fucsia hover:text-fucsia">Reseñas · {reviews.length}</a>
          </nav>
        )}
      </header>

      <SpottedCarousel
        instagram={INSTAGRAM}
        items={[...ugc.embeds.map((e) => ({ id: e.id, src: "", alt: `${e.customer_name ?? "Clienta"} con su pieza entrehilos en Instagram`, handle: e.instagram ? `@${e.instagram}` : e.customer_name ?? "", href: instagramEmbed(e.url)!.url, external: true, embed: instagramEmbed(e.url)!.embed })), ...photos.slice(0, 16).map((p) => ({ id: p.id, src: p.image_url, alt: photoAlt(p), handle: p.instagram ? `@${p.instagram}` : p.customer_name ?? "", href: p.product_href ?? "/?ver=coleccion" }))]}
      />

      {photos.length === 0 && reviews.length === 0 && ugc.embeds.length === 0 && (
        <section className="mx-auto max-w-md px-4 py-20 text-center">
          <p className="font-serif text-2xl italic">Muy pronto ✿</p>
          <p className="mt-2 text-sm text-gris">Estamos reuniendo las fotos y reseñas de nuestras clientas.</p>
        </section>
      )}

      {photos.length > 0 && (
        <section id="fotos" className="mx-auto max-w-6xl scroll-mt-20 px-4 pt-10">
          <h2 className="sr-only">Fotos de clientas</h2>
          <UgcGallery photos={photos} />
        </section>
      )}

      {reviews.length > 0 && (
        <section id="reviews" className="scroll-mt-20 pt-16">
          <div className="mx-auto max-w-6xl px-4">
            <div className="mb-8 text-center">
              <h2 className="font-serif text-3xl font-bold italic lowercase md:text-4xl">lo que dicen ellas</h2>
              <p className="font-hand text-lg text-lavanda">cada mensaje nos llena el corazón</p>
            </div>
            <ReviewsWall reviews={reviews} />
          </div>
        </section>
      )}

      <section className="mx-auto mt-16 max-w-6xl px-4">
        <div className="grid items-center gap-6 bg-lima-50 p-8 md:grid-cols-[3fr_2fr]">
          <div>
            <h2 className="font-serif text-3xl font-bold italic lowercase">¿tienes tu entrehilos?</h2>
            <p className="mt-1 font-hand text-lg text-lavanda">mándanos tu foto y sal en esta página</p>
            <p className="mt-3 text-sm text-gris">Etiquétanos en Instagram @{INSTAGRAM} o escríbenos. Solo publicamos fotos con tu permiso.</p>
          </div>
          <div className="space-y-3">
            <a href={sendHref} target="_blank" rel="noreferrer" className="shop-btn">Enviar mi foto</a>
            <Link href="/?ver=coleccion" className="shop-btn-outline">Ver la colección</Link>
          </div>
        </div>
      </section>
    </main>
  );
}
