import "server-only";

/**
 * Cliente de la API de CuboPago (https://developers.cubopago.com).
 * La llave va en el header X-API-KEY y nunca sale del servidor.
 * CUBO_API_URL es la URL base que Cubo da para cada entorno (sandbox o producción).
 */

export function cuboConfigured() {
  return Boolean(process.env.CUBO_API_URL && process.env.CUBO_API_KEY);
}

async function cubo<T>(method: "GET" | "POST", path: string, body?: unknown): Promise<T> {
  const base = process.env.CUBO_API_URL?.replace(/\/+$/, "");
  const key = process.env.CUBO_API_KEY;
  if (!base || !key) throw new Error("CuboPago no está configurado (CUBO_API_URL y CUBO_API_KEY).");
  const res = await fetch(`${base}${path}`, {
    method,
    headers: { "X-API-KEY": key, "Content-Type": "application/json", Accept: "application/json" },
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
    signal: AbortSignal.timeout(20000),
  });
  const text = await res.text();
  let data: unknown = null;
  try { data = text ? JSON.parse(text) : null; } catch { /* respuesta no JSON */ }
  if (!res.ok) {
    const msg = (data as { message?: string | string[] } | null)?.message;
    const detail = Array.isArray(msg) ? msg.join(", ") : msg ?? text.slice(0, 200);
    throw new CuboError(res.status, `CuboPago respondió ${res.status}: ${detail || "sin detalle"}`);
  }
  return data as T;
}

export class CuboError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export type CuboLinkInput = {
  description: string;
  /** Monto en centavos */
  amount: number;
  redirectUri: string;
  metadata?: Record<string, string>;
  clientName?: string;
  clientEmail?: string;
  clientPhone?: string;
  items?: { name: string; price: string; quantity: number; url?: string }[];
};

export type CuboLink = {
  paymentIntentToken: string;
  cuboRedirectUri: string;
  amount: string;
  endingDate?: string;
};

/** Crea un link de pago de un solo uso. */
export function createOneUseLink(input: CuboLinkInput) {
  return cubo<CuboLink>("POST", "/api/v1/links/one-use", input);
}

export type CuboTransaction = {
  paymentIntentToken: string;
  status: string; // SUCCEEDED, FAILED, REJECTED, ...
  reference?: string | null;
  authorizationCode?: string | null;
  maskedCardNumber?: string | null;
  cardBrand?: string | null;
  processedAt?: string | null;
  amount: string; // en dólares, ej. "25.00"
  currency?: string;
  paymentAttempts?: { status: string; rejectionReason: string | null }[];
};

/** Consulta el estado real de un pago directamente en Cubo. Devuelve null si todavía no existe. */
export async function getTransaction(paymentIntentToken: string) {
  try {
    return await cubo<CuboTransaction>("GET", `/api/v1/transactions/${encodeURIComponent(paymentIntentToken)}`);
  } catch (e) {
    if (e instanceof CuboError && e.status === 404) return null;
    throw e;
  }
}

/** Teléfono con código de país como lo pide Cubo. Números de Panamá (7 u 8 dígitos) llevan +507. */
export function cuboPhone(phone: string | null | undefined) {
  if (!phone) return undefined;
  const trimmed = phone.trim();
  const digits = trimmed.replace(/\D/g, "");
  if (trimmed.startsWith("+") && digits.length >= 8) return `+${digits}`;
  if (digits.length === 7 || digits.length === 8) return `+507${digits}`;
  if (digits.startsWith("507") && digits.length >= 10) return `+${digits}`;
  return undefined;
}
