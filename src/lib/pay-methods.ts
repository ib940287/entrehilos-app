/**
 * Formas de pago de la tienda web (lo que se puede mostrar en público: sin números de cuenta).
 * Tarjeta se confirma sola con CuboPago; Yappy y ACH los confirma una socia a mano en el app.
 */
export type ShopPayMethod = "card" | "yappy" | "ach";
export type ManualPayMethod = Exclude<ShopPayMethod, "card">;

export const SHOP_PAY_METHODS: { key: ShopPayMethod; label: string; short: string; hint: string }[] = [
  { key: "card", label: "tarjeta", short: "Tarjeta", hint: "crédito o débito · se confirma al instante" },
  { key: "yappy", label: "yappy", short: "Yappy", hint: "desde tu app de banco general" },
  { key: "ach", label: "transferencia ach", short: "Transferencia ACH", hint: "desde cualquier banco de panamá" },
];

export const isManualMethod = (m: unknown): m is ManualPayMethod => m === "yappy" || m === "ach";

/** Cómo queda el método en el pedido (mismos nombres que usa el app en ＋ y Finanzas). */
export const ORDER_METHOD: Record<ManualPayMethod, string> = { yappy: "Yappy", ach: "Transferencia" };

/** Pedido de la tienda con pago manual (Yappy o ACH): el método que eligió, o null. */
export function manualMethodOf(o: { channel?: string | null; payment_method?: string | null }): ManualPayMethod | null {
  if (o.channel !== "Tienda web") return null;
  if (o.payment_method === ORDER_METHOD.yappy) return "yappy";
  if (o.payment_method === ORDER_METHOD.ach) return "ach";
  return null;
}
