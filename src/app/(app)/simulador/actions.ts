"use server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { fail } from "@/lib/action";

export async function saveScenario(name: string, dropId: string | null, data: unknown) {
  const supabase = await createClient();
  const { error } = await supabase.from("scenarios").insert({ name, drop_id: dropId, data });
  if (error) return fail(error);
  revalidatePath("/simulador");
}

export async function deleteScenario(id: string) {
  const supabase = await createClient();
  {
    const { error: err } = await supabase.from("scenarios").delete().eq("id", id);
    if (err) return fail(err);
  }
  revalidatePath("/simulador");
}
