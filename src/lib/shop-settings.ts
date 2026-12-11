import "server-only";
import { unstable_cache } from "next/cache";
import { createClient } from "@supabase/supabase-js";

/** Etiqueta de caché de los ajustes de la tienda: el admin llama updateTag(SETTINGS_TAG) al guardar. */
export const SETTINGS_TAG = "tienda-ajustes";

export type HeroMedia = { video: string | null; poster: string | null };

const fetchSettings = unstable_cache(
  async () => {
    const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data, error } = await sb.from("shop_settings").select("key,value");
    if (error) throw new Error(error.message);
    return Object.fromEntries((data ?? []).map((r) => [r.key, r.value as string | null]));
  },
  ["tienda-ajustes-v1"],
  { revalidate: 300, tags: [SETTINGS_TAG] },
);

/** Video de la portada (lo suben los socios en Productos → Clientas → Portada). Si falla, la portada usa una foto. */
export async function heroMedia(): Promise<HeroMedia> {
  const s = await fetchSettings().catch(() => ({} as Record<string, string | null>));
  return { video: s.hero_video || null, poster: s.hero_poster || null };
}
