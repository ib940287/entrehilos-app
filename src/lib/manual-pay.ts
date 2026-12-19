import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { adjustStock } from "@/lib/stock";
import { consumeMaterials } from "@/lib/inventory";
import { autoInvoice } from "@/lib/invoice-mail";

type Item = {
  id: string; product_id: string | null; size: string | null; qty: number; stage: string; notes: string | null; design: string | null;
  products: { line: string; preorder?: boolean | null } | null;
};

/**
 * Una socia confirmó en el app que llegó el Yappy o la transferencia de un pedido de la tienda.
 * Recién aquí el pedido entra al taller y se descuenta el inventario:
 *  - Colección con stock → "Listo para empacar" (sale del stock ahora).
 *  - Custom, pre-order, o Colección que se agotó mientras tanto → "En bordado" (se descuentan sus insumos).
 * Luego le llega a la clienta el correo de pago confirmado con su factura.
 */
export async function confirmManualPayment(supabase: SupabaseClient, orderId: string): Promise<{ error: string } | { notice?: string; warn?: string; soldOut: number }> {
  const { data: order } = await supabase
    .from("orders")
    .select("id, payment_status, order_items(id, product_id, size, qty, stage, notes, design, products(line, preorder))")
    .eq("id", orderId)
    .maybeSingle();
  if (!order) return { error: "No se encontró el pedido." };
  if (order.payment_status === "pagado") return { error: "Este pedido ya está pagado." };
  const items = (order.order_items ?? []) as unknown as Item[];

  // Solo una confirmación gana (si dos socias tocan el botón a la vez).
  const now = new Date().toISOString();
  const { data: won } = await supabase
    .from("payments")
    .update({ status: "pagado", paid_at: now, checked_at: now })
    .eq("order_id", orderId)
    .in("provider", ["yappy", "ach"])
    .eq("status", "pendiente")
    .select("id");
  if (!won?.length) return { error: "Este pedido no tiene un pago por Yappy o ACH pendiente." };

  const { data: prices } = await supabase.from("order_items").select("qty, unit_price").eq("order_id", orderId);
  const sum = Math.round((prices ?? []).reduce((s, i) => s + Number(i.unit_price) * i.qty, 0) * 100) / 100;
  const { error } = await supabase.from("orders").update({ payment_status: "pagado", amount_paid: sum }).eq("id", orderId);
  if (error) return { error: error.message };

  // Stock actual de las piezas de la Colección del pedido.
  const ids = [...new Set(items.filter((i) => i.product_id).map((i) => i.product_id as string))];
  const { data: stockRows } = ids.length ? await supabase.from("product_stock").select("product_id, size, qty").in("product_id", ids) : { data: [] };
  const stock = new Map((stockRows ?? []).map((s) => [`${s.product_id}|${s.size}`, Number(s.qty)]));

  let soldOutCount = 0;
  for (const i of items) {
    if (i.stage !== "nuevo" || !i.product_id) continue;
    const coleccion = i.products?.line === "coleccion";
    const preorder = (i.notes ?? "").toLowerCase().startsWith("pre-order") || !!i.products?.preorder;
    const key = `${i.product_id}|${i.size}`;
    const have = stock.get(key) ?? 0;
    if (coleccion && !preorder && have >= i.qty) {
      await supabase.from("order_items").update({ stage: "listo", stock_reserved: true }).eq("id", i.id);
      await adjustStock(supabase, i.product_id, i.size, -i.qty);
      stock.set(key, have - i.qty);
    } else {
      const soldOut = coleccion && !preorder;
      await supabase
        .from("order_items")
        .update({ stage: "bordado", ...(soldOut ? { notes: [i.notes, "Sin stock al confirmar el pago: hay que bordarla."].filter(Boolean).join(" · ") } : {}) })
        .eq("id", i.id);
      await consumeMaterials(supabase, i.product_id, i.qty, -1);
      if (soldOut) soldOutCount += i.qty;
    }
  }

  const sent = await autoInvoice(supabase, orderId);
  return { ...sent, soldOut: soldOutCount };
}
