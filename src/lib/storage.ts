import type { createClient } from "@/lib/supabase/server";

type SB = Awaited<ReturnType<typeof createClient>>;

/** Sube un archivo al bucket y devuelve su ruta (privado) o URL pública. */
export async function uploadFile(supabase: SB, bucket: "products" | "receipts", file: FormDataEntryValue | null) {
  if (!(file instanceof File) || file.size === 0) return null;
  const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
  const path = `${new Date().toISOString().slice(0, 7)}/${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage.from(bucket).upload(path, file, { contentType: file.type });
  if (error) throw error;
  if (bucket === "products") return supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl;
  return path;
}
