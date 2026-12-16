/**
 * End of year sale de la tienda en línea (no aplica al pop-up en persona).
 *
 * - El cintillo y el pop-up del sale salen mientras la fecha esté dentro de [start, end).
 * - El descuento en el precio solo corre si PRICES_ON es true (Ibrahim da el OK) y la fecha está dentro.
 *   Aplica a toda la Colección (incluye pre-orders), nunca a custom orders.
 * - No se combinan ofertas: con el 15% activo, el código de 10% no aplica a nada y queda guardado para después.
 */
export const SALE = {
  name: "end of year sale",
  pct: 15,
  /** Hora de Panamá (UTC-5). */
  start: "2026-12-16T00:00:00-05:00",
  /** Termina al final del 24 de diciembre. */
  end: "2026-12-25T00:00:00-05:00",
  /** Apagado hasta que Ibrahim diga que se active el 15%. */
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
export function onSale(line: string, now = Date.now()) {
  return line === "coleccion" && salePricesOn(now);
}

/** Precio que paga la clienta: con el 15% si la pieza está en sale. Redondeado a centavos. */
export function salePrice(price: number, line: string, now = Date.now()) {
  return onSale(line, now) ? Math.round(price * (100 - SALE.pct)) / 100 : price;
}

/** Días que quedan (incluye hoy) para el texto "quedan X días". */
export function saleDaysLeft(now = Date.now()) {
  return Math.max(0, Math.ceil((END - now) / 864e5));
}
