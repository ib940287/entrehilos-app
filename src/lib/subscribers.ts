import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

/** Descuento de bienvenida para quien deja su correo en el pop-up de la tienda. */
export const WELCOME_PCT = 10;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // sin 0/O ni 1/I

export function normalizeCode(code: string | null | undefined) {
  return String(code ?? "").trim().toUpperCase().replace(/\s+/g, "");
}

function newCode() {
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  return `HOLA-${[...bytes].map((b) => CODE_CHARS[b % CODE_CHARS.length]).join("")}`;
}

export type SubscribeResult = { code: string } | { used: true } | { error: string };

/** Guarda el correo (y teléfono opcional) y devuelve su código de 10% de un solo uso. */
export async function subscribe(admin: SupabaseClient, emailRaw: string, phoneRaw: string | null): Promise<SubscribeResult> {
  const email = String(emailRaw ?? "").trim().toLowerCase().slice(0, 200);
  if (!EMAIL.test(email)) return { error: "Revisa tu correo." };
  const digits = String(phoneRaw ?? "").replace(/[^\d+]/g, "");
  const phone = digits.replace(/\D/g, "").length >= 9 ? digits.slice(0, 20) : null;

  const { data: prev } = await admin.from("subscribers").select("id, phone, discount_code, code_used_at").eq("email", email).maybeSingle();
  if (prev) {
    if (phone && !prev.phone) await admin.from("subscribers").update({ phone }).eq("id", prev.id);
    return prev.code_used_at ? { used: true } : { code: prev.discount_code as string };
  }
  for (let i = 0; i < 3; i++) {
    const code = newCode();
    const { error } = await admin.from("subscribers").insert({ email, phone, discount_code: code });
    if (!error) return { code };
    if (error.code === "23505" && error.message.includes("email")) return subscribe(admin, email, phone);
    if (error.code !== "23505") { console.error("[suscriptores]", error); break; }
  }
  return { error: "No pudimos guardar tu correo. Intenta de nuevo en un momento." };
}

/**
 * Revisa un código de bienvenida: que exista, que no se haya usado y que sea el primer pedido
 * de ese correo (si ya hay una clienta con ese correo y pedidos, no aplica).
 */
export async function checkCode(admin: SupabaseClient, codeRaw: string, email?: string | null): Promise<{ code: string; pct: number } | { error: string }> {
  const code = normalizeCode(codeRaw);
  if (!code) return { error: "Escribe tu código." };
  const { data: sub } = await admin.from("subscribers").select("discount_code, code_used_at").eq("discount_code", code).maybeSingle();
  if (!sub) return { error: "Ese código no existe. Revísalo." };
  if (sub.code_used_at) return { error: "Ese código ya se usó." };
  const mail = String(email ?? "").trim().toLowerCase();
  if (EMAIL.test(mail)) {
    const { data: c } = await admin.from("customers").select("id, orders(id)").ilike("email", mail).limit(1).maybeSingle();
    if (c && ((c.orders as unknown[]) ?? []).length > 0) return { error: `El ${WELCOME_PCT}% es para tu primer pedido, y con este correo ya tienes pedidos.` };
  }
  return { code, pct: WELCOME_PCT };
}

/** Precio con descuento, redondeado a centavos. */
export function discounted(price: number, pct: number) {
  return Math.round(price * (100 - pct)) / 100;
}

/** Marca el código como usado al confirmarse el pago. */
export async function markCodeUsed(admin: SupabaseClient, code: string, orderId: string | null) {
  await admin.from("subscribers").update({ code_used_at: new Date().toISOString(), code_order_id: orderId }).eq("discount_code", code).is("code_used_at", null);
}
