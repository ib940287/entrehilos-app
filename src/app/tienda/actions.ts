"use server";
import { headers } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { cuboConfigured } from "@/lib/cubo";
import { startManualCheckout, startShopCheckout, type CheckoutInput } from "@/lib/shop";
import { isManualMethod } from "@/lib/pay-methods";
import { siteOrigin } from "@/lib/site";
import { checkCode, subscribe, type SubscribeResult } from "@/lib/subscribers";
import { SALE, isSaleCode, saleRunning } from "@/lib/sale";

export type CartProduct = {
  id: string; name: string; price: number; image_url: string | null; line: string;
  stock: Record<string, number>;
  /** Pre-order: se puede pedir sin stock (fecha de entrega estimada, si hay). */
  preorder: boolean; preorder_date: string | null;
  /** Foto de cada color (migración 0028); en el carrito sale la del color elegido. */
  variant_photos: Record<string, string>;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Datos actuales (precio, foto, stock por talla) de las piezas del carrito. */
export async function cartProducts(ids: string[]): Promise<CartProduct[]> {
  const clean = [...new Set(ids)].filter((id) => UUID.test(id)).slice(0, 50);
  if (!clean.length) return [];
  const supabase = await createClient();
  type Row = { id: string; name: string; price: number; image_url: string | null; line: string; preorder?: boolean; preorder_date?: string | null; variant_photos?: Record<string, string> | null; product_stock: { size: string; qty: number }[] | null };
  const query = (cols: string) => supabase
    .from("products")
    .select(`id,name,price,image_url,line,${cols}product_stock(size,qty)`)
    .in("id", clean)
    .eq("is_public", true)
    .eq("active", true)
    .returns<Row[]>();
  // Base sin la migración 0028 (foto por color) o sin la 0027 (pre-orders): se pide lo que haya.
  let data: Row[] | null = null;
  for (const cols of ["preorder,preorder_date,variant_photos,", "preorder,preorder_date,", ""]) {
    const res = await query(cols);
    if (!res.error) { data = res.data; break; }
  }
  return (data ?? []).map((p) => ({
    id: p.id, name: p.name, price: Number(p.price), image_url: p.image_url, line: p.line,
    stock: Object.fromEntries((p.product_stock ?? []).map((s) => [s.size, s.qty])),
    preorder: p.line === "coleccion" && !!p.preorder, preorder_date: p.preorder_date ?? null,
    variant_photos: p.variant_photos ?? {},
  }));
}

/**
 * La clienta toca "Pagar": valida el carrito y devuelve a dónde ir.
 * Tarjeta → página de pago de CuboPago. Yappy/ACH → se crea el pedido (sin pagar) y va a su página con los datos para pagar.
 */
export async function startCheckout(input: CheckoutInput): Promise<{ url: string } | { error: string }> {
  const admin = createAdminClient();
  if (admin && isManualMethod(input.method)) {
    const r = await startManualCheckout(admin, input, input.method);
    return "error" in r ? r : { url: `/pedido/${r.token}?gracias=1` };
  }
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
export async function previewDiscount(code: string, email: string | null): Promise<{ code: string; pct: number; sale?: true } | { error: string }> {
  if (isSaleCode(code)) return saleRunning() ? { code: SALE.code, pct: SALE.pct, sale: true } : { error: `El ${SALE.name} ya terminó.` };
  if (saleRunning()) return { error: `Las ofertas no se combinan: tu código de bienvenida queda guardado para después del 24 de diciembre. Durante el ${SALE.name} el ${SALE.pct}% ya va en los precios.` };
  const admin = createAdminClient();
  if (!admin) return { error: "No pudimos revisar el código ahora." };
  return checkCode(admin, code, email);
}

export type CustomRequest = {
  name: string; phone: string; email: string; garment: string; idea: string; photos: string[]; product?: string | null; website?: string;
};

/** Formulario de la página Custom: manda la solicitud al correo de la tienda (con las fotos de referencia). */
export async function sendCustomRequest(r: CustomRequest): Promise<{ ok: true } | { error: string }> {
  if (r.website) return { ok: true }; // campo trampa para bots
  const name = r.name?.trim().slice(0, 120);
  const phone = r.phone?.trim().slice(0, 40);
  const email = r.email?.trim().slice(0, 160);
  const idea = r.idea?.trim().slice(0, 2000);
  const garment = r.garment?.trim().slice(0, 80);
  const photos = (r.photos ?? []).filter((u) => typeof u === "string" && u.startsWith("https://")).slice(0, 6);
  if (!name) return { error: "Escribe tu nombre." };
  if (!phone || phone.replace(/\D/g, "").length < 7) return { error: "Escribe tu celular para poder contactarte." };
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "Revisa tu correo." };
  if (!idea && photos.length === 0) return { error: "Cuéntanos tu idea o sube una foto de referencia." };

  const user = process.env.GMAIL_USER;
  const pass = process.env.GMAIL_APP_PASSWORD;
  if (!user || !pass) return { error: "No pudimos enviar tu solicitud. Escríbenos por WhatsApp o Instagram." };
  const { default: nodemailer } = await import("nodemailer");
  const lines = [
    `Nombre: ${name}`,
    `Celular: ${phone}`,
    email ? `Correo: ${email}` : null,
    garment ? `Prenda: ${garment}` : null,
    r.product ? `Desde la pieza: ${String(r.product).slice(0, 120)}` : null,
    "",
    "Idea:",
    idea || "(sin texto, ver fotos)",
    "",
    photos.length ? `Fotos de referencia:\n${photos.join("\n")}` : "Sin fotos de referencia.",
  ].filter((l) => l !== null);
  try {
    const transport = nodemailer.createTransport({ service: "gmail", auth: { user, pass } });
    await transport.sendMail({
      from: `entrehilos tienda <${user}>`,
      to: process.env.CUSTOM_REQUESTS_TO || user,
      replyTo: email || undefined,
      subject: `Solicitud custom: ${name}${garment ? ` · ${garment}` : ""}`,
      text: lines.join("\n"),
    });
  } catch {
    return { error: "No pudimos enviar tu solicitud. Intenta de nuevo o escríbenos por WhatsApp." };
  }
  return { ok: true };
}
