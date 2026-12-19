/** Política de entregas (Ibrahim, 19 dic 2026): siempre de 3 a 5 días hábiles. Las pre-orders van en su fecha. */
export const DELIVERY_DAYS = "3 a 5 días hábiles";
export const DELIVERY_NOTE = `Tu pedido está listo para retiro o delivery en ${DELIVERY_DAYS}.`;

/** Zona del delivery (Ibrahim, 19 dic 2026): ciudad de Panamá $5, interior (fuera de la ciudad) $10. */
export type DeliveryZone = "ciudad" | "interior";
export type DeliveryFees = Record<DeliveryZone, number | null>;
export const DELIVERY_ZONES: { key: DeliveryZone; label: string; hint: string }[] = [
  { key: "ciudad", label: "ciudad de panamá", hint: "dentro de la ciudad" },
  { key: "interior", label: "interior", hint: "fuera de la ciudad de panamá" },
];
export function zoneLabel(zone: DeliveryZone | null | undefined) {
  return zone === "interior" ? "interior" : "ciudad de panamá";
}
