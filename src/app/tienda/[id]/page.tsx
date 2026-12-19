import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { SalePrice } from "../SalePrice";
import { salePrice } from "@/lib/sale";
import { deliveryFees } from "@/lib/shop";
import { PREORDER_MAX, preorderLabel } from "@/lib/preorder";
import { AddToCart, type SizeStock } from "../AddToCart";
import { CustomRequestForm } from "../CustomRequestForm";

const KIND_LABEL_ES: Record<string, string> = { tshirt: "T-shirt", tank: "Tank top", tote: "Tote bag", camisa: "Camisa", cartera: "Cartera", accesorio: "Accesorio" };
import { ProductTabs } from "../ProductTabs";
import { ProductRow } from "../ProductCard";
import { KIND_PLURAL, publicProducts } from "../shop-data";
import { ProductGallery } from "../ProductGallery";
import { productGallery } from "../product-photos";
import { cleanVariantPhotos } from "../variant-photo";
import { averageRating, galleryPhotos, publicUgc, reviewViews } from "@/lib/ugc";
import { UgcMarquee } from "../ugc/UgcMarquee";
import { ReviewCard } from "../ugc/Reviews";
import { Stars } from "../ugc/Stars";
import { JsonLd, SITE_NAME, SITE_URL, absUrl, productAlt, productDescription, productPath, productTitle, slugify } from "@/lib/seo";
import { kindPath, viewPath } from "@/lib/landings";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Piezas a las que se les cambió el nombre: el link viejo (slug anterior) redirige al nuevo. */
const RENAMED: Record<string, string> = {
  "cartera-floral-verde-y-amarillo": "de250f2f-6134-4fc3-9800-5a17378fd780", // ahora Floral fantasy
  "bordado-en-prenda-propia": "4053e877-0eab-4235-bf19-dc30d7a9aabb", // ahora bordado personalizado
};

/** La URL es /tienda/<nombre-de-la-pieza>; los links viejos con el id o con un nombre anterior redirigen a esa. */
async function resolveId(param: string) {
  const products = await publicProducts();
  if (UUID.test(param)) return { id: param, redirectTo: products.find((x) => x.id === param) };
  const slug = decodeURIComponent(param).toLowerCase();
  const renamed = RENAMED[slug];
  if (renamed && !products.some((x) => slugify(x.name) === slug)) return { id: renamed, redirectTo: products.find((x) => x.id === renamed) };
  return { id: products.find((x) => slugify(x.name) === slug)?.id ?? null, redirectTo: undefined };
}

async function load(id: string | null) {
  if (!id) return null;
  const supabase = await createClient();
  const query = (cols: string) => supabase
    .from("products")
    .select(`id,name,kind,line,price,sizes,image_url,${cols}description,product_stock(size,qty)`)
    .eq("id", id)
    .eq("is_public", true)
    .eq("active", true)
    .maybeSingle<{ id: string; name: string; kind: string; line: string; price: number; sizes: string[] | null; image_url: string | null; gallery?: string[] | null; variant_photos?: Record<string, string> | null; preorder?: boolean; preorder_date?: string | null; description: string | null; product_stock: { size: string; qty: number }[] }>();
  // Si la base todavía no tiene las columnas nuevas (foto por color 0028, pre-order 0027, gallery 0025), la página sigue funcionando sin ellas.
  for (const cols of ["gallery,preorder,preorder_date,variant_photos,", "gallery,preorder,preorder_date,", "gallery,"]) {
    const res = await query(cols);
    if (!res.error) return res.data;
  }
  return (await query("")).data;
}

