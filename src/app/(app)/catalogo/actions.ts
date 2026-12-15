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
    description: str(fd.get("description")),
    is_public: fd.get("is_public") === "on",
    active: fd.get("active") !== "off",
  };
}

export async function createProduct(fd: FormData) {
  const supabase = await createClient();
  let image_url: string | null;
  try {
    image_url = await uploadFile(supabase, "products", fd.get("image"));
  } catch (e) {
    return fail(`No se pudo subir la foto: ${(e as Error).message}`);
  }
  const { data, error } = await supabase.from("products").insert({ ...productFields(fd), image_url }).select("id").single();
  if (error) return fail(error);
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
  const { error } = await supabase.from("products").update({ ...productFields(fd), ...(image_url && { image_url }) }).eq("id", id);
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
