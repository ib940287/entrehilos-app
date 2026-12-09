import { money } from "./format";

/** Monto de la empresa: se puede ocultar con el botón 👁 (modo privado). */
export function cash(n: number | string | null | undefined, digits = 2) {
  return <span className="money">{money(n, digits)}</span>;
}
