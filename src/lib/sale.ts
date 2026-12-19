/**
 * End of year sale de la tienda en línea (no aplica al pop-up en persona).
 *
 * - El cintillo y el pop-up del sale salen mientras la fecha esté dentro de [start, end).
 * - El 15% va directo en los precios (tachado + precio rebajado), sin código. Aplica a la Colección
 *   (incluye pre-orders), nunca a custom orders ni a las piezas excluidas (saleExcluded).
 * - No se combinan ofertas: mientras dura el sale, el código de 10% no aplica y queda guardado para después.
 */
export const SALE = {
  name: "end of year sale",
  pct: 15,
  /** Hora de Panamá (UTC-5). */
  start: "2026-12-16T00:00:00-05:00",
  /** Termina al final del 24 de diciembre. */
  end: "2026-12-25T00:00:00-05:00",
  /** Código viejo del sale (ya no se muestra; si alguien lo escribe no descuenta dos veces). */
  code: "EOY15",
  /** true = el 15% va directo en los precios (Ibrahim, 19 dic 2026: "quita todo lo del código"). */
  PRICES_ON: true,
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

/** La pieza entra al sale: solo la Colección (custom orders no) y que no esté excluida por nombre. */
export function onSale(line: string, name: string | null | undefined, now = Date.now()) {
  return line === "coleccion" && !saleExcluded(name) && salePricesOn(now);
}

/** Precio que paga la clienta: con el 15% si la pieza está en sale. Redondeado a centavos. */
export function salePrice(price: number, line: string, name: string | null | undefined, now = Date.now()) {
  return onSale(line, name, now) ? Math.round(price * (100 - SALE.pct)) / 100 : price;
}

/** Días que quedan (incluye hoy) para el texto "quedan X días". */
export function saleDaysLeft(now = Date.now()) {
  return Math.max(0, Math.ceil((END - now) / 864e5));
}

/** Es el código del sale (no importan mayúsculas ni espacios). */
export function isSaleCode(code: string | null | undefined) {
  return String(code ?? "").toUpperCase().replace(/\s+/g, "") === SALE.code;
}

/**
 * Piezas que no entran al sale (Ibrahim, 18-19 dic 2026): el t-shirt y el tank top panamá (no "panameña") y cualquier belt
 * (denim fringe belt / denim belt bandana). Custom orders tampoco, pero esos ya quedan fuera por la línea.
 * Se reconocen por el nombre, sin importar tildes ni mayúsculas.
 */
export function saleExcluded(name: string | null | undefined) {
  const n = String(name ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
  return /^panama\b/.test(n) || n.includes("belt");
}
