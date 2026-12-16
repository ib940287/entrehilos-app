/**
 * Avisa a la galería de la página del producto que la clienta eligió un color con foto propia,
 * para que salte a esa foto. AddToCart y ProductGallery viven en lados distintos de la página.
 */
const EVENT = "entrehilos:variant-photo";

export function showVariantPhoto(src: string) {
  window.dispatchEvent(new CustomEvent<string>(EVENT, { detail: src }));
}

export function onVariantPhoto(fn: (src: string) => void) {
  const h = (e: Event) => fn((e as CustomEvent<string>).detail);
  window.addEventListener(EVENT, h);
  return () => window.removeEventListener(EVENT, h);
}

/** Solo las fotos que de verdad están en la galería, con colores que existen. */
export function cleanVariantPhotos(map: unknown, variants: string[], photos: string[]): Record<string, string> {
  if (!map || typeof map !== "object") return {};
  return Object.fromEntries(
    Object.entries(map as Record<string, unknown>).filter(([k, v]) => variants.includes(k) && typeof v === "string" && photos.includes(v)),
  ) as Record<string, string>;
}
