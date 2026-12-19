import type { Metadata } from "next";
import { KIND_PLURAL, piecesOfKind, publicProducts, shopKinds, type ShopRow } from "./shop-data";
import { COLLECTIONS } from "@/lib/constants";
import Link from "next/link";
import { ProductCard } from "./ProductCard";
import { AtelierSection, CustomPick, PanamaBanner, XmasSection, reelSlides } from "./BrandSections";
import { OG_IMAGE } from "./brand-photos";
import { ReelHero } from "./ReelHero";
import { LineTabs, type Line } from "./LineTabs";
import { JoinSection } from "./JoinSection";
import { SpottedCarousel, type SpottedItem } from "./ugc/SpottedCarousel";
import { SEEN_ON_U } from "./seen-on-u";
import { CUSTOM_DESIGNS } from "./custom-designs";
import { CustomRequestForm } from "./CustomRequestForm";
import { photoAlt } from "./ugc/alt";
import { averageRating, galleryPhotos, publicUgc, reviewViews } from "@/lib/ugc";
import { TestimonialCarousel } from "./ugc/TestimonialCarousel";
import { JsonLd, SITE_DESCRIPTION, SITE_NAME, SITE_TITLE, SITE_URL, absUrl, productPath, storeJsonLd } from "@/lib/seo";
import { kindPath, landingFor, viewPath } from "@/lib/landings";
import { FAQ, FaqSection, faqJsonLd } from "./Faq";

const LIST_SEO: Record<string, { title: string; description: string }> = {
  coleccion: { title: "Colección entrehilos: ropa bordada a mano en Panamá", description: "T-shirts, tank tops y carteras bordadas a mano en Panamá, listas para llevar. Pocas piezas de cada diseño. Compra en línea con tarjeta." },
  custom: { title: "Bordado custom a pedido en Panamá", description: "Diseña tu prenda bordada a mano: nombres, fechas, logos o tu idea. Mira los customs que hemos hecho y mándanos tu idea con fotos de referencia. Hecho en Panamá." },
  todo: { title: "Toda la tienda", description: SITE_DESCRIPTION },
};
const KIND_SEO: Record<string, string> = {
  tshirt: "T-shirts bordados a mano en Panamá",
  tank: "Tank tops bordados a mano en Panamá",
  camisa: "Camisas bordadas a mano en Panamá",
  tote: "Tote bags bordadas a mano en Panamá",
  cartera: "Carteras bordadas a mano en Panamá",
  accesorio: "Accesorios bordados a mano en Panamá",
};

