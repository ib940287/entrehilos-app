"use server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { str } from "@/lib/format";

export async function addMember(fd: FormData) {
  const supabase = await createClient();
  await supabase.from("team_members").insert({ name: str(fd.get("name"))!, role: str(fd.get("role")) ?? "artesana" });
  revalidatePath("/ajustes");
}
export async function toggleMember(id: string, active: boolean) {
  const supabase = await createClient();
  await supabase.from("team_members").update({ active }).eq("id", id);
  revalidatePath("/ajustes");
}

export async function changePassword(fd: FormData) {
  const pw = String(fd.get("password") ?? "");
  if (pw.length < 8) throw new Error("La contraseña debe tener al menos 8 caracteres.");
  if (pw !== String(fd.get("confirm") ?? "")) throw new Error("Las contraseñas no coinciden.");
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: pw });
  if (error) throw new Error(error.message);
  revalidatePath("/ajustes");
}
