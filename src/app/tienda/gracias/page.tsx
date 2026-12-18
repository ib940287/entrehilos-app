import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { cuboConfigured, rejectionMessage } from "@/lib/cubo";
import { settlePayment, type PaymentRow } from "@/lib/payments";
import { money, orderNo } from "@/lib/format";
import { ClearCart } from "./ClearCart";
import { PurchaseEvent } from "@/components/PurchaseEvent";

export const metadata: Metadata = { title: "Gracias · entrehilos", robots: { index: false } };

const IG = process.env.NEXT_PUBLIC_INSTAGRAM ?? "entrehilos.pa";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function Box({ children }: { children: React.ReactNode }) {
  return <main className="mx-auto max-w-md px-4 py-10"><div className="bg-crema p-8 text-center">{children}</div></main>;
}

/** A donde vuelve la clienta después de pagar en CuboPago. Se confirma el pago con Cubo aquí mismo. */
export default async function GraciasPage({ searchParams }: PageProps<"/tienda/gracias">) {
  const { p } = await searchParams;
  const admin = createAdminClient();
  if (typeof p !== "string" || !UUID.test(p) || !admin) {
    return <Box><h1 className="font-serif text-2xl font-bold">Algo no cuadra</h1><p className="mt-2 text-gris">Si ya pagaste, escríbenos por Instagram <a className="text-fucsia" href={`https://instagram.com/${IG}`}>@{IG}</a>.</p></Box>;
  }

  let { data: pay } = await admin.from("payments").select("*").eq("id", p).maybeSingle();
  if (pay && pay.status === "pendiente" && cuboConfigured()) {
    try { await settlePayment(admin, pay as PaymentRow); } catch (e) { console.error("[tienda] confirmar", e); }
    pay = (await admin.from("payments").select("*").eq("id", p).maybeSingle()).data;
  }
  if (!pay) return <Box><h1 className="font-serif text-2xl font-bold">No encontramos tu pago</h1><Link href="/" className="shop-btn mt-6">Volver a la tienda</Link></Box>;

  if (pay.status === "pagado") {
    const { data: order } = pay.order_id ? await admin.from("orders").select("number, pay_token, delivery_method, pickup_point").eq("id", pay.order_id).maybeSingle() : { data: null };
    // Pago confirmado: la clienta sigue su pedido en la página de seguimiento.
    if (order?.pay_token) redirect(`/pedido/${order.pay_token}?gracias=1`);
    const email = (pay.checkout as { customer?: { email?: string } } | null)?.customer?.email;
    return (
      <Box>
        <ClearCart />
        {/* Pago sin pedido con link de seguimiento (raro): igual cuenta como compra. */}
        <PurchaseEvent transactionId={order ? orderNo(order.number) : String(pay.id)} value={Number(pay.amount)} shipping={0} items={[]} />
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-2xl text-emerald-700">✓</div>
        <h1 className="mt-3 font-serif text-2xl font-bold">¡Gracias por tu compra!</h1>
        {order && <p className="mt-1 text-lg">Pedido <strong>#{orderNo(order.number)}</strong> · {money(pay.amount)}</p>}
        <p className="mt-3 text-gris">
          {email ? <>Te enviamos la factura a <strong>{email}</strong>. </> : null}
          {order?.delivery_method === "delivery" ? "Te escribimos para coordinar el delivery." : order?.pickup_point ? `Te avisamos cuando esté listo para retirar en ${order.pickup_point}.` : "Te avisamos cuando esté listo."}
        </p>
        <Link href="/" className="shop-btn-outline mt-6">Seguir viendo</Link>
      </Box>
    );
  }

  if (pay.status === "rechazado") {
    return (
      <Box>
        <h1 className="font-serif text-2xl font-bold">El pago no se completó</h1>
        <p className="mt-2 text-gris">{rejectionMessage(pay.rejection_reason)}</p>
        <p className="mt-2 text-sm text-gris">No se hizo ningún cobro y tu carrito sigue guardado.</p>
        <Link href="/tienda/checkout" className="shop-btn mt-6">Intentar de nuevo</Link>
      </Box>
    );
  }

  return (
    <Box>
      <h1 className="font-serif text-2xl font-bold">Estamos confirmando tu pago…</h1>
      <p className="mt-2 text-gris">Puede tardar un minuto. Recarga esta página en un momento. Si ya te cobraron, tu pedido está seguro.</p>
      <a href={`/tienda/gracias?p=${p}`} className="shop-btn mt-6">Revisar de nuevo</a>
    </Box>
  );
}
