
/** Dominio público de la tienda (canonical, sitemap, Open Graph). */
export const SITE_URL = (process.env.APP_URL?.replace(/\/+$/, "") || "https://www.shopentrehilos.com");
export const SITE_NAME = "entrehilos";
export const INSTAGRAM = process.env.NEXT_PUBLIC_INSTAGRAM ?? "entrehilos.pa";
/** Título de la portada. Las palabras salen de lo que la gente busca en Google Panamá (bordado a mano, mostacillas, hecho en Panamá). */
export const SITE_TITLE = `${SITE_NAME} | Ropa bordada a mano con mostacillas, hecha en Panamá`;
export const SITE_DESCRIPTION =
  "Marca panameña de ropa bordada a mano: t-shirts, camisas, tank tops y carteras de mostacilla (beads) con diseños únicos. Regalos originales y bordado personalizado. Tienda online con delivery en Panamá.";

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
  tshirt: "T-shirt", tank: "Tank top", camisa: "Camisa", tote: "Tote bag", cartera: "Cartera", accesorio: "Accesorio", otro: "Pieza",
};
const FEMININE = new Set(["camisa", "tote", "cartera", "otro"]);

/** "candy bow" → "candy bow · t-shirt bordado a mano en Panamá" (el tipo de pieza ayuda a salir cuando buscan "t-shirt bordado"). */
export function productTitle(p: { name: string; kind: string }) {
  const noun = (KIND_NOUN[p.kind] ?? "Pieza").toLowerCase();
  const made = p.kind === "cartera" ? "de mostacilla hecha a mano" : FEMININE.has(p.kind) ? "bordada a mano" : "bordado a mano";
  const name = p.name.toLowerCase().includes(noun) ? p.name : `${p.name} · ${noun}`;
  return `${name} ${made} en Panamá`;
}

/** Descripción para Google cuando la pieza no tiene una escrita (máx ~160 caracteres). */
export function productDescription(p: { name: string; kind: string; line: string; description?: string | null }) {
  const own = p.description?.trim();
  if (own) return own.length > 158 ? `${own.slice(0, 155).trimEnd()}…` : own;
  const noun = KIND_NOUN[p.kind] ?? "Pieza";
  return p.line === "coleccion"
    ? `${p.name}: ${noun.toLowerCase()} ${p.kind === "cartera" ? "de mostacilla hecha" : FEMININE.has(p.kind) ? "bordada" : "bordado"} a mano en Panamá por entrehilos. Pieza única, pocas unidades. Compra en línea con retiro o delivery.`
    : `${noun} con bordado custom a mano en Panamá: tú eliges el diseño y nosotras lo bordamos. Cuéntanos tu idea y te contactamos. Pide el tuyo en entrehilos.`;
}

/** Texto alternativo descriptivo para las fotos de producto. */
export function productAlt(p: { name: string; kind?: string }) {
  return p.kind ? `${productTitle({ name: p.name, kind: p.kind })}, entrehilos` : `${p.name}, bordado a mano en Panamá por entrehilos`;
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
        slogan: "Ropa bordada a mano con mostacillas, hecha en Panamá",
        keywords: "bordado a mano, mostacillas, beads, chaquiras, t-shirts bordados, camisas bordadas, tank tops, carteras de mostacilla, bead bags, regalos hechos a mano, bordado personalizado, hecho en Panamá, marca panameña",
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
