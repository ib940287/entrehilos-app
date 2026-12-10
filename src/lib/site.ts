/** URL pública del app (para links que salen del app). APP_URL manda; si no, se usa el dominio de la visita. */
export function siteOrigin(h: Headers) {
  const env = process.env.APP_URL?.replace(/\/+$/, "");
  if (env) return env;
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}
