import type { Metadata } from "next";
import { variantLabel } from "@/lib/variants";
import Link from "next/link";
import { headers } from "next/headers";
import { createAdminClient } from "@/lib/supabase/admin";
import { money, orderNo, shortDate } from "@/lib/format";
import { siteOrigin } from "@/lib/site";
import { isPiece, loadTracking, orderStage, piecesTotal, stageIndex, stageSince, type TrackOrder } from "@/lib/tracking";
import { ShopImage } from "../../ShopImage";
import { ClearCart } from "../../gracias/ClearCart";
import { ThreadTracker, type TrackStep } from "../ThreadTracker";
import { AutoRefresh } from "../AutoRefresh";
import { CopyLink } from "../CopyLink";
import { PurchaseEvent } from "@/components/PurchaseEvent";
import { manualMethodOf } from "@/lib/pay-methods";
import { payInfo } from "@/lib/pay-info";
import { PayInstructions } from "../PayInstructions";

export const metadata: Metadata = { title: "Tu pedido · entrehilos", robots: { index: false, follow: false } };

const IG = process.env.NEXT_PUBLIC_INSTAGRAM ?? "entrehilos.pa";
const WA = process.env.NEXT_PUBLIC_WHATSAPP;

const when = (iso: string) =>
  new Date(iso).toLocaleDateString("es-PA", { weekday: "short", day: "numeric", month: "short", timeZone: "America/Panama" });

/**
 * Pasos del hilo. Yappy/ACH llevan un paso extra, "pago confirmado", entre recibido y en bordado:
 * `manual` corre las etapas de producción un lugar.
 */
function steps(o: TrackOrder, current: number, manual: boolean, paid: boolean): TrackStep[] {
  const pickup = o.delivery_method === "pickup";
  const where = o.pickup_point ? `en ${o.pickup_point}` : "";
  const off = manual ? 1 : 0;
  const date = (i: number) => (i === 0 ? when(o.created_at) : i === current ? when(stageSince(o, Math.max(1, i - off))) : null);
  const payStep: TrackStep[] = manual
    ? [{ title: "pago confirmado", text: paid ? "¡Listo! Confirmamos tu pago." : "Apenas confirmemos tu pago, tu pedido entra al taller.", date: date(1) }]
    : [];
  const rest = [
    { title: "recibido", text: manual ? "Recibimos tu pedido." : paid ? "Tu pago está confirmado y tu pedido entró a la fila." : "Recibimos tu pedido.", date: date(0) },
    ...payStep,
    { title: "en bordado", text: "Lo estamos bordando a mano, bead by bead.", date: date(1 + off) },
    { title: "listo para empacar", text: "Ya está bordado. Lo estamos planchando y preparando con cariño.", date: date(2 + off) },
    { title: "empacado", text: pickup ? `Empacado y listo. Te esperamos ${where}.`.replace(" .", ".") : "Empacado y listo. Te escribimos para el delivery.", date: date(3 + off) },
    { title: "entregado", text: "¡Ya es tuyo! ¡Gracias por apoyarnos!", date: date(4 + off) },
  ];
  return rest;
}

const HEADLINE = [
  "recibimos tu pedido",
  "lo estamos bordando a mano",
  "lo estamos preparando para ti",
  "tu pedido está empacado",
  "tu pedido ya es tuyo",
];

function NotFound() {
  return (
    <main className="mx-auto max-w-md px-4 py-16 text-center">
      <h1 className="font-serif text-3xl font-bold lowercase italic">no encontramos este pedido</h1>
      <p className="mt-3 text-gris">Revisa el link, o búscalo con tu número de pedido y el correo de la compra.</p>
      <Link href="/pedido" className="shop-btn mt-8">Buscar mi pedido</Link>
    </main>
  );
}

