"use server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { cuboConfigured } from "@/lib/cubo";
import { PAY_SELECT, startCheckout, type PayOrder } from "@/lib/payments";
import { siteOrigin } from "@/lib/site";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** La clienta toca "Pagar": se crea un link de Cubo de un solo uso y se le manda ahí. */
export async function startPayment(token: string) {
  const admin = createAdminClient();
  if (!UUID.test(token) || !admin || !cuboConfigured()) redirect(`/pagar/${encodeURIComponent(token)}?error=config`);
  const { data } = await admin.from("orders").select(PAY_SELECT).eq("pay_token", token).maybeSingle();
  if (!data) redirect(`/pagar/${token}`);
  const r = await startCheckout(admin, data as unknown as PayOrder, siteOrigin(await headers()));
  if ("error" in r) redirect(`/pagar/${token}?error=cubo`);
  redirect(r.url);
}
