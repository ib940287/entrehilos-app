"use server";
import { revalidatePath, updateTag } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { fail } from "@/lib/action";
import { num, str } from "@/lib/format";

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