/** Seguimiento del pedido: link privado /pedido/<token> (llega aquí después de pagar y en el correo). */
export default async function TrackPage({ params, searchParams }: PageProps<"/tienda/pedido/[token]">) {
  const { token } = await params;
  const { gracias } = await searchParams;
  const admin = createAdminClient();
  const o = admin ? await loadTracking(admin, token) : null;
  if (!o) return <NotFound />;

  const paid = o.payment_status === "pagado" || o.payment_status === "cortesia";
  // Yappy/ACH de la tienda: hay un paso de "pago confirmado" y, mientras falta, los datos para pagar.
  const manual = manualMethodOf(o);
  const stage = orderStage(o);
  const current = manual ? (paid ? stage + 1 : 0) : stage;
  const last = manual ? 5 : 4;
  const done = current === last;
  const waiting = !!manual && !paid;
  const info = waiting && manual ? payInfo(manual) : null;
  const pieces = o.order_items.filter(isPiece);
  const delivery = o.order_items.filter((i) => !isPiece(i)).reduce((s, i) => s + Number(i.unit_price) * i.qty, 0);
  const total = piecesTotal(o);
  const balance = paid ? 0 : Math.max(0, Math.round((total - Number(o.amount_paid)) * 100) / 100);
  const first = o.customers?.name.split(" ")[0] ?? "";
  const url = `${siteOrigin(await headers())}/pedido/${o.pay_token}`;
  const justPaid = gracias === "1";
  const contact = WA ? `https://wa.me/${WA}?text=${encodeURIComponent(`Hola! Tengo una pregunta sobre mi pedido #${orderNo(o.number)}`)}` : `https://instagram.com/${IG}`;

  return (
    <main className="pb-16">
      <AutoRefresh every={60} />
      {justPaid && <ClearCart />}
      {/* Compra pagada desde la tienda: conversión para Google Analytics / Ads (una vez por pedido). */}
      {justPaid && (o.payment_status === "pagado" || waiting) && (
        <PurchaseEvent
          transactionId={orderNo(o.number)}
          value={Math.round((total - delivery) * 100) / 100}
          shipping={delivery}
          items={pieces.map((i) => ({ id: i.product_id ?? i.products?.name ?? "pieza", name: i.products?.name ?? "pieza", price: Number(i.unit_price), qty: i.qty, variant: i.size }))}
        />
      )}

      {/* encabezado */}
      <section className="relative overflow-hidden bg-fucsia px-4 pb-14 pt-10 text-white md:px-8 md:pb-20 md:pt-14">
        <svg viewBox="0 0 1200 120" preserveAspectRatio="none" className="pointer-events-none absolute inset-x-0 bottom-0 h-16 w-full opacity-30" aria-hidden>
          <path d="M0 80 C 150 20, 300 120, 450 70 S 750 10, 900 60 S 1100 110, 1200 50" fill="none" stroke="#cdd629" strokeWidth="3" strokeDasharray="1 12" strokeLinecap="round" />
        </svg>
        <div className="eh-rise mx-auto max-w-5xl">
          {justPaid && !waiting && (
            <p className="mb-4 inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-sm">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-lima text-xs text-tinta">✓</span>
              Pago confirmado{paid ? ` · ${money(total)}` : ""}
            </p>
          )}
          <p className="text-[11px] font-semibold uppercase tracking-[0.3em] text-white/80">Pedido #{orderNo(o.number)}</p>
          <h1 className="mt-2 font-serif text-4xl font-bold lowercase italic leading-tight md:text-6xl">
            {justPaid ? (waiting ? "¡recibimos tu pedido!" : "¡gracias por tu compra!") : waiting ? "falta tu pago" : HEADLINE[manual ? Math.max(0, current - 1) : current]}
          </h1>
          <p className="mt-3 font-hand text-xl text-lima">
            {first ? `hola ${first.toLowerCase()} ✿ ` : ""}
            {waiting
              ? "solo falta tu pago para empezar a bordar"
              : justPaid
              ? o.customers?.email ? `te enviamos la factura a ${o.customers.email}` : "aquí puedes ver cómo va tu pedido"
              : done ? "esperamos que lo disfrutes mucho" : "aquí puedes ver cómo va tu pedido"}
          </p>
        </div>
      </section>

      {/* Yappy/ACH sin confirmar: los datos para pagar, arribita y separados del resto */}
      {info && (
        <section className="relative z-10 mx-auto -mt-8 max-w-5xl px-4 md:-mt-10 md:px-8">
          <div className="eh-rise" style={{ animationDelay: ".05s" }}>
            <PayInstructions method={info.method} title={info.title} rows={info.rows} amount={money(total)} number={orderNo(o.number)} instagram={IG} whatsapp={WA ?? null} />
          </div>
        </section>
      )}

      {/* el hilo */}
      <section className={`mx-auto max-w-5xl px-4 md:px-8 ${info ? "mt-8" : "-mt-8 md:-mt-10"}`}>
        <div className="eh-rise bg-white px-4 py-8 shadow-sm ring-1 ring-black/5 md:px-10 md:py-12" style={{ animationDelay: ".1s" }}>
          <ThreadTracker steps={steps(o, current, !!manual, paid)} current={current} done={done} />
        </div>
      </section>

      {/* detalles */}
      <section className="mx-auto mt-8 grid max-w-5xl gap-6 px-4 md:grid-cols-[1.4fr_1fr] md:px-8">
        <div className="eh-rise min-w-0 bg-white p-6 ring-1 ring-black/5" style={{ animationDelay: ".2s" }}>
          <h2 className="text-[11px] font-semibold uppercase tracking-[0.25em] text-gris">Tus piezas</h2>
          <ul className="mt-4 divide-y divide-black/5">
            {pieces.map((i, k) => {
              const s = stageIndex(i.stage);
              return (
                <li key={k} className="flex items-center gap-4 py-3">
                  <div className="relative h-16 w-14 shrink-0 overflow-hidden bg-crema">
                    {i.products?.image_url ? <ShopImage src={i.products.image_url} alt={i.products.name} sizes="56px" /> : <span className="flex h-full items-center justify-center text-fucsia">✿</span>}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-medium lowercase">{i.products?.name ?? "Pieza"}{i.qty > 1 ? ` × ${i.qty}` : ""}</p>
                    <p className="truncate text-sm lowercase text-gris">{[i.size && `${variantLabel(i.size)} ${i.size}`, i.design].filter(Boolean).join(" · ")}</p>
                  </div>
                  <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ${s === 4 ? "bg-lima text-tinta" : s >= 1 ? "bg-fucsia-50 text-fucsia-700" : "bg-black/5 text-gris"}`}>
                    {["Recibida", "En bordado", "Lista para empacar", "Empacada", "Entregada"][s]}
                  </span>
                </li>
              );
            })}
          </ul>
          <div className="mt-4 space-y-1 border-t border-black/10 pt-4 text-sm">
            {delivery > 0 && <p className="flex justify-between text-gris"><span>Delivery</span><span>{money(delivery)}</span></p>}
            <p className="flex justify-between font-medium"><span>Total</span><span>{money(total)}</span></p>
          </div>
        </div>

        <div className="min-w-0 space-y-6">
          <div className="eh-rise space-y-4 bg-white p-6 text-sm ring-1 ring-black/5" style={{ animationDelay: ".3s" }}>
            <div>
              <h2 className="text-[11px] font-semibold uppercase tracking-[0.25em] text-gris">Entrega</h2>
              <p className="mt-1 text-base">{o.delivery_method === "delivery" ? "Delivery a tu dirección" : o.pickup_point ? `Retiro en ${o.pickup_point}` : "Retiro, te avisamos dónde"}</p>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <h2 className="text-[11px] font-semibold uppercase tracking-[0.25em] text-gris">Pedido</h2>
                <p className="mt-1 text-base">{shortDate(o.order_date)}</p>
              </div>
              {o.due_date && !done && (
                <div>
                  <h2 className="text-[11px] font-semibold uppercase tracking-[0.25em] text-gris">Estimado</h2>
                  <p className="mt-1 text-base">{shortDate(o.due_date)}</p>
                </div>
              )}
            </div>
            <div>
              <h2 className="text-[11px] font-semibold uppercase tracking-[0.25em] text-gris">Pago</h2>
              {paid ? (
                <p className="mt-1 inline-block rounded-full bg-lima px-3 py-0.5 text-base text-tinta">✓ Pagado{manual ? ` · ${manual === "yappy" ? "yappy" : "transferencia"}` : ""}</p>
              ) : waiting ? (
                <p className="mt-1 inline-block rounded-full bg-fucsia-50 px-3 py-0.5 text-base text-fucsia-700">⏳ Por confirmar · {manual === "yappy" ? "yappy" : "transferencia"}</p>
              ) : (
                <>
                  <p className="mt-1 text-base">Falta {money(balance)}</p>
                  <Link href={`/pagar/${o.pay_token}`} className="shop-btn mt-3">Pagar con tarjeta</Link>
                </>
              )}
            </div>
          </div>

          <div className="eh-rise space-y-3" style={{ animationDelay: ".4s" }}>
            <CopyLink url={url} />
            <a href={contact} target="_blank" rel="noreferrer" className="block text-center text-sm text-gris underline-offset-4 hover:text-fucsia hover:underline">
              ¿Preguntas? Escríbenos por {WA ? "WhatsApp" : `Instagram @${IG}`}
            </a>
            <Link href="/" className="block text-center text-sm text-gris underline-offset-4 hover:text-fucsia hover:underline">Seguir viendo la tienda</Link>
          </div>
        </div>
      </section>
    </main>
  );
}
