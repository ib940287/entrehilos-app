"use server";
import { revalidatePath, updateTag } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { fail } from "@/lib/action";
import { num, str } from "@/lib/format";
import { SETTINGS_TAG } from "@/lib/shop-settings";
import { instagramEmbed } from "@/lib/ugc";

const BUCKET = "products";
const PUBLIC_PREFIX = `/storage/v1/object/public/${BUCKET}/`;

/** Refresca el admin y la tienda (inicio, /clientas y fichas) después de guardar. */
function refresh() {
  revalidatePath("/resenas");
  revalidatePath("/tienda", "layout");
  updateTag("clientas");
}

function cleanIg(v: FormDataEntryValue | null) {
  const h = str(v)?.replace(/^@+/, "").replace(/^https?:\/\/(www\.)?instagram\.com\//i, "").replace(/\/.*$/, "").trim();
  return h || null;
}

function photoFields(fd: FormData) {
  return {
    customer_name: str(fd.get("customer_name")),
    instagram: cleanIg(fd.get("instagram")),
    caption: str(fd.get("caption")),
    product_id: str(fd.get("product_id")),
    published: fd.get("published") === "on",
    featured: fd.get("featured") === "on",
  };
}

type Uploaded = { url: string; width: number | null; height: number | null };

/** Las fotos ya se subieron desde el navegador (achicadas); aquí se guardan sus datos. */
export async function addPhotos(fd: FormData) {
  let items: Uploaded[] = [];
  try {
    items = JSON.parse(String(fd.get("items") ?? "[]"));
  } catch {
    return fail("No se pudieron leer las fotos subidas.");
  }
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  items = items.filter((x) => typeof x.url === "string" && x.url.startsWith(`${base}${PUBLIC_PREFIX}clientas/`));
  if (!items.length) return fail("Elige al menos una foto.");
  const supabase = await createClient();
  const fields = photoFields(fd);
  const { error } = await supabase.from("customer_photos").insert(
    items.map((x) => ({ ...fields, image_url: x.url, width: x.width, height: x.height })),
  );
  if (error) return fail(error);
  refresh();
}

/** Post o reel de Instagram de una clienta: se guarda el link y en la tienda sale como embed con el video. */
export async function addInstagramPost(fd: FormData) {
  const links = String(fd.get("links") ?? "").split(/\s+/).map((l) => instagramEmbed(l)?.url).filter(Boolean) as string[];
  if (!links.length) return fail("Pega el link de un post o reel de Instagram (instagram.com/p/… o instagram.com/reel/…).");
  const supabase = await createClient();
  const fields = photoFields(fd);
  const { error } = await supabase.from("customer_photos").insert([...new Set(links)].map((url) => ({ ...fields, instagram_url: url })));
  if (error) return fail(error);
  refresh();
}

export async function updatePhoto(id: string, fd: FormData) {
  const supabase = await createClient();
  const { error } = await supabase.from("customer_photos").update({ ...photoFields(fd), sort: num(fd.get("sort")) ?? 0 }).eq("id", id);
  if (error) return fail(error);
  refresh();
}

export async function togglePhoto(id: string, field: "published" | "featured", value: boolean) {
  const supabase = await createClient();
  const { error } = await supabase.from("customer_photos").update({ [field]: value }).eq("id", id);
  if (error) return fail(error);
  refresh();
}

export async function deletePhoto(id: string) {
  const supabase = await createClient();
  const { data } = await supabase.from("customer_photos").select("image_url").eq("id", id).maybeSingle();
  const { error } = await supabase.from("customer_photos").delete().eq("id", id);
  if (error) return fail(error);
  const i = data?.image_url?.indexOf(PUBLIC_PREFIX) ?? -1;
  if (data && i >= 0) await supabase.storage.from(BUCKET).remove([decodeURIComponent(data.image_url.slice(i + PUBLIC_PREFIX.length))]);
  refresh();
}

function reviewFields(fd: FormData) {
  const rating = Math.round(num(fd.get("rating")) ?? 5);
  return {
    author_name: str(fd.get("author_name")) ?? "",
    location: str(fd.get("location")),
    rating: Math.min(5, Math.max(1, rating)),
    body: str(fd.get("body")) ?? "",
    product_id: str(fd.get("product_id")),
    photo_id: str(fd.get("photo_id")),
    review_date: str(fd.get("review_date")) ?? new Date().toISOString().slice(0, 10),
    published: fd.get("published") === "on",
    featured: fd.get("featured") === "on",
  };
}

export async function saveReview(id: string | null, fd: FormData) {
  const f = reviewFields(fd);
  if (!f.author_name || !f.body) return fail("Escribe el nombre y la reseña.");
  const supabase = await createClient();
  const { error } = id
    ? await supabase.from("reviews").update(f).eq("id", id)
    : await supabase.from("reviews").insert(f);
  if (error) return fail(error);
  refresh();
}

export async function deleteReview(id: string) {
  const supabase = await createClient();
  const { error } = await supabase.from("reviews").delete().eq("id", id);
  if (error) return fail(error);
  refresh();
}

// ---------- Video de la portada de la tienda ----------

/** Borra del bucket un archivo nuestro (solo de la carpeta portada/). */
async function removeStored(supabase: Awaited<ReturnType<typeof createClient>>, url: string | null | undefined) {
  const i = url?.indexOf(`${PUBLIC_PREFIX}portada/`) ?? -1;
  if (url && i >= 0) await supabase.storage.from(BUCKET).remove([decodeURIComponent(url.slice(i + PUBLIC_PREFIX.length))]);
}

async function currentHero(supabase: Awaited<ReturnType<typeof createClient>>) {
  const { data } = await supabase.from("shop_settings").select("key,value").in("key", ["hero_video", "hero_poster"]);
  return Object.fromEntries((data ?? []).map((r) => [r.key, r.value as string | null]));
}

function refreshHero() {
  revalidatePath("/resenas");
  revalidatePath("/tienda", "layout");
  updateTag(SETTINGS_TAG);
}

/** El video (y su foto de portada) ya se subieron desde el navegador; aquí se publican. */
export async function saveHeroVideo(video: string, poster: string | null) {
  const base = `${process.env.NEXT_PUBLIC_SUPABASE_URL}${PUBLIC_PREFIX}portada/`;
  if (!video.startsWith(base) || (poster && !poster.startsWith(base))) return fail("No se pudo leer el video subido.");
  const supabase = await createClient();
  const old = await currentHero(supabase);
  const now = new Date().toISOString();
  const { error } = await supabase.from("shop_settings").upsert([
    { key: "hero_video", value: video, updated_at: now },
    { key: "hero_poster", value: poster, updated_at: now },
  ]);
  if (error) return fail(error);
  if (old.hero_video !== video) await removeStored(supabase, old.hero_video);
  if (old.hero_poster !== poster) await removeStored(supabase, old.hero_poster);
  refreshHero();
}

export async function clearHeroVideo() {
  const supabase = await createClient();
  const old = await currentHero(supabase);
  const { error } = await supabase.from("shop_settings").delete().in("key", ["hero_video", "hero_poster"]);
  if (error) return fail(error);
  await removeStored(supabase, old.hero_video);
  await removeStored(supabase, old.hero_poster);
  refreshHero();
}
