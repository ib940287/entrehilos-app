import type { Metadata } from "next";
import { createAdminClient } from "@/lib/supabase/admin";
import { cuboConfigured, rejectionMessage } from "@/lib/cubo";
import { money, orderNo } from "@/lib/format";
import { PAY_SELECT, payBalance, payTotal, pieceName, settlePayment, settlePendingForOrder, type PayOrder, type PaymentRow } from "@/lib/payments";
import { startPayment } from "../actions";
import { PayButton } from "../PayButton";
import { GoogleTag } from "@/components/GoogleTag";

export const metadata: Metadata = {
  title: "entrehilos · Pagar pedido",
  robots: { index: false, follow: false },
};

const IG = process.env.NEXT_PUBLIC_INSTAGRAM ?? "entrehilos.pa";
const WA = process.env.NEXT_PUBLIC_WHATSAPP;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-crema">
      <GoogleTag />
      <header className="bg-fucsia px-4 pb-8 pt-7 text-center text-white">
        <div className="text-5xl">
          <span className="font-serif font-bold">entre</span><span className="font-serif italic font-bold text-lima">hilos</span>
        </div>
        <p className="mt-2 font-hand text-lg">bordado a mano en Panamá</p>
      </header>
      <main className="mx-auto max-w-md px-4 py-8">{children}</main>
    </div>
  );
}

function Message({ title, text }: { title: string; text: React.ReactNode }) {
  return (
    <Shell>
      <div className="rounded-3xl bg-white p-6 text-center ring-1 ring-black/5">
        <h1 className="font-serif text-2xl font-bold">{title}</h1>
        <p className="mt-2 text-gris">{text}</p>
      </div>
    </Shell>
  );
}

/** Link de pago que se le comparte a la clienta (por WhatsApp o Instagram). No necesita login. */
export default async function PagarPage({ params, searchParams }: PageProps<"/pagar/[token]">) {
  const { token } = await params;
  const { volvio, error } = await searchParams;
  const admin = createAdminClient();
  const contact = WA ? <a className="text-fucsia underline" href={`https://wa.me/${WA}`}>WhatsApp</a> : <a className="text-fucsia underline" href={`https://instagram.com/${IG}`}>@{IG}</a>;

  if (!UUID.test(token)) return <Message title="Link no válido" text={<>Revisa el link o escríbenos por {contact}.</>} />;
  if (!admin) return <Message title="Pagos en línea no disponibles" text={<>Todavía no tenemos activado el pago con tarjeta. Escríbenos por {contact}.</>} />;

  const load = async () => (await admin.from("orders").select(PAY_SELECT).eq("pay_token", token).maybeSingle()).data as unknown as PayOrder | null;
  let o = await load();
  if (!o || o.for_stock) return <Message title="No encontramos este pedido" text={<>Revisa el link o escríbenos por {contact}.</>} />;

  // Al volver de Cubo, confirmamos el pago directamente con Cubo (sin esperar el aviso).
  let result: string | null = null;
  let reason: string | null = null;
  if (cuboConfigured()) {
    try {
      if (typeof volvio === "string" && UUID.test(volvio)) {
        const { data: p } = await admin.from("payments").select("*").eq("id", volvio).eq("order_id", o.id).maybeSingle();
        if (p) {
          result = await settlePayment(admin, p as PaymentRow);
          if (result === "rechazado") reason = (await admin.from("payments").select("rejection_reason").eq("id", p.id).maybeSingle()).data?.rejection_reason ?? null;
        }
      } else {
        await settlePendingForOrder(admin, o.id);
      }
    } catch (e) {
      console.error("[cubo] confirmar al volver", e);
    }
    o = (await load()) ?? o;
  }

  const total = payTotal(o);
  const balance = payBalance(o);
  const first = o.customers?.name.split(" ")[0];
  const paid = o.payment_status === "pagado" || o.payment_status === "cortesia" || balance <= 0;

  return (
    <Shell>
      <div className="rounded-3xl bg-white p-6 ring-1 ring-black/5">
        <p className="text-sm text-gris">{first ? `Hola ${first} ✿` : "Hola ✿"}</p>
        <h1 className="font-serif text-2xl font-bold">Pedido #{orderNo(o.number)}</h1>

        <ul className="mt-4 divide-y divide-black/5">
          {o.order_items.map((i, k) => (
            <li key={k} className="flex items-start justify-between gap-3 py-2 text-sm">
              <span>{i.qty > 1 && <strong>{i.qty} × </strong>}{pieceName(i)}</span>
              <span className="whitespace-nowrap">{money(Number(i.unit_price) * i.qty)}</span>
            </li>
          ))}
        </ul>
        <div className="mt-2 flex justify-between border-t border-black/10 pt-3 font-bold">
          <span>Total</span><span>{money(total)}</span>
        </div>
        {!paid && Number(o.amount_paid) > 0 && (
          <>
            <div className="mt-1 flex justify-between text-sm text-gris"><span>Ya pagaste</span><span>−{money(o.amount_paid)}</span></div>
            <div className="mt-1 flex justify-between font-bold text-fucsia"><span>Falta</span><span>{money(balance)}</span></div>
          </>
        )}

        {paid ? (
          <div className="mt-6 rounded-2xl bg-emerald-50 p-4 text-center text-emerald-800">
            <div className="text-2xl">✓</div>
            <p className="font-semibold">¡Pago recibido, gracias!</p>
            <p className="mt-1 text-sm">Tu pedido ya está en manos de nuestras artesanas. {o.customers?.email ? "Te enviamos la factura por correo." : ""}</p>
          </div>
        ) : (
          <div className="mt-6 space-y-3">
            {result === "rechazado" && <p className="rounded-2xl bg-red-50 p-3 text-sm text-red-700">El pago no se completó. {rejectionMessage(reason)}</p>}
            {result === "pendiente" && <p className="rounded-2xl bg-amber-50 p-3 text-sm text-amber-800">Todavía no vemos tu pago. Si ya pagaste, recarga esta página en un minuto.</p>}
            {error === "cubo" && <p className="rounded-2xl bg-red-50 p-3 text-sm text-red-700">El sistema de pagos no respondió. Intenta de nuevo en un momento.</p>}
            {cuboConfigured() ? (
              <form action={startPayment.bind(null, token)}>
                <PayButton label={`Pagar ${money(balance)} con tarjeta`} />
              </form>
            ) : (
              <p className="rounded-2xl bg-black/[.03] p-3 text-center text-sm text-gris">El pago con tarjeta todavía no está activo. Escríbenos por {contact} para pagar.</p>
            )}
            <p className="text-center text-xs text-gris">Pago seguro con CuboPago. entrehilos nunca ve los datos de tu tarjeta.</p>
          </div>
        )}
      </div>
      <p className="mt-6 text-center text-sm text-gris">¿Dudas? Escríbenos por {contact}.</p>
    </Shell>
  );
}
