import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { STAGES, type Stage } from "@/lib/constants";

/** Lo que ve la clienta en la página de seguimiento (/pedido/<token>). */
export const TRACK_SELECT =
  "id, number, pay_token, order_date, due_date, delivery_method, pickup_point, payment_status, payment_method, channel, amount_paid, for_stock, created_at, customers(name, email, phone), order_items(qty, unit_price, size, design, stage, stage_changed_at, product_id, products(name, image_url))";

export type TrackItem = {
  qty: number; unit_price: number; size: string | null; design: string | null; stage: string; stage_changed_at: string;
  product_id: string | null; products: { name: string; image_url: string | null } | null;
};
export type TrackOrder = {
  id: string; number: number; pay_token: string; order_date: string; due_date: string | null;
  delivery_method: "pickup" | "delivery"; pickup_point: string | null; payment_status: string; amount_paid: number;
  payment_method: string | null; channel: string | null;
  for_stock: boolean; created_at: string;
  customers: { name: string; email: string | null; phone: string | null } | null;
  order_items: TrackItem[];
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isToken = (t: string) => UUID.test(t);

export async function loadTracking(admin: SupabaseClient, token: string): Promise<TrackOrder | null> {
  if (!UUID.test(token)) return null;
  const { data } = await admin.from("orders").select(TRACK_SELECT).eq("pay_token", token).maybeSingle();
  const o = data as unknown as TrackOrder | null;
  return o && !o.for_stock ? o : null;
}

/** La línea del delivery no es una pieza. */
export const isPiece = (i: TrackItem) => !(i.product_id === null && (i.design ?? "").toLowerCase() === "delivery");
const LEGACY: Record<string, Stage> = { confirmado: "bordado" };
export const stageIndex = (s: string) => {
  const i = STAGES.findIndex((x) => x.key === (LEGACY[s] ?? s));
  return i < 0 ? 0 : i;
};

/** Etapa del pedido = la de la pieza más atrasada (el paquete sale completo). */
export function orderStage(o: TrackOrder): number {
  const pieces = o.order_items.filter(isPiece);
  if (!pieces.length) return 0;
  return Math.min(...pieces.map((i) => stageIndex(i.stage)));
}

/** Cuándo llegó el pedido a su etapa actual (la última pieza que se movió). */
export function stageSince(o: TrackOrder, idx: number): string {
  if (idx === 0) return o.created_at;
  const at = o.order_items.filter(isPiece).filter((i) => stageIndex(i.stage) >= idx).map((i) => i.stage_changed_at).sort();
  return at[at.length - 1] ?? o.created_at;
}

export const piecesTotal = (o: TrackOrder) => o.order_items.reduce((s, i) => s + Number(i.unit_price) * i.qty, 0);

/** Busca un pedido por número + correo o celular de la clienta. Devuelve su token, o null. */
export async function findOrderToken(admin: SupabaseClient, number: number, contact: string): Promise<string | null> {
  const { data } = await admin
    .from("orders")
    .select("pay_token, for_stock, customers(email, phone)")
    .eq("number", number)
    .maybeSingle();
  const o = data as unknown as { pay_token: string; for_stock: boolean; customers: { email: string | null; phone: string | null } | null } | null;
  if (!o || o.for_stock || !o.customers) return null;
  const c = contact.trim().toLowerCase();
  if (c.includes("@")) return o.customers.email && o.customers.email.trim().toLowerCase() === c ? o.pay_token : null;
  const digits = c.replace(/\D/g, "");
  const phone = (o.customers.phone ?? "").replace(/\D/g, "");
  if (digits.length < 7 || phone.length < 7) return null;
  // Comparamos los últimos 7 dígitos: así da igual si escribe +507 o no.
  return phone.slice(-7) === digits.slice(-7) ? o.pay_token : null;
}
