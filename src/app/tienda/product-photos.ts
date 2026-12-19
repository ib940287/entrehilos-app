/**
 * Texto alternativo de fotos de producto que viven en /public/productos. Las fotos en sí se manejan en
 * el admin (image_url + gallery); para agregar fotos nuevas, súbelas en admin Productos → Fotos.
 */
export type ProductPhoto = { src: string; alt: string };

export const PRODUCT_PHOTOS: Record<string, ProductPhoto[]> = {
  // Floral fantasy (cartera floral verde y amarillo)
  "de250f2f-6134-4fc3-9800-5a17378fd780": [
    { src: "/productos/cartera-floral-1.jpg", alt: "Cartera bordada a mano con flores de lentejuelas verdes y doradas, mostacillas y flecos amarillos" },
    { src: "/productos/cartera-floral-2.jpg", alt: "Cartera Floral fantasy con flecos de mostacillas amarillas, llevada al hombro" },
    { src: "/productos/cartera-floral-3.jpg", alt: "Clienta con la cartera Floral fantasy al hombro, t-shirt blanco y falda de denim" },
  ],
  // Canvas tote (custom): la principal (image_url) es canvas-tote-1.jpg
  "da15282e-efbd-4f7b-a45d-60a662cc6663": [
    { src: "/productos/canvas-tote-1.jpg", alt: "Canvas tote color crema con el nombre Yasira bordado a mano en mostacillas de colores" },
    { src: "/productos/canvas-tote-2.jpg", alt: "Canvas tote color crema lisa, la base para tu bordado personalizado" },
  ],
  // Denim tote (custom): la principal (image_url) es denim-tote-1.jpg
  "8153c9af-a07a-4263-82ef-71d14d679f86": [
    { src: "/productos/denim-tote-1.jpg", alt: "Denim tote con la frase la ocasión especial es estar viva bordada a mano en mostacillas de colores" },
    { src: "/productos/denim-tote-2.jpg", alt: "Denim tote azul lisa, la base para tu bordado personalizado" },
  ],
  // Bordado personalizado (antes "bordado en prenda propia")
  "4053e877-0eab-4235-bf19-dc30d7a9aabb": [
    { src: "/productos/bordado-personalizado-1.jpg", alt: "T-shirt blanco bordado a mano en mostacillas rojas con la frase wife of the party y una copa" },
    { src: "/productos/bordado-personalizado-2.jpg", alt: "T-shirt bordado a mano con una isla, palmera, sol y el número 21 en mostacillas de colores" },
    { src: "/productos/bordado-personalizado-3.jpg", alt: "Tank tops con círculos bordados a mano en mostacillas blancas y azules" },
    { src: "/productos/bordado-personalizado-4.jpg", alt: "T-shirts con frase bordada a mano en letras de mostacillas de colores" },
    { src: "/productos/bordado-personalizado-5.jpg", alt: "T-shirt bordado a mano con la palabra legal en cursiva de mostacillas rojas" },
    { src: "/productos/bordado-personalizado-6.jpg", alt: "T-shirt bordado a mano con la frase and our kinder era has come to an end en mostacillas rojas" },
    { src: "/productos/bordado-personalizado-7.jpg", alt: "T-shirt bordado a mano con nombre de doctora y un estetoscopio en mostacillas de colores" },
    { src: "/productos/bordado-personalizado-8.jpg", alt: "T-shirt bordado a mano con una figura de mujer con vestido verde en mostacillas" },
  ],
};

/**
 * Todas las fotos del producto para la galería: la principal (image_url) y luego las de la columna
 * gallery, en el orden del admin. Las fotos de este archivo ya están cargadas en gallery (19 dic), así
 * que aquí solo aportan su texto alternativo: si en el admin se quita o reordena una, la tienda obedece.
 */
export function productGallery(id: string, imageUrl: string | null, alt: string, uploaded: string[] | null = []): ProductPhoto[] {
  const alts = new Map((PRODUCT_PHOTOS[id] ?? []).map((ph) => [ph.src, ph.alt]));
  const all = [
    ...(imageUrl ? [{ src: imageUrl, alt: alts.get(imageUrl) ?? alt }] : []),
    ...(uploaded ?? []).map((src, n) => ({ src, alt: alts.get(src) ?? `${alt} · foto ${n + 2}` })),
  ];
  const seen = new Set<string>();
  return all.filter((ph) => !seen.has(ph.src) && seen.add(ph.src));
}
