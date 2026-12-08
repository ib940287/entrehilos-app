"use server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { fail } from "@/lib/action";
import { num, str } from "@/lib/format";

export async function saveDrop(id: string | null, fd: FormData) {
  const supabase = await createClient();
  const row = {
    name: str(fd.get("name"))!,
    start_date: str(fd.get("start_date")),
    end_date: str(fd.get("end_date")),
    goal_units: num(fd.get("goal_units")),
    status: str(fd.get("status")) ?? "activo",
    notes: str(fd.get("notes")),
  };
  const { error } = id ? await supabase.from("drops").update(row).eq("id", id) : await supabase.from("drops").insert(row);
  if (error) return fail(error);
  revalidatePath("/drops", "layout");
}
