"use server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { fail } from "@/lib/action";
import { str } from "@/lib/format";

export async function saveCustomer(id: string | null, fd: FormData) {
  const supabase = await createClient();
  const row = {
    name: str(fd.get("name"))!,
    phone: str(fd.get("phone")),
    instagram: str(fd.get("instagram")),
    email: str(fd.get("email")),
    address: str(fd.get("address")),
    notes: str(fd.get("notes")),
  };
  const { error } = id ? await supabase.from("customers").update(row).eq("id", id) : await supabase.from("customers").insert(row);
  if (error) return fail(error);
  revalidatePath("/clientes", "layout");
}