export async function generateMetadata({ params }: PageProps<"/tienda/[id]">): Promise<Metadata> {
  const { id } = await resolveId((await params).id);
  const p = await load(id);
  if (!p) return { title: "Pieza no encontrada · entrehilos", robots: { index: false } };
  const title = `${productTitle(p)} | ${SITE_NAME}`;
  const description = productDescription(p);
  const url = productPath(p);
  const images = p.image_url ? [{ url: absUrl(p.image_url), alt: productAlt(p) }] : undefined;
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { type: "website", url, title, description, images, siteName: SITE_NAME, locale: "es_PA" },
    twitter: { card: "summary_large_image", title, description, images: images?.map((i) => i.url) },
  };
}

export default async function ProductoPage({ params }: PageProps<"/tienda/[id]">) {
  const { id, redirectTo } = await resolveId((await params).id);
  if (redirectTo) permanentRedirect(productPath(redirectTo));
  const p = await load(id);
  if (!p) notFound();

  const stockRows = (p.product_stock ?? []) as SizeStock[];
  const sizes: SizeStock[] = (p.sizes?.length ? p.sizes : stockRows.map((s) => s.size)).map((size: string) => ({
    size,
    qty: stockRows.find((s) => s.size === size)?.qty ?? 0,
  }));
  const coleccion = p.line === "coleccion";
  // Pre-order: todas las tallas se pueden pedir, sin importar el stock.
  const preorder = coleccion && !!p.preorder;
  if (preorder) sizes.forEach((s) => { s.qty = PREORDER_MAX; });

  const ugc = await publicUgc();
  const photos = galleryPhotos(ugc.photos.filter((x) => x.product_id === p.id));
  const reviews = reviewViews(ugc.reviews.filter((x) => x.product_id === p.id));
  const avg = averageRating(reviews);

  const gallery = productGallery(p.id, p.image_url, productAlt(p), p.gallery);
  const variantPhotos = cleanVariantPhotos(p.variant_photos, sizes.map((s) => s.size), gallery.map((g) => g.src));
  const url = absUrl(productPath(p));
  const totalStock = stockRows.reduce((a, r) => a + (r.qty ?? 0), 0);
  const ld = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Product",
        "@id": `${url}#producto`,
        name: p.name,
        description: productDescription(p),
        image: gallery.length ? gallery.map((g) => absUrl(g.src)) : [`${SITE_URL}/icon-512.png`],
        url,
        sku: p.id,
        brand: { "@type": "Brand", name: SITE_NAME },
        category: KIND_PLURAL[p.kind] ?? "Ropa",
        material: p.kind === "cartera" ? "Mostacillas (beads) tejidas a mano" : ["tshirt", "tank", "camisa"].includes(p.kind) ? "Algodón bordado a mano" : "Bordado a mano",
        countryOfOrigin: { "@type": "Country", name: "Panamá" },
        // Reseñas reales de clientas sobre esta pieza (las publica un socio desde el admin).
        ...(reviews.length > 0 && {
          aggregateRating: { "@type": "AggregateRating", ratingValue: avg.toFixed(1), reviewCount: reviews.length, bestRating: 5, worstRating: 1 },
          review: reviews.slice(0, 10).map((r) => ({
            "@type": "Review",
            reviewRating: { "@type": "Rating", ratingValue: r.rating, bestRating: 5, worstRating: 1 },
            author: { "@type": "Person", name: r.author_name },
            datePublished: r.review_date,
            reviewBody: r.body,
          })),
        }),
        // Custom: sin precio publicado (se cotiza), así que no lleva oferta.
        ...(coleccion && { offers: {
              "@type": "Offer", url, priceCurrency: "USD", price: salePrice(Number(p.price), p.line, p.name).toFixed(2),
              availability: preorder ? "https://schema.org/PreOrder" : totalStock > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
              itemCondition: "https://schema.org/NewCondition",
              seller: { "@id": `${SITE_URL}/#tienda` },
            } }),
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Tienda", item: `${SITE_URL}/` },
          coleccion
            ? { "@type": "ListItem", position: 2, name: KIND_PLURAL[p.kind] ?? "Colección", item: absUrl(kindPath(p.kind)) }
            : { "@type": "ListItem", position: 2, name: "Custom a pedido", item: absUrl(viewPath("custom")) },
          { "@type": "ListItem", position: 3, name: p.name, item: url },
        ],
      },
    ],
  };

  const others = (await publicProducts()).filter((x) => x.id !== p.id);
  const related = [...others.filter((x) => x.kind === p.kind), ...others.filter((x) => x.kind !== p.kind)].slice(0, 10);

  return (
    <main>
      <JsonLd data={ld} />
      <div className="mx-auto grid max-w-6xl md:grid-cols-2 md:gap-10 md:px-4 md:pt-8">
        <div className="relative aspect-[3/4] overflow-hidden bg-fucsia-50 md:sticky md:top-24 md:h-fit">
          {gallery.length
            ? <ProductGallery photos={gallery} />
            : <div className="flex h-full items-center justify-center font-serif text-5xl"><span className="font-bold text-fucsia">entre</span><span className="font-bold italic text-lima">hilos</span></div>}
        </div>

        <div className="space-y-6 px-4 pt-6 md:px-0 md:pt-4">
          <div>
            <div className="text-[11px] tracking-[0.3em] text-gris">entrehilos</div>
            <h1 className="mt-1 font-serif text-3xl font-bold lowercase leading-tight">{p.name}</h1>
            {reviews.length > 0 && (
              <a href="#reviews" className="mt-1 inline-flex items-center gap-2 text-xs text-gris">
                <Stars rating={avg} /> {avg.toFixed(1)} · {reviews.length} {reviews.length === 1 ? "reseña" : "reseñas"}
              </a>
            )}
            {preorder && <span className="mt-2 inline-block rounded-full bg-lavanda px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-white">pre-order</span>}
            <div className="mt-2 text-lg">{coleccion ? <SalePrice price={Number(p.price)} line={p.line} name={p.name} tag /> : "Precio según tu diseño · contáctanos para saber más"}</div>
          </div>

          {coleccion ? (
            <>
              {preorder && (
                <p className="bg-lavanda-50 p-4 text-sm text-tinta">
                  <strong className="font-semibold">Pre-order · {preorderLabel(p.preorder_date)}.</strong> Esta pieza la bordamos para ti después de tu compra. Te avisamos cuando esté lista para retirar o enviar.
                </p>
              )}
              <AddToCart product={{ id: p.id, name: p.name, price: salePrice(Number(p.price), p.line, p.name), image_url: p.image_url }} sizes={sizes} preorder={preorder} variantPhotos={variantPhotos} />
            </>
          ) : (
            <CustomRequestForm whatsapp={process.env.NEXT_PUBLIC_WHATSAPP ?? null} instagram={process.env.NEXT_PUBLIC_INSTAGRAM ?? "entrehilos.pa"} product={p.name} garment={KIND_LABEL_ES[p.kind]} />
          )}

          <ProductTabs description={p.description || productDescription(p)} fees={deliveryFees()} />
        </div>
      </div>

      {photos.length > 0 && <div className="mt-10"><UgcMarquee photos={photos} title="así se ve puesta" subtitle={`clientas con su ${p.name}`} /></div>}

      {reviews.length > 0 && (
        <section id="reviews" className="mx-auto mt-10 max-w-6xl scroll-mt-20 px-4">
          <h2 className="font-serif text-2xl font-bold italic lowercase">lo que dicen de esta pieza</h2>
          <div className="mt-4 grid gap-4 md:grid-cols-3">
            {reviews.slice(0, 6).map((r, i) => <ReviewCard key={r.id} r={{ ...r, product_href: null, product_name: null }} tone={i} compact />)}
          </div>
        </section>
      )}

      {related.length > 0 && (
        <div className="mt-14 bg-crema">
          <ProductRow title="También te puede gustar" href={viewPath("todo")} products={related} />
        </div>
      )}
    </main>
  );
}
