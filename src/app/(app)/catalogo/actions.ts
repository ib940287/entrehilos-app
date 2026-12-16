"use server";
import { revalidatePath, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { fail } from "@/lib/action";
import { num, str } from "@/lib/format";
import { uploadFile } from "@/lib/storage";

// El stock no se edita aquí: la Colección lo lleva por talla (product_stock) y la base calcula el total.
function productFields(fd: FormData) {
  return {
    name: str(fd.get("name"))!,
    kind: str(fd.get("kind")) ?? "otro",
    design: str(fd.get("design")),
    drop_id: str(fd.get("drop_id")),
    price: num(fd.get("price")) ?? 0,
    labor_cost: num(fd.get("labor_cost")) ?? 0,
    sizes: (str(fd.get("sizes")) ?? "").split(",").map((s) => s.trim()).filter(Boolean),
    line: fd.get("line") === "custom" ? "custom" : "coleccion",
    collection: fd.get("line") === "custom" ? null : str(fd.get("collection")),
    description: str(fd.get("description")),
    is_public: fd.get("is_public") === "on",
    active: fd.get("active") !== "off",
    // Pre-order: solo en la Colección. Si no está marcado, se borra la fecha.
    preorder: fd.get("line") !== "custom" && fd.get("preorder") === "on",
    preorder_date: fd.get("line") !== "custom" && fd.get("preorder") === "on" ? str(fd.get("preorder_date")) : null,
  };
}

// Mientras la base no tenga la migración 0027 (pre-orders), se guarda el producto sin esas columnas.
const missingPreorder = (e: { message: string } | null) => !!e && /preorder/.test(e.message);
function withoutPreorder<T extends { preorder: unknown; preorder_date: unknown }>(f: T) {
  const { preorder: _p, preorder_date: _d, ...rest } = f; // eslint-disable-line @typescript-eslint/no-unused-vars
  return rest;
}

export async function createProduct(fd: FormData) {
  const supabase = await createClient();
  let image_url: string | null;
  try {
    image_url = await uploadFile(supabase, "products", fd.get("image"));
  } catch (e) {
    return fail(`No se pudo subir la foto: ${(e as Error).message}`);
  }
  const fields = productFields(fd);
  let { data, error } = await supabase.from("products").insert({ ...fields, image_url }).select("id").single();
  if (missingPreorder(error)) ({ data, error } = await supabase.from("products").insert({ ...withoutPreorder(fields), image_url }).select("id").single());
  if (error || !data) return fail(error ?? "No se pudo crear el producto");
  revalidatePath("/catalogo");
  redirect(`/catalogo/${data.id}`);
}

export async function updateProduct(id: string, fd: FormData) {
  const supabase = await createClient();
  let image_url: string | null;
  try {
    image_url = await uploadFile(supabase, "products", fd.get("image"));
  } catch (e) {
    return fail(`No se pudo subir la foto: ${(e as Error).message}`);
  }
  const fields = productFields(fd);
  let { error } = await supabase.from("products").update({ ...fields, ...(image_url && { image_url }) }).eq("id", id);
  if (missingPreorder(error)) ({ error } = await supabase.from("products").update({ ...withoutPreorder(fields), ...(image_url && { image_url }) }).eq("id", id));
  if (error) return fail(error);
  revalidatePath("/catalogo", "layout");
  revalidatePath("/tienda");
  updateTag("shop");
}

export async function deleteProduct(id: string) {
  const supabase = await createClient();
  // Si tiene pedidos, solo se desactiva
  const { count } = await supabase.from("order_items").select("id", { count: "exact", head: true }).eq("product_id", id);
  if (count) await supabase.from("products").update({ active: false, is_public: false }).eq("id", id);
  else await supabase.from("products").delete().eq("id", id);
  revalidatePath("/catalogo");
  redirect("/catalogo");
}

export async function addRecipeLine(productId: string, fd: FormData) {
  const supabase = await createClient();
  const material_id = str(fd.get("material_id"));
  if (!material_id) return;
  {
    const { error: err } = await supabase.from("product_materials").upsert({ product_id: productId, material_id, qty: num(fd.get("qty")) ?? 1 });
    if (err) return fail(err);
  }
  revalidatePath(`/catalogo/${productId}`);
}

export async function removeRecipeLine(productId: string, materialId: string) {
  const supabase = await createClient();
  {
    const { error: err } = await supabase.from("product_materials").delete().eq("product_id", productId).eq("material_id", materialId);
    if (err) return fail(err);
  }
  revalidatePath(`/catalogo/${productId}`);
}

export async function copyRecipe(productId: string, fd: FormData) {
  const supabase = await createClient();
  const from = str(fd.get("from_product"));
  if (!from) return;
  const { data } = await supabase.from("product_materials").select("material_id, qty").eq("product_id", from);
  if (data?.length) {
    await supabase.from("product_materials").upsert(data.map((r) => ({ ...r, product_id: productId })));
  }
  revalidatePath(`/catalogo/${productId}`);
}

export async function togglePublic(id: string, value: boolean) {
  const supabase = await createClient();
  {
    const { error: err } = await supabase.from("products").update({ is_public: value }).eq("id", id);
    if (err) return fail(err);
  }
  revalidatePath("/catalogo");
  revalidatePath("/tienda");
  updateTag("shop");
}

/** Conteo de inventario: guarda cuántas piezas hay de cada talla (campos "qty:<talla>"). */
export async function setStockCounts(productId: string, fd: FormData) {
  const rows: { product_id: string; size: string; qty: number }[] = [];
  for (const [k, v] of fd.entries()) {
    if (!k.startsWith("qty:")) continue;
    const n = Number(String(v).trim() || "0");
    if (!Number.isInteger(n) || n < 0) return fail(`Cantidad inválida para ${k.slice(4)}.`);
    rows.push({ product_id: productId, size: k.slice(4), qty: n });
  }
  if (!rows.length) return;
  const supabase = await createClient();
  const { error } = await supabase.from("product_stock").upsert(rows, { onConflict: "product_id,size" });
  if (error) return fail(error);
  revalidatePath("/catalogo", "layout");
  revalidatePath("/tienda");
  updateTag("shop");
  revalidatePath("/popup", "layout");
}

// ---------- Fotos del producto (principal + galería) ----------

const PHOTO_PREFIX = "/storage/v1/object/public/products/";

function refreshProduct(id: string) {
  revalidatePath(`/catalogo/${id}`);
  revalidatePath("/catalogo");
  revalidatePath("/tienda", "layout");
  updateTag("shop");
}

async function photoState(supabase: Awaited<ReturnType<typeof createClient>>, id: string) {
  const { data, error } = await supabase.from("products").select("image_url, gallery").eq("id", id).maybeSingle();
  if (error || !data) return null;
  return { main: data.image_url as string | null, gallery: (data.gallery as string[] | null) ?? [] };
}

/** Las fotos ya se subieron desde el navegador al bucket; aquí solo se guardan sus URLs. */
export async function addProductPhotos(id: string, urls: string[]) {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const clean = urls.filter((u) => typeof u === "string" && !!base && u.startsWith(`${base}${PHOTO_PREFIX}`) && !u.includes(".."));
  if (!clean.length) return fail("No llegó ninguna foto.");
  const supabase = await createClient();
  const cur = await photoState(supabase, id);
  if (!cur) return fail("No se encontró el producto.");
  // Si el producto no tenía foto principal, la primera nueva pasa a ser la principal.
  const main = cur.main ?? clean[0];
  const gallery = [...cur.gallery, ...clean].filter((u, i, a) => u !== main && a.indexOf(u) === i);
  const { error } = await supabase.from("products").update({ image_url: main, gallery }).eq("id", id);
  if (error) return fail(error);
  refreshProduct(id);
}

/** Cambia una foto de la galería por la principal (la principal pasa a la galería en su lugar). */
export async function setMainPhoto(id: string, url: string) {
  const supabase = await createClient();
  const cur = await photoState(supabase, id);
  if (!cur) return fail("No se encontró el producto.");
  if (!cur.gallery.includes(url)) return fail("Esa foto ya no está en el producto.");
  const gallery = cur.gallery.flatMap((u) => (u === url ? (cur.main ? [cur.main] : []) : [u]));
  const { error } = await supabase.from("products").update({ image_url: url, gallery }).eq("id", id);
  if (error) return fail(error);
  refreshProduct(id);
}

/** Mueve una foto de la galería un lugar antes (-1) o después (+1). */
export async function movePhoto(id: string, url: string, dir: -1 | 1) {
  const supabase = await createClient();
  const cur = await photoState(supabase, id);
  if (!cur) return fail("No se encontró el producto.");
  const g = [...cur.gallery];
  const i = g.indexOf(url);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= g.length) return;
  [g[i], g[j]] = [g[j], g[i]];
  const { error } = await supabase.from("products").update({ gallery: g }).eq("id", id);
  if (error) return fail(error);
  refreshProduct(id);
}

