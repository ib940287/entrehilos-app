"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { fail } from "@/lib/action";
import { num, str } from "@/lib/format";
import { uploadFile } from "@/lib/storage";

function productFields(fd: FormData) {
  const stockRaw = str(fd.get("stock"));
  return {
    name: str(fd.get("name"))!,
    kind: str(fd.get("kind")) ?? "otro",
    design: str(fd.get("design")),
    drop_id: str(fd.get("drop_id")),
    price: num(fd.get("price")) ?? 0,
    labor_cost: num(fd.get("labor_cost")) ?? 0,
    sizes: (str(fd.get("sizes")) ?? "").split(",").map((s) => s.trim()).filter(Boolean),
    stock: fd.get("made_to_order") === "on" ? null : stockRaw === null ? 0 : Number(stockRaw),
    cuanto_url: str(fd.get("cuanto_url")),
    description: str(fd.get("description")),
    is_public: fd.get("is_public") === "on",
    active: fd.get("active") !== "off",
  };
}

export async function createProduct(fd: FormData) {
  const supabase = await createClient();
  const image_url = await uploadFile(supabase, "products", fd.get("image"));
  const { data, error } = await supabase.from("products").insert({ ...productFields(fd), image_url }).select("id").single();
  if (error) return fail(error);
  revalidatePath("/catalogo");
  redirect(`/catalogo/${data.id}`);
}

export async function updateProduct(id: string, fd: FormData) {
  const supabase = await createClient();
  const image_url = await uploadFile(supabase, "products", fd.get("image"));
  const { error } = await supabase.from("products").update({ ...productFields(fd), ...(image_url && { image_url }) }).eq("id", id);
  if (error) return fail(error);
  revalidatePath("/catalogo", "layout");
  revalidatePath("/tienda");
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
}
