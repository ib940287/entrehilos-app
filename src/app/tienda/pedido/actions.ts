"use server";
import { redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { parseOrderNo } from "@/lib/format";
import { findOrderToken } from "@/lib/tracking";

export type LookupState = { error?: string } | null;

/** La clienta busca su pedido con el número + su correo o celular (nadie ve pedidos ajenos). */
export async function lookupOrder(_prev: LookupState, form: FormData): Promise<LookupState> {
  const number = parseOrderNo(String(form.get("numero") ?? ""));
  const contact = String(form.get("contacto") ?? "").trim();
  if (!number) return { error: "Escribe el número de tu pedido (por ejemplo 1999079)." };
  if (contact.length < 5) return { error: "Escribe el correo o celular con el que compraste." };
  const admin = createAdminClient();
  if (!admin) return { error: "El seguimiento no está disponible ahora. Escríbenos por Instagram." };
  // Una pausa corta hace muy lento probar combinaciones al azar.
  await new Promise((r) => setTimeout(r, 600));
  const token = await findOrderToken(admin, number, contact);
  if (!token) return { error: "No encontramos un pedido con esos datos. Revisa el número y el correo o celular con el que compraste." };
  redirect(`/pedido/${token}`);
}
