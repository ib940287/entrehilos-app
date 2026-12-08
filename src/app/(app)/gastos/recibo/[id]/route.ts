import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(_req: Request, ctx: RouteContext<"/gastos/recibo/[id]">) {
  const { id } = await ctx.params;
  const supabase = await createClient();
  const { data } = await supabase.from("expenses").select("receipt_url").eq("id", id).maybeSingle();
  if (!data?.receipt_url) return new NextResponse("Sin recibo", { status: 404 });
  const { data: signed } = await supabase.storage.from("receipts").createSignedUrl(data.receipt_url, 300);
  if (!signed) return new NextResponse("No disponible", { status: 404 });
  return NextResponse.redirect(signed.signedUrl);
}
