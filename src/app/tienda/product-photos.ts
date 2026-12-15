/**
 * Fotos extra de cada producto (viven en /public/productos). La foto principal sigue siendo image_url
 * (la que sale en tarjetas, carrito y correos); estas se suman en la galería de la página del producto.
 * Para agregar: guarda las fotos en /public/productos y súmalas aquí con el id del producto.
 */
export type ProductPhoto = { src: string; alt: string };

export const PRODUCT_PHOTOS: Record<string, ProductPhoto[]> = {
  // Floral fantasy (cartera floral verde y amarillo)
  "de250f2f-6134-4fc3-9800-5a17378fd780": [
    { src: "/productos/cartera-floral-1.jpg", alt: "Cartera bordada a mano con flores de lentejuelas verdes y doradas, mostacillas y flecos amarillos" },
    { src: "/productos/cartera-floral-2.jpg", alt: "Cartera Floral fantasy con flecos de mostacillas amarillas, llevada al hombro" },
    { src: "/productos/cartera-floral-3.jpg", alt: "Clienta con la cartera Floral fantasy al hombro, t-shirt blanco y falda de denim" },
  ],
};

/**
 * Todas las fotos del producto para la galería: la principal primero, luego las que se subieron
 * en el admin (columna gallery) y al final las fijas de este archivo, sin repetir.
 */
export function productGallery(id: string, imageUrl: string | null, alt: string, uploaded: string[] | null = []): ProductPhoto[] {
  const all = [
    ...(imageUrl ? [{ src: imageUrl, alt }] : []),
    ...(uploaded ?? []).map((src, n) => ({ src, alt: `${alt} · foto ${n + 2}` })),
    ...(PRODUCT_PHOTOS[id] ?? []),
  ];
  const seen = new Set<string>();
  return all.filter((ph) => !seen.has(ph.src) && seen.add(ph.src));
}
