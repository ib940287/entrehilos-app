"use server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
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
  if (id) await supabase.from("drops").update(row).eq("id", id);
  else await supabase.from("drops").insert(row);
  revalidatePath("/drops", "layout");
}
