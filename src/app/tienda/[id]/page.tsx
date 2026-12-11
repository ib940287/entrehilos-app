import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { money } from "@/lib/format";
import { deliveryFee } from "@/lib/shop";
import { AddToCart, type SizeStock } from "../AddToCart";
import { CustomizeForm } from "../CustomizeForm";
import { EMBROIDERY_SIZES } from "@/lib/constants";
import { ProductTabs } from "../ProductTabs";
import { ProductRow } from "../ProductCard";
import { KIND_PLURAL, publicProducts } from "../shop-data";
import { ShopImage } from "../ShopImage";
import { JsonLd, SITE_NAME, SITE_URL, absUrl, productAlt, productDescription, productPath, slugify } from "@/lib/seo";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** La URL es /tienda/<nombre-de-la-pieza>; los links viejos con el id redirigen a esa. */
async function resolveId(param: string) {
  const products = await publicProducts();
  if (UUID.test(param)) return { id: param, redirectTo: products.find((x) => x.id === param) };
  const slug = decodeURIComponent(param).toLowerCase();
  return { id: products.find((x) => slugify(x.name) === slug)?.id ?? null, redirectTo: undefined };
}

async function load(id: string | null) {
  if (!id) return null;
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
  const { id } = await resolveId((await params).id);
  const p = await load(id);
  if (!p) return { title: "Pieza no encontrada · EntreHilos", robots: { index: false } };
  const title = `${p.name} bordado a mano en Panamá | ${SITE_NAME}`;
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
        image: p.image_url ? [absUrl(p.image_url)] : [`${SITE_URL}/icon-512.png`],
        url,
        sku: p.id,
        brand: { "@type": "Brand", name: SITE_NAME },
        category: KIND_PLURAL[p.kind] ?? "Ropa",
        material: "Bordado a mano",
        countryOfOrigin: { "@type": "Country", name: "Panamá" },
        offers: coleccion
          ? {
              "@type": "Offer", url, priceCurrency: "USD", price: Number(p.price).toFixed(2),
              availability: totalStock > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
              itemCondition: "https://schema.org/NewCondition",
              seller: { "@id": `${SITE_URL}/#tienda` },
            }
          : {
              "@type": "AggregateOffer", url, priceCurrency: "USD",
              lowPrice: EMBROIDERY_SIZES[0].price.toFixed(2), highPrice: EMBROIDERY_SIZES[EMBROIDERY_SIZES.length - 1].price.toFixed(2),
              offerCount: EMBROIDERY_SIZES.length,
              availability: "https://schema.org/MadeToOrder",
              itemCondition: "https://schema.org/NewCondition",
              seller: { "@id": `${SITE_URL}/#tienda` },
            },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Tienda", item: `${SITE_URL}/` },
          coleccion
            ? { "@type": "ListItem", position: 2, name: KIND_PLURAL[p.kind] ?? "Colección", item: `${SITE_URL}/?tipo=${p.kind}` }
            : { "@type": "ListItem", position: 2, name: "Custom a pedido", item: `${SITE_URL}/?ver=custom` },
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
          {p.image_url
            ? <ShopImage src={p.image_url} alt={productAlt(p)} sizes="(min-width: 768px) 50vw, 100vw" priority />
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

          <ProductTabs description={p.description || productDescription(p)} fee={deliveryFee()} />
        </div>
      </div>

      {related.length > 0 && (
        <div className="mt-14 bg-crema">
          <ProductRow title="También te puede gustar" href="/?ver=todo" products={related} />
        </div>
      )}
    </main>
  );
}
