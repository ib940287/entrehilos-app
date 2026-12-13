import { createClient } from "@/lib/supabase/server";
import { INVOICE_SELECT, buildInvoicePdf, type InvoiceOrder } from "@/lib/invoice";
import { orderNo } from "@/lib/format";

// La factura se genera al momento con los datos actuales del pedido.
export async function GET(_req: Request, ctx: RouteContext<"/pedidos/[id]/factura">) {
  const { id } = await ctx.params;
  const supabase = await createClient();
  const { data } = await supabase.from("orders").select(INVOICE_SELECT).eq("id", id).maybeSingle();
  if (!data) return new Response("Pedido no encontrado", { status: 404 });
  const o = data as unknown as InvoiceOrder;
  const pdf = await buildInvoicePdf(o);
  return new Response(Buffer.from(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="entrehilos-Pedido-${orderNo(o.number)}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
