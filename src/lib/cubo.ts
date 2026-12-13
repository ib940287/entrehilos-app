import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";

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
  const started = Date.now();
  let res: Response;
  try {
    res = await fetch(`${base}${path}`, {
      method,
      headers: { "X-API-KEY": key, "Content-Type": "application/json", Accept: "application/json" },
      body: body ? JSON.stringify(body) : undefined,
      cache: "no-store",
      signal: AbortSignal.timeout(20000),
    });
  } catch (e) {
    await logCubo({ direction: "request", method, path, request: body ?? null, status: null, response: { error: String(e) }, duration_ms: Date.now() - started });
    throw e;
  }
  const text = await res.text();
  let data: unknown = null;
  try { data = text ? JSON.parse(text) : null; } catch { /* respuesta no JSON */ }
  await logCubo({ direction: "request", method, path, request: body ?? null, status: res.status, response: data ?? (text ? { raw: text.slice(0, 2000) } : null), duration_ms: Date.now() - started });
  if (!res.ok) {
    const msg = (data as { message?: string | string[] } | null)?.message;
    const detail = Array.isArray(msg) ? msg.join(", ") : msg ?? text.slice(0, 200);
    throw new CuboError(res.status, `CuboPago respondió ${res.status}: ${detail || "sin detalle"}`);
  }
  return data as T;
}

export const cuboEnv = () => (/sandbox/i.test(process.env.CUBO_API_URL ?? "") ? "sandbox" : "produccion");

/** Guarda la petición/respuesta (o el aviso recibido) para los ejemplos que pide Cubo. Nunca falla ni guarda la llave. */
export async function logCubo(entry: { direction: "request" | "webhook"; method?: string; path?: string; request?: unknown; status?: number | null; response?: unknown; duration_ms?: number }) {
  try {
    const admin = createAdminClient();
    if (!admin) return;
    await admin.from("cubo_api_log").insert({ env: cuboEnv(), ...entry });
  } catch (e) {
    console.error("[cubo] no se pudo guardar el registro", e);
  }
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

/**
 * Mensaje claro para la clienta según el motivo de rechazo que da Cubo (código del banco).
 * Ej.: "51 - FONDOS INSUFICIENTES", "01 - LLAMAR AL EMISOR", "EB - ERROR DE DÍGITO", "30 - ERROR DE FORMATO".
 */
export function rejectionMessage(reason: string | null | undefined): string {
  const code = (reason ?? "").trim().toUpperCase().split(/\s*[-–:]\s*/)[0];
  if (code === "51" || /FONDOS/.test(reason?.toUpperCase() ?? "")) return "Tu tarjeta no tiene fondos suficientes. Prueba con otra tarjeta.";
  if (code === "01" || code === "02" || /EMISOR/.test(reason?.toUpperCase() ?? "")) return "Tu banco no autorizó el pago. Llama a tu banco o prueba con otra tarjeta.";
  if (code === "EB" || code === "30" || /D[ÍI]GITO|FORMATO/.test(reason?.toUpperCase() ?? "")) return "Parece que algún dato de la tarjeta no está bien. Revisa el número, la fecha y el código e inténtalo de nuevo.";
  return "Tu banco no aprobó el pago. Puedes intentarlo de nuevo con otra tarjeta.";
}
