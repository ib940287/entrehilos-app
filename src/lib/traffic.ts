/** Utilidades del tráfico de la tienda (lo que registra /api/t y muestra /trafico). */

const BOT = /bot|crawl|spider|slurp|facebookexternalhit|meta-externalagent|preview|headless|lighthouse|pingdom|monitor|curl|wget|python|vercel/i;
export const isBot = (ua: string) => !ua || BOT.test(ua);

export function deviceOf(ua: string) {
  if (/ipad|tablet/i.test(ua)) return "tablet";
  if (/mobi|iphone|android/i.test(ua)) return "celular";
  return "computadora";
}

const SOURCES: [RegExp, string][] = [
  [/instagram/, "instagram"],
  [/facebook|fb\.|^m\.me$|messenger/, "facebook"],
  [/tiktok/, "tiktok"],
  [/whatsapp|wa\.me/, "whatsapp"],
  [/google/, "google"],
  [/bing|duckduckgo|yahoo|ecosia/, "otros buscadores"],
  [/chatgpt|openai|perplexity|claude\.ai|gemini|copilot/, "inteligencia artificial"],
  [/pinterest/, "pinterest"],
  [/(^|\.)t\.co$|twitter|x\.com/, "x / twitter"],
  [/cuanto|cubo/, "pago"],
];

/** De dónde llegó la visita: ?utm_source= manda; si no, el dominio que la refirió. Sin nada = directo. */
export function sourceOf(ref: string | null, utm: string | null, ua = ""): { source: string | null; referrer: string | null } {
  let host: string | null = null;
  try {
    host = ref ? new URL(ref).hostname.replace(/^www\./, "").toLowerCase() : null;
  } catch {}
  if (host && /shopentrehilos\.com$|vercel\.app$|localhost/.test(host)) host = null; // navegación dentro de la tienda
  const raw = (utm ?? "").toLowerCase().trim() || host || "";
  if (!raw) {
    // El navegador de Instagram / Facebook / TikTok casi nunca manda de dónde viene, pero se nota en el navegador.
    if (/instagram/i.test(ua)) return { source: "instagram", referrer: null };
    if (/FBAN|FBAV|FB_IAB/.test(ua)) return { source: "facebook", referrer: null };
    if (/musical_ly|tiktok|bytedance/i.test(ua)) return { source: "tiktok", referrer: null };
    return { source: null, referrer: null };
  }
  if (utm && /^ig$/.test(raw)) return { source: "instagram", referrer: host };
  const hit = SOURCES.find(([re]) => re.test(raw));
  return { source: hit ? hit[1] : raw.slice(0, 40), referrer: host };
}
