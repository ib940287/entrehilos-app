"use server";
import { headers } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { cuboConfigured } from "@/lib/cubo";
import { startShopCheckout, type CheckoutInput } from "@/lib/shop";
import { siteOrigin } from "@/lib/site";
import { checkCode, subscribe, type SubscribeResult } from "@/lib/subscribers";

export type CartProduct = {
  id: string; name: string; price: number; image_url: string | null; line: string;
  stock: Record<string, number>;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Datos actuales (precio, foto, stock por talla) de las piezas del carrito. */
export async function cartProducts(ids: string[]): Promise<CartProduct[]> {
  const clean = [...new Set(ids)].filter((id) => UUID.test(id)).slice(0, 50);
  if (!clean.length) return [];
  const supabase = await createClient();
  const { data } = await supabase
    .from("products")
    .select("id,name,price,image_url,line,product_stock(size,qty)")
    .in("id", clean)
    .eq("is_public", true)
    .eq("active", true);
  return (data ?? []).map((p) => ({
    id: p.id, name: p.name, price: Number(p.price), image_url: p.image_url, line: p.line,
    stock: Object.fromEntries(((p.product_stock ?? []) as { size: string; qty: number }[]).map((s) => [s.size, s.qty])),
  }));
}

/** La clienta toca "Pagar": valida el carrito y devuelve la página de pago de CuboPago. */
export async function startCheckout(input: CheckoutInput): Promise<{ url: string } | { error: string }> {
  const admin = createAdminClient();
  if (!admin || !cuboConfigured()) return { error: "El pago con tarjeta todavía no está activo. Escríbenos por Instagram para completar tu compra." };
  return startShopCheckout(admin, input, siteOrigin(await headers()));
}

const PHOTO_TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/heic": "heic", "image/heif": "heif" };

/** Foto de referencia para un bordado custom. Devuelve su dirección pública. */
export async function uploadReferencePhoto(fd: FormData): Promise<{ url: string } | { error: string }> {
  const file = fd.get("photo");
  if (!(file instanceof File) || file.size === 0) return { error: "Elige una foto." };
  const ext = PHOTO_TYPES[file.type];
  if (!ext) return { error: "La foto tiene que ser JPG, PNG, WEBP o HEIC." };
  if (file.size > 6 * 1024 * 1024) return { error: "La foto pesa mucho (máximo 6 MB)." };
  const admin = createAdminClient();
  if (!admin) return { error: "No pudimos subir la foto. Cuéntanos tu idea con palabras." };
  const path = `${new Date().toISOString().slice(0, 7)}/${crypto.randomUUID()}.${ext}`;
  const { error } = await admin.storage.from("custom-refs").upload(path, file, { contentType: file.type, upsert: false });
  if (error) return { error: "No pudimos subir la foto. Intenta de nuevo." };
  return { url: admin.storage.from("custom-refs").getPublicUrl(path).data.publicUrl };
}

/** Pop-up de la tienda: guarda el correo y devuelve el código de 10% para el primer pedido. */
export async function joinList(email: string, phone: string | null): Promise<SubscribeResult> {
  const admin = createAdminClient();
  if (!admin) return { error: "No pudimos guardar tu correo. Intenta de nuevo más tarde." };
  return subscribe(admin, email, phone);
}

/** Checkout: revisa el código antes de pagar para mostrar el total con descuento. */
export async function previewDiscount(code: string, email: string | null): Promise<{ code: string; pct: number } | { error: string }> {
  const admin = createAdminClient();
  if (!admin) return { error: "No pudimos revisar el código ahora." };
  return checkCode(admin, code, email);
}