/** Quita una foto del producto. Si era la principal, la siguiente de la galería toma su lugar. */
export async function removeProductPhoto(id: string, url: string) {
  const supabase = await createClient();
  const cur = await photoState(supabase, id);
  if (!cur) return fail("No se encontró el producto.");
  let { main } = cur;
  let gallery = cur.gallery.filter((u) => u !== url);
  if (main === url) {
    main = gallery[0] ?? null;
    gallery = gallery.slice(1);
  }
  const { error } = await supabase.from("products").update({ image_url: main, gallery }).eq("id", id);
  if (error) return fail(error);
  await dropVariantPhoto(supabase, id, url);
  // Borra el archivo del bucket solo si lo subimos aquí (carpeta productos/) y nadie más lo usa.
  const i = url.indexOf(`${PHOTO_PREFIX}productos/`);
  if (i >= 0) {
    const [a, b] = await Promise.all([
      supabase.from("products").select("id", { count: "exact", head: true }).eq("image_url", url),
      supabase.from("products").select("id", { count: "exact", head: true }).contains("gallery", [url]),
    ]);
    if (!a.count && !b.count) await supabase.storage.from("products").remove([decodeURIComponent(url.slice(i + PHOTO_PREFIX.length))]);
  }
  refreshProduct(id);
}

