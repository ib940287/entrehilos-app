/**
 * Las variantes de una pieza se guardan como "tallas" (products.sizes / product_stock.size).
 * En ropa son tallas; en carteras y otras piezas son colores o telas (ej. Denim knot bag: red, fucsia, baby pink).
 */
const TALLAS = /^(xxs|xs|s|m|l|xl|xxl|\d+|kids|regular fit|oversize fit|por confirmar|única|propio)$/i;

export function isSizeVariant(size: string | null | undefined) {
  return !size || TALLAS.test(size.trim());
}

/** "Talla" o "Color", según el valor de la variante. */
export function variantLabel(size: string | null | undefined) {
  return isSizeVariant(size) ? "Talla" : "Color";
}
