import { after } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { deviceOf, isBot, sourceOf } from "@/lib/traffic";

/**
 * Recibe las páginas vistas y clics de la tienda pública (los manda SiteTracker con sendBeacon).
 * Público y sin sesión. No cuenta bots ni a los socios con sesión abierta (sus visitas inflarían los números).
 */
export async function POST(req: Request) {
  const ua = req.headers.get("user-agent") ?? "";
  const loggedIn = (req.headers.get("cookie") ?? "").split(";").some((c) => /^\s*sb-.*-auth-token/.test(c));
  if (isBot(ua) || loggedIn) return new Response(null, { status: 204 });

  let body: Record<string, unknown>;
  try {
    body = JSON.parse(await req.text());
  } catch {
    return new Response(null, { status: 400 });
  }
  const str = (v: unknown, max: number) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null);
  const type = body.type === "click" ? "click" : body.type === "view" ? "view" : null;
  // Los links privados de seguimiento (/pedido/<token>) se guardan sin el token.
  const path = str(body.path, 300)?.replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, "…") ?? null;
  const visitor = str(body.v, 64);
  const session = str(body.s, 64);
  if (!type || !path?.startsWith("/") || !visitor || !session) return new Response(null, { status: 400 });

  const { source, referrer } = sourceOf(str(body.ref, 500), str(body.utm, 100), ua);
  const row = {
    type,
    path,
    label: type === "click" ? str(body.label, 80) : null,
    visitor_id: visitor,
    session_id: session,
    source,
    referrer,
    device: deviceOf(ua),
    country: req.headers.get("x-vercel-ip-country")?.slice(0, 2) ?? null,
  };
  // Se guarda después de responder: la tienda no espera.
  after(async () => {
    await createAdminClient()?.from("site_events").insert(row);
  });
  return new Response(null, { status: 204 });
}