// ---------- Foto de cada color ----------

async function variantPhotoMap(supabase: Awaited<ReturnType<typeof createClient>>, id: string) {
  const { data, error } = await supabase.from("products").select("variant_photos").eq("id", id).maybeSingle();
  if (error || !data) return null; // base sin la migración 0028
  return { ...((data.variant_photos as Record<string, string> | null) ?? {}) };
}

/** Si una foto se quita del producto, deja de estar amarrada a su color. */
async function dropVariantPhoto(supabase: Awaited<ReturnType<typeof createClient>>, id: string, url: string) {
  const map = await variantPhotoMap(supabase, id);
  if (!map || !Object.values(map).includes(url)) return;
  for (const k of Object.keys(map)) if (map[k] === url) delete map[k];
  await supabase.from("products").update({ variant_photos: map }).eq("id", id);
}

/** Amarra una foto del producto a un color (o la suelta con variant = null). Cada color tiene una sola foto. */
export async function setPhotoVariant(id: string, url: string, variant: string | null) {
  const supabase = await createClient();
  const [cur, map, { data: p }] = await Promise.all([
    photoState(supabase, id),
    variantPhotoMap(supabase, id),
    supabase.from("products").select("sizes").eq("id", id).maybeSingle(),
  ]);
  if (!cur) return fail("No se encontró el producto.");
  if (!map) return fail("Falta actualizar la base (migración 0028) para amarrar fotos a colores.");
  if (cur.main !== url && !cur.gallery.includes(url)) return fail("Esa foto ya no está en el producto.");
  if (variant && !((p?.sizes as string[] | null) ?? []).includes(variant)) return fail("Ese color ya no existe en el producto.");
  for (const k of Object.keys(map)) if (map[k] === url) delete map[k];
  if (variant) map[variant] = url;
  const { error } = await supabase.from("products").update({ variant_photos: map }).eq("id", id);
  if (error) return fail(error);
  refreshProduct(id);
}