export async function generateMetadata({ searchParams }: PageProps<"/tienda">): Promise<Metadata> {
  const { tipo, ver, col } = await searchParams;
  const all = await publicProducts();
  const first = all.find((p) => p.image_url);
  const listImage = first?.image_url ? { url: absUrl(first.image_url), alt: "Ropa bordada a mano por entrehilos" } : { url: `${SITE_URL}/icon-512.png` };
  // Portada: foto de la marca; listados: la primera pieza con foto.
  const colLabel = typeof col === "string" ? COLLECTIONS.find((c) => c.key === col)?.label : undefined;
  const images = typeof tipo === "string" || typeof ver === "string" || colLabel ? [listImage] : [{ url: absUrl(OG_IMAGE.src), alt: OG_IMAGE.alt }];
  let title = SITE_TITLE;
  let description = SITE_DESCRIPTION;
  let canonical = "/";
  const landing = landingFor({ tipo, ver });
  if (landing) {
    title = `${landing.title} | ${SITE_NAME}`;
    description = landing.description;
    canonical = `/${landing.slug}`;
  } else if (typeof tipo === "string") {
    title = `${KIND_SEO[tipo] ?? KIND_PLURAL[tipo] ?? "Tienda"} | ${SITE_NAME}`;
    description = `${KIND_SEO[tipo] ?? KIND_PLURAL[tipo] ?? "Piezas"} por entrehilos. Diseños únicos y cantidades limitadas. Compra en línea con retiro o delivery en Ciudad de Panamá.`;
    canonical = `/?tipo=${encodeURIComponent(tipo)}`;
  } else if (colLabel) {
    title = `${colLabel}: ropa bordada a mano en Panamá | ${SITE_NAME}`;
    description = `La ${colLabel} de entrehilos: piezas bordadas a mano en Panamá, listas para llevar. Pocas de cada diseño. Compra en línea con tarjeta.`;
    canonical = `/?col=${col}`;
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

/** Agrupa la Colección por colección, en el orden de COLLECTIONS. Lo que no tiene colección no sale aquí, solo en su página de tipo de prenda. */
function collectionGroups(items: ShopRow[]) {
  const groups = COLLECTIONS.map((c) => ({ key: c.key as string, label: c.label as string, intro: c.intro as string, products: items.filter((p) => p.collection === c.key) }));
  return groups.filter((g) => g.products.length > 0);
}

const WA = process.env.NEXT_PUBLIC_WHATSAPP;
const IG = process.env.NEXT_PUBLIC_INSTAGRAM ?? "entrehilos.pa";

export default async function Tienda({ searchParams }: PageProps<"/tienda">) {
  const { tipo, ver, col } = await searchParams;
  const all = await publicProducts();
  const coleccion = all.filter((p) => p.line === "coleccion");
  const custom = all.filter((p) => p.line !== "coleccion");
  // Carteras son carteras: su sección junta las de colección y las custom/a pedido.
  const ofKind = (k: string) => piecesOfKind(all, k);
  const wa = (text: string) => (WA ? `https://wa.me/${WA}?text=${encodeURIComponent(text)}` : `https://instagram.com/${IG}`);

  // ---------- Custom: carrusel de customs que hemos hecho + formulario (sin precios) ----------
  if (ver === "custom" && typeof tipo !== "string") {
    const designs: SpottedItem[] = CUSTOM_DESIGNS.map((m) => ({ id: m.src, src: m.src, alt: m.alt, handle: m.handle ?? "", href: `${viewPath("custom")}#solicitud`, video: m.video, poster: m.poster }));
    return (
      <main className="pb-12">
        <section className="mx-auto max-w-3xl px-4 pt-10 text-center md:pt-14">
          <p className="text-[11px] uppercase tracking-[0.3em] text-lavanda">custom a pedido</p>
          <h1 className="mt-3 font-serif text-[2.8rem] font-bold italic lowercase leading-[0.95] md:text-6xl">tu idea, <span className="text-fucsia">bordada</span> a mano</h1>
          <p className="mx-auto mt-4 max-w-md text-sm leading-relaxed text-gris md:text-base">Bordado personalizado a mano en Panamá: nombres, fechas, frases, logos o lo que imagines, con beads, mostacillas o hilo, en la prenda que quieras. Un regalo único. Cuéntanos tu idea y te contactamos para saber más.</p>
          <a href="#solicitud" className="mt-6 inline-block rounded-full bg-tinta px-7 py-3 text-sm font-medium text-white transition hover:bg-black">Pedir mi custom</a>
        </section>

        <SpottedCarousel id="customs-titulo" items={designs} instagram={IG} title={<>customs que <span className="text-fucsia">hicimos</span></>} />

        <section id="solicitud" className="mx-auto max-w-3xl scroll-mt-24 px-4">
          <h2 className="text-center font-serif text-[2.2rem] font-bold italic lowercase leading-none md:text-5xl">cuéntanos tu <span className="text-fucsia">idea</span></h2>
          <p className="mx-auto mb-6 mt-3 max-w-md text-center text-sm text-gris">Describe lo que quieres y sube fotos de referencia. Te escribimos para afinar el diseño y darte el precio.</p>
          <CustomRequestForm whatsapp={WA ?? null} instagram={IG} />
        </section>
      </main>
    );
  }

  // ---------- Colección: una sección por colección (vida, panamá, xmas) y al final las piezas sin colección ----------
  const groups = collectionGroups(coleccion.filter((p) => p.kind !== "cartera" && p.kind !== "accesorio"));
  const oneCol = typeof col === "string" ? groups.find((g) => g.key === col) : undefined;
  if (typeof tipo !== "string" && (ver === "coleccion" || oneCol)) {
    const shown = oneCol ? [oneCol] : groups;
    const chip = "shrink-0 rounded-full px-4 py-2 text-sm ring-1 transition";
    return (
      <main className="mx-auto max-w-6xl px-4 pb-8 pt-8">
        <JsonLd data={listJsonLd(oneCol?.label ?? "Colección entrehilos", shown.flatMap((g) => g.products))} />
        <h1 className="text-center font-serif text-3xl font-bold lowercase">{oneCol?.label ?? "colección entrehilos"}</h1>
        {oneCol && <p className="mx-auto mt-3 max-w-2xl text-center text-sm leading-relaxed text-tinta/75">{oneCol.intro}</p>}
        <p className="mx-auto mt-2 max-w-md text-center text-sm text-gris">Piezas bordadas a mano en Panamá, listas para llevar. Hay pocas de cada una.</p>
        {groups.length > 1 && (
          <nav aria-label="Colecciones" className="no-scrollbar mt-6 flex justify-start gap-2 overflow-x-auto md:justify-center">
            <Link href={viewPath("coleccion")} className={`${chip} ${!oneCol ? "bg-tinta text-white ring-tinta" : "bg-white ring-black/10 hover:ring-tinta"}`}>todas</Link>
            {groups.map((g) => (
              <Link key={g.key} href={`/?col=${g.key}`} className={`${chip} lowercase ${oneCol?.key === g.key ? "bg-tinta text-white ring-tinta" : "bg-white ring-black/10 hover:ring-tinta"}`}>{g.label}</Link>
            ))}
          </nav>
        )}
        {shown.length === 0 ? (
          <p className="py-20 text-center text-gris">Pronto nuevas piezas ✿</p>
        ) : (
          shown.map((g) => (
            <section key={g.key} id={g.key} className="mt-10 scroll-mt-24" aria-labelledby={`col-${g.key}`}>
              {!oneCol && <h2 id={`col-${g.key}`} className="font-serif text-2xl italic lowercase md:text-3xl">{g.label}</h2>}
              {!oneCol && <p className="mb-5 mt-2 max-w-2xl text-sm leading-relaxed text-tinta/75">{g.intro}</p>}
              <div className="grid grid-cols-2 gap-x-3 gap-y-8 md:grid-cols-4">
                {g.products.map((p) => <ProductCard key={p.id} p={p} />)}
              </div>
            </section>
          ))
        )}
      </main>
    );
  }

  // ---------- Listado (una categoría o todo) ----------
  if (typeof tipo === "string" || typeof ver === "string") {
    const list = typeof tipo === "string" ? ofKind(tipo) : ver === "custom" ? custom : ver === "todo" ? all : coleccion;
    const landing = landingFor({ tipo, ver });
    const title = landing?.h1 ?? (typeof tipo === "string" ? KIND_PLURAL[tipo] ?? tipo : "Colección entrehilos");
    const intro = landing?.intro ?? "Piezas bordadas a mano en Panamá, listas para llevar. Hay pocas de cada una.";
    const regalos = ver === "regalos" && typeof tipo !== "string";
    return (
      <main className="mx-auto max-w-6xl px-4 pb-8 pt-8">
        <JsonLd data={listJsonLd(title, list)} />
        <h1 className="text-center font-serif text-3xl font-bold lowercase">{title}</h1>
        <p className="mx-auto mt-2 max-w-md text-center text-sm text-gris">{intro}</p>
        {regalos && (
          <p className="mt-4 text-center text-sm">
            <Link href={`${viewPath("custom")}#solicitud`} className="border-b border-tinta pb-0.5 font-semibold">¿Algo con nombre o fecha? Pide un bordado personalizado →</Link>
          </p>
        )}
        {list.length === 0 ? (
          <p className="py-20 text-center text-gris">Pronto nuevas piezas ✿</p>
        ) : (
          <div className="mt-8 grid grid-cols-2 gap-x-3 gap-y-8 md:grid-cols-4">
            {list.map((p) => <ProductCard key={p.id} p={p} />)}
          </div>
        )}
        {landing?.more && <p className="mx-auto mt-14 max-w-2xl text-center text-sm leading-relaxed text-gris">{landing.more}</p>}
      </main>
    );
  }

  // ---------- Inicio (estructura tipo reel: portada, líneas, taller, destacado, custom, spotted, únete) ----------
  const kinds = shopKinds(all);
  const lines: Line[] = [
    ...(kinds.length > 1 ? [{ key: "todo", label: "Lo nuevo", href: viewPath("coleccion"), products: coleccion }] : []),
    ...kinds.map((k) => ({ key: k, label: KIND_PLURAL[k] ?? k, href: kindPath(k), products: ofKind(k) })),
    { key: "custom", label: "Custom", href: viewPath("custom"), products: custom },
  ];

  const ugc = await publicUgc();
  const photos = galleryPhotos(ugc.photos);
  const reviews = reviewViews(ugc.reviews);
  // Las reseñas sin foto propia se acompañan con fotos de clientas (sin repetir la misma seguida).
  const spare = photos.filter((ph) => !reviews.some((r) => r.photo_url === ph.image_url));
  const testimonials = reviews.slice(0, 8).map((r, i) => ({ ...r, photo_url: r.photo_url ?? spare[i % Math.max(1, spare.length)]?.image_url ?? null }));

  // "seen on u": solo fotos de clientas reales (nunca fotos de la marca ni de inventario). Sin fotos, la sección no sale.
  const spotted: SpottedItem[] = [...photos.slice(0, 16).map((p) => ({ id: p.id, src: p.image_url, alt: photoAlt(p), handle: p.instagram ? `@${p.instagram}` : p.customer_name ?? "", href: p.product_href ?? "/clientas" })), ...SEEN_ON_U.map((m) => ({ id: m.src, src: m.src, alt: m.alt, handle: m.handle ?? "", href: "/clientas", video: m.video, poster: m.poster }))];

  // Portada: el reel pasa solo fotos de clientas (las mismas de "seen on u", sin videos); sin fotos, fotos de la marca.
  // Las de seen-on-u.ts van primero (ahí se ordena cuál abre el reel) y después las subidas desde el admin.
  const clientPhotos = [...SEEN_ON_U.filter((m) => !m.video && m.reel !== false), ...photos.slice(0, 16).map((p) => ({ src: p.image_url, alt: photoAlt(p) }))].map((m) => ({ src: m.src, alt: m.alt }));
  const reel = clientPhotos.length ? clientPhotos : reelSlides().map((p) => ({ src: p.src, alt: p.alt }));

  return (
    <main>
      <JsonLd data={storeJsonLd()} />
      <JsonLd data={listJsonLd("Colección entrehilos", all)} />
      <JsonLd data={faqJsonLd(FAQ)} />
      <ReelHero items={reel} instagram={IG} eyebrow="seen on u" music="/musica/reel.mp3" />

      <LineTabs lines={lines} />

      <AtelierSection />

      <XmasSection />

      <CustomPick whatsappHref={wa("Hola! Quiero saber más sobre un diseño custom")} />

      <SpottedCarousel items={spotted} instagram={IG} />

      <TestimonialCarousel reviews={testimonials} avg={averageRating(reviews)} count={reviews.length} />

      <JoinSection />

      <PanamaBanner>
        <h2 className="font-serif text-2xl font-bold">Ropa bordada a mano en Panamá</h2>
        <p className="mt-3 text-sm leading-relaxed text-gris">
          En entrehilos bordamos a mano, una por una, <Link href={kindPath("tshirt")} className="underline">t-shirts y camisetas</Link>, <Link href={kindPath("tank")} className="underline">tank tops</Link>, <Link href={kindPath("cartera")} className="underline">carteras de beads</Link> y tote bags con diseños inspirados en Panamá.
          Usamos beads, mostacillas, perlas e hilo, y cada pieza tiene pequeñas variaciones que la hacen única, por eso hacemos pocas de cada diseño.
          También bordamos tus ideas: nombres, fechas, logos o <Link href={viewPath("regalos")} className="underline">regalos hechos a mano</Link> con un <Link href={viewPath("custom")} className="underline">bordado personalizado</Link>.
          Todo hecho en Panamá. Compra en línea con tarjeta y retira gratis en El Cangrejo o Tumba Muerto, o pide delivery en Ciudad de Panamá.
        </p>
      </PanamaBanner>

      <FaqSection items={FAQ} />
    </main>
  );
}
