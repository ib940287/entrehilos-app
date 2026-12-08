"use server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { str } from "@/lib/format";

export async function saveCustomer(id: string | null, fd: FormData) {
  const supabase = await createClient();
  const row = {
    name: str(fd.get("name"))!,
    phone: str(fd.get("phone")),
    instagram: str(fd.get("instagram")),
    address: str(fd.get("address")),
    notes: str(fd.get("notes")),
  };
  if (id) await supabase.from("customers").update(row).eq("id", id);
  else await supabase.from("customers").insert(row);
  revalidatePath("/clientes", "layout");
}
