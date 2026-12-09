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

export type FoundCustomer = {
  id: string; name: string; phone: string | null; email: string | null; instagram: string | null; address: string | null;
};

/** Busca clientas por nombre, celular, email o Instagram (para jalar sus datos al registrar una venta). */
export async function searchCustomers(q: string): Promise<FoundCustomer[]> {
  const term = q.trim().replace(/[%,()*]/g, " ").replace(/\s+/g, " ").trim();
  if (!term) return [];
  const supabase = await createClient();
  const like = `%${term.replace(/^@/, "")}%`;
  const { data } = await supabase
    .from("customers")
    .select("id, name, phone, email, instagram, address")
    .or(`name.ilike.${like},phone.ilike.${like},email.ilike.${like},instagram.ilike.${like}`)
    .order("name")
    .limit(8);
  return (data ?? []) as FoundCustomer[];
}
