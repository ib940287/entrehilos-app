/**
 * End of year sale de la tienda en línea (no aplica al pop-up en persona).
 *
 * - El cintillo y el pop-up del sale salen mientras la fecha esté dentro de [start, end).
 * - El 15% va con el código EOY15 (o en los precios si PRICES_ON es true). Aplica a toda la Colección
 *   (incluye pre-orders), nunca a custom orders.
 * - No se combinan ofertas: mientras dura el sale, el código de 10% no aplica y queda guardado para después.
 */
export const SALE = {
  name: "end of year sale",
  pct: 15,
  /** Hora de Panamá (UTC-5). */
  start: "2026-12-16T00:00:00-05:00",
  /** Termina al final del 24 de diciembre. */
  end: "2026-12-25T00:00:00-05:00",
  /** Código del sale que revela el pop-up (sin espacios; "EOY 15" también vale). */
  code: "EOY15",
  /** true = el 15% va solo en los precios; false = el 15% solo con el código (Ibrahim, 18 dic 2026: "que el descuento sea al poner el código"). */
  PRICES_ON: false,
} as const;

const START = Date.parse(SALE.start);
const END = Date.parse(SALE.end);

/** El sale está corriendo (cintillo y pop-up). */
export function saleRunning(now = Date.now()) {
  return now >= START && now < END;
}

/** El 15% ya se está aplicando a los precios. */
export function salePricesOn(now = Date.now()) {
  return SALE.PRICES_ON && saleRunning(now);
}

/** La pieza entra al sale: solo la Colección (custom orders no). */
export function onSale(line: string, now = Date.now(), name?: string | null) {
  return line === "coleccion" && !saleExcluded(name) && salePricesOn(now);
}

/** Precio que paga la clienta: con el 15% si la pieza está en sale. Redondeado a centavos. */
export function salePrice(price: number, line: string, now = Date.now()) {
  return onSale(line, now) ? Math.round(price * (100 - SALE.pct)) / 100 : price;
}

/** Días que quedan (incluye hoy) para el texto "quedan X días". */
export function saleDaysLeft(now = Date.now()) {
  return Math.max(0, Math.ceil((END - now) / 864e5));
}

/** Es el código del sale (no importan mayúsculas ni espacios). */
export function isSaleCode(code: string | null | undefined) {
  return String(code ?? "").toUpperCase().replace(/\s+/g, "") === SALE.code;
}

/** Código del sale que la clienta reclamó en el pop-up: el checkout lo pone solo. */
export const SALE_CODE_KEY = "entrehilos-codigo-sale";

/**
 * Piezas que no entran al sale (Ibrahim, 18 dic 2026): el t-shirt y el tank top panamá, y el denim belt bandana (pre-order).
 * Se reconocen por el nombre, sin importar tildes ni mayúsculas.
 */
export function saleExcluded(name: string | null | undefined) {
  const n = String(name ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
  return n.startsWith("panama") || (n.includes("belt") && n.includes("bandana"));
}
