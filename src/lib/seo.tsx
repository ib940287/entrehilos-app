import { EMBROIDERY_SIZES } from "@/lib/constants";

/** Dominio público de la tienda (canonical, sitemap, Open Graph). */
export const SITE_URL = (process.env.APP_URL?.replace(/\/+$/, "") || "https://www.shopentrehilos.com");
export const SITE_NAME = "EntreHilos";
export const INSTAGRAM = process.env.NEXT_PUBLIC_INSTAGRAM ?? "entrehilos.pa";
export const SITE_DESCRIPTION =
  "Ropa y accesorios bordados a mano en Panamá: t-shirts, tank tops, carteras y totes con diseños únicos, más bordados custom a pedido. Compra en línea con tarjeta, retiro o delivery en Ciudad de Panamá.";

/** "Palmerita · T-shirt" → "palmerita-t-shirt" */
export function slugify(s: string) {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "pieza";
}

/** URL amigable de una pieza: /tienda/<nombre>. */
export function productPath(p: { name: string }) {
  return `/tienda/${slugify(p.name)}`;
}

const KIND_NOUN: Record<string, string> = {
  tshirt: "T-shirt", tank: "Tank top", camisa: "Camisa", tote: "Tote bag", cartera: "Cartera", otro: "Pieza",
};

/** Descripción para Google cuando la pieza no tiene una escrita (máx ~160 caracteres). */
export function productDescription(p: { name: string; kind: string; line: string; description?: string | null }) {
  const own = p.description?.trim();
  if (own) return own.length > 158 ? `${own.slice(0, 155).trimEnd()}…` : own;
  const noun = KIND_NOUN[p.kind] ?? "Pieza";
  return p.line === "coleccion"
    ? `${p.name}: ${noun.toLowerCase()} bordada a mano en Panamá por EntreHilos. Pieza única, cantidades limitadas. Compra en línea con retiro o delivery.`
    : `${noun} con bordado custom a mano en Panamá: tú eliges el diseño y nosotras lo bordamos. Desde $${EMBROIDERY_SIZES[0].price}. Pide el tuyo en EntreHilos.`;
}

/** Texto alternativo descriptivo para las fotos de producto. */
export function productAlt(p: { name: string }) {
  return `${p.name}, bordado a mano en Panamá por EntreHilos`;
}

export function absUrl(path: string) {
  return path.startsWith("http") ? path : `${SITE_URL}${path.startsWith("/") ? "" : "/"}${path}`;
}

/** <script type="application/ld+json"> seguro (escapa "<"). */
export function JsonLd({ data }: { data: unknown }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}

export function storeJsonLd() {
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "ClothingStore",
        "@id": `${SITE_URL}/#tienda`,
        name: SITE_NAME,
        url: SITE_URL,
        logo: `${SITE_URL}/icon-512.png`,
        image: `${SITE_URL}/icon-512.png`,
        description: SITE_DESCRIPTION,
        priceRange: "$$",
        currenciesAccepted: "USD",
        paymentAccepted: "Tarjeta de crédito, Yappy, efectivo",
        address: { "@type": "PostalAddress", addressLocality: "Ciudad de Panamá", addressRegion: "Panamá", addressCountry: "PA" },
        areaServed: { "@type": "Country", name: "Panamá" },
        sameAs: [`https://www.instagram.com/${INSTAGRAM}`],
      },
      {
        "@type": "WebSite",
        "@id": `${SITE_URL}/#web`,
        url: SITE_URL,
        name: SITE_NAME,
        inLanguage: "es-PA",
        publisher: { "@id": `${SITE_URL}/#tienda` },
      },
    ],
  };
}
