import { shortDate } from "./format";

/** Texto de entrega de un pre-order: "entrega aprox. 15 ene." o "entrega a futuro" si no hay fecha. */
export function preorderLabel(date: string | null | undefined) {
  return date ? `entrega aprox. ${shortDate(date)}` : "entrega a futuro";
}

/** Cuántas piezas de pre-order puede pedir una clienta por talla (no depende del stock). */
export const PREORDER_MAX = 20;
