import "server-only";
import type { ManualPayMethod } from "@/lib/pay-methods";

/**
 * Datos para pagar por Yappy o transferencia. NUNCA se muestran en la tienda pública:
 * solo en el correo del pedido y en la página privada del pedido (/pedido/<token>) mientras falta el pago.
 * Se pueden cambiar con PAGO_YAPPY y PAGO_ACH (líneas "Etiqueta: valor" separadas por "|").
 */
export type PayRow = { label: string; value: string; copy?: string };
export type PayInfo = { method: ManualPayMethod; title: string; rows: PayRow[] };

function fromEnv(raw: string | undefined): PayRow[] | null {
  if (!raw?.trim()) return null;
  const rows = raw.split("|").map((p) => {
    const [label, ...rest] = p.split(":");
    const value = rest.join(":").trim();
    return { label: label.trim(), value, copy: value.replace(/[\s-]/g, "") };
  }).filter((r) => r.label && r.value);
  return rows.length ? rows : null;
}

export function payInfo(method: ManualPayMethod): PayInfo {
  if (method === "yappy") {
    return {
      method,
      title: "yappy",
      rows: fromEnv(process.env.PAGO_YAPPY) ?? [{ label: "Yappy a", value: "+507 6630-7414", copy: "66307414" }],
    };
  }
  return {
    method,
    title: "transferencia ach",
    rows: fromEnv(process.env.PAGO_ACH) ?? [
      { label: "A nombre de", value: "entrehilos" },
      { label: "Banco", value: "Banco General" },
      { label: "Tipo de cuenta", value: "Cuenta de ahorros" },
      { label: "Número de cuenta", value: "0472978439292", copy: "0472978439292" },
    ],
  };
}

