/**
 * Páginas de la tienda con URL propia y texto pensado para Google.
 * Antes eran /?tipo=tshirt, /?ver=custom…: ahora cada una vive en una URL con las palabras que la gente busca
 * (/t-shirts-bordados, /carteras-de-mostacilla, /regalos-hechos-a-mano…). Los links viejos con ?tipo= / ?ver= redirigen aquí.
 * Este archivo no importa nada de React: lo usa también el proxy.
 */

export type Landing = {
  /** URL pública, sin "/" inicial. */
  slug: string;
  /** Lo que la página de la tienda recibe por debajo (searchParams). */
  query: { tipo?: string; ver?: string };
  /** <title> (sin el " | entrehilos"). */
  title: string;
  /** Meta description (~155 caracteres). */
  description: string;
  /** Título visible (en minúscula, como el resto de la tienda). */
  h1: string;
  /** Frase bajo el título. */
  intro: string;
  /** Párrafo al final del listado: explica qué es, con las palabras que la gente busca. */
  more: string;
};

export const LANDINGS: Landing[] = [
  {
    slug: "t-shirts-bordados",
    query: { tipo: "tshirt" },
    title: "T-shirts y camisas bordadas a mano con mostacillas en Panamá",
    description: "T-shirts, camisas y camisetas bordadas a mano en Panamá con mostacillas, perlas e hilo. Diseños únicos de una marca panameña. Compra en línea con delivery.",
    h1: "t-shirts bordados a mano",
    intro: "llenas de color y esos pequeños detalles que hacen toda la diferencia.",
    more: "Cada t-shirt de entrehilos se borda a mano, mostacilla por mostacilla, en Ciudad de Panamá. No es bordado a máquina ni estampado: usamos mostacillas (beads), chaquiras, perlas e hilo sobre camisetas de algodón regular y oversize, con diseños inspirados en Panamá, la playa y las fiestas. Por ser hechas a mano, ninguna sale igual a otra: son ideales para regalar o para tener una camisa que nadie más tiene.",
  },
  {
    slug: "tank-tops-bordados",
    query: { tipo: "tank" },
    title: "Tank tops bordados a mano en Panamá",
    description: "Tank tops de mujer bordados a mano en Panamá con mostacillas y perlas. Frescos, únicos y perfectos para la playa. Compra en línea con retiro o delivery.",
    h1: "tank tops bordados a mano",
    intro: "fresquitos, versátiles y con ese pop of color que hace que tus básicos no sean tan básicos.",
    more: "Nuestros tank tops se bordan a mano en Panamá con mostacillas, perlas e hilo. Son frescos, ligeros y cada uno tiene pequeñas variaciones que lo hacen único. Perfectos para la playa, un plan de día o para regalar.",
  },
  {
    slug: "carteras-de-mostacilla",
    query: { tipo: "cartera" },
    title: "Carteras de mostacilla (bead bags) hechas a mano en Panamá",
    description: "Carteras y bolsos de mostacilla hechos a mano en Panamá, bead por bead. Colores únicos de una marca panameña, para ti o para regalar. Compra en línea.",
    h1: "carteras de mostacilla",
    intro: "carteras llenas de color, textura y personalidad. el statement piece perfecto para elevar hasta el outfit más básico.",
    more: "Las bead bags de entrehilos se hacen a mano en Panamá con miles de mostacillas, una por una. Cada cartera toma horas de trabajo y viene en colores y diseños que no se repiten. Son un regalo especial para cumpleaños, Navidad o el Día de la Madre.",
  },
  {
    slug: "accesorios-bordados",
    query: { tipo: "accesorio" },
    title: "Accesorios bordados y de mostacilla hechos en Panamá",
    description: "Accesorios hechos a mano en Panamá con mostacillas, perlas e hilo. Detalles únicos para ti o para regalar. Compra en línea en entrehilos.",
    h1: "accesorios hechos a mano",
    intro: "esos pequeños detalles que hacen toda la diferencia. accesorios llenos de color, textura y personalidad, diseñados para darle un pop of color a tus everyday outfits.\nhandmade with love in panamá.",
    more: "Accesorios de entrehilos hechos a mano en Panamá: pequeños, únicos y pensados para regalar o para completar tu look.",
  },
  {
    slug: "camisas-bordadas",
    query: { tipo: "camisa" },
    title: "Camisas bordadas a mano en Panamá",
    description: "Camisas bordadas a mano en Panamá con mostacillas, perlas e hilo. Diseños únicos de una marca panameña. Compra en línea con retiro o delivery.",
    h1: "camisas bordadas a mano",
    intro: "Camisas bordadas a mano en Panamá, con mostacillas, perlas e hilo.",
    more: "Camisas bordadas a mano en Ciudad de Panamá por entrehilos. Cada bordado se hace a mano, por eso cada pieza es única.",
  },
  {
    slug: "tote-bags-bordadas",
    query: { tipo: "tote" },
    title: "Tote bags bordadas a mano en Panamá",
    description: "Tote bags de denim y canvas bordadas a mano en Panamá. Únicas, resistentes y perfectas para regalar. Compra en línea en entrehilos.",
    h1: "tote bags bordadas a mano",
    intro: "Totes de denim y canvas bordadas a mano en Panamá.",
    more: "Tote bags bordadas a mano en Panamá por entrehilos, en denim y canvas. Útiles para todos los días y un regalo que se nota hecho con cariño.",
  },
  {
    slug: "bordado-personalizado",
    query: { ver: "custom" },
    title: "Bordado personalizado a mano en Panamá",
    description: "Bordado personalizado a mano en Panamá: nombres, fechas, frases o tu idea en t-shirts, tank tops y más, con mostacillas o hilo. Regalos únicos. Cuéntanos tu idea.",
    h1: "bordado personalizado",
    intro: "Tu idea bordada a mano en Panamá.",
    more: "",
  },
  {
    slug: "coleccion",
    query: { ver: "coleccion" },
    title: "Colección: ropa bordada a mano en Panamá",
    description: "T-shirts, tank tops y carteras de mostacilla bordados a mano en Panamá, listos para llevar. Pocas piezas de cada diseño. Compra en línea con tarjeta.",
    h1: "colección entrehilos",
    intro: "todas nuestras t-shirts y tank tops bordados a mano, diseñados para darle un pop of color a tus everyday basics. para las que no nacieron para vestirse básicas.\nhandmade with love in panamá.",
    more: "",
  },
  {
    slug: "regalos-hechos-a-mano",
    query: { ver: "regalos" },
    title: "Regalos hechos a mano en Panamá para ella",
    description: "Regalos originales hechos a mano en Panamá: t-shirts bordados con mostacillas, carteras de mostacilla o un bordado personalizado. Delivery en Ciudad de Panamá.",
    h1: "regalos hechos a mano",
    intro: "Un regalo bordado a mano en Panamá: único, hecho pieza por pieza y con mucho cariño.",
    more: "¿Buscas un regalo original en Panamá para tu novia, tu mamá o una amiga? En entrehilos todo se hace a mano: t-shirts y camisas bordadas con mostacillas y perlas, tank tops, carteras de mostacilla y totes. Si quieres algo aún más personal, bordamos nombres, fechas o frases a pedido. Ideal para cumpleaños, Navidad, el Día de la Madre (8 de diciembre), aniversarios o un detalle porque sí. Retira gratis o pide delivery en Ciudad de Panamá.",
  },
  {
    slug: "productos",
    query: { ver: "todo" },
    title: "Toda la tienda: ropa y accesorios hechos a mano en Panamá",
    description: "Todo lo de entrehilos: t-shirts, tank tops, carteras de mostacilla y accesorios bordados a mano en Panamá. Compra en línea con retiro o delivery.",
    h1: "toda la tienda",
    intro: "Todo lo que bordamos a mano en Panamá, en un solo lugar.",
    more: "",
  },
];

export const LANDING_BY_SLUG = new Map(LANDINGS.map((l) => [l.slug, l]));

/** Página que corresponde a ?tipo= / ?ver= (o undefined si no hay una). */
export function landingFor(q: { tipo?: unknown; ver?: unknown }) {
  if (typeof q.tipo === "string") return LANDINGS.find((l) => l.query.tipo === q.tipo);
  if (typeof q.ver === "string") return LANDINGS.find((l) => l.query.ver === q.ver);
  return undefined;
}

/** URL de la sección de un tipo de pieza: /t-shirts-bordados; si no tiene una propia, /?tipo=<tipo>. */
export function kindPath(kind: string) {
  const l = landingFor({ tipo: kind });
  return l ? `/${l.slug}` : `/?tipo=${encodeURIComponent(kind)}`;
}

/** URL de una vista de la tienda (custom, coleccion, todo, regalos). */
export function viewPath(ver: string) {
  const l = landingFor({ ver });
  return l ? `/${l.slug}` : `/?ver=${encodeURIComponent(ver)}`;
}
