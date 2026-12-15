"use server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { fail } from "@/lib/action";
import { num } from "@/lib/format";

export async function saveFees(fd: FormData) {
  const v = { pct: num(fd.get("pct")), pos_fee: num(fd.get("pos_fee")), link_fee: num(fd.get("link_fee")), threeds_fee: num(fd.get("threeds_fee")), intl_pct: num(fd.get("intl_pct")), itbms_pct: num(fd.get("itbms_pct")) };
  if (Object.values(v).some((x) => x === null || x < 0)) return fail("Revisa los valores: tienen que ser números.");
  const supabase = await createClient();
  const { error } = await supabase.from("cubo_fees").upsert({ id: 1, ...v, updated_at: new Date().toISOString() });
  if (error) return fail(error);
  revalidatePath("/cubo");
}

export async function setInternational(orderId: string, international: boolean) {
  const supabase = await createClient();
  const { error } = await supabase.from("orders").update({ card_international: international }).eq("id", orderId);
  if (error) return fail(error);
  revalidatePath("/cubo");
}
