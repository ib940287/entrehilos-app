"use server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { fail } from "@/lib/action";
import { str } from "@/lib/format";

export async function addMember(fd: FormData) {
  const supabase = await createClient();
  {
    const { error: err } = await supabase.from("team_members").insert({ name: str(fd.get("name"))!, role: str(fd.get("role")) ?? "artesana" });
    if (err) return fail(err);
  }
  revalidatePath("/ajustes");
}
export async function toggleMember(id: string, active: boolean) {
  const supabase = await createClient();
  {
    const { error: err } = await supabase.from("team_members").update({ active }).eq("id", id);
    if (err) return fail(err);
  }
  revalidatePath("/ajustes");
}

export async function changePassword(fd: FormData) {
  const pw = String(fd.get("password") ?? "");
  if (pw.length < 8) return fail("La contraseña debe tener al menos 8 caracteres.");
  if (pw !== String(fd.get("confirm") ?? "")) return fail("Las contraseñas no coinciden.");
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: pw });
  if (error) return fail(error.message);
  revalidatePath("/ajustes");
}
