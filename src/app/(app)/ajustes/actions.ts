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
