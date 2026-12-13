import { createAdminClient } from "@/lib/supabase/admin";
import { cuboConfigured, logCubo } from "@/lib/cubo";
import { settlePayment, type PaymentRow } from "@/lib/payments";

/**
 * Aviso de CuboPago (se configura en Cubo Admin → Developers → Agregar Webhook).
 * El aviso no viene firmado: solo lo usamos para saber QUÉ pago revisar, y su estado real
 * se consulta directo a Cubo con nuestra llave antes de marcar nada.
 */
export async function POST(req: Request) {
  const admin = createAdminClient();
  if (!admin || !cuboConfigured()) return Response.json({ ok: false, error: "not configured" }, { status: 503 });

  let body: { identifier?: unknown; metadata?: { paymentId?: unknown; orderId?: unknown } | null } = {};
  try { body = await req.json(); } catch { return Response.json({ ok: false }, { status: 400 }); }
  await logCubo({ direction: "webhook", method: "POST", path: "/api/cubo/webhook", request: body, status: 200 });

  const paymentId = typeof body.metadata?.paymentId === "string" ? body.metadata.paymentId : null;
  const identifier = typeof body.identifier === "string" ? body.identifier : null;

  let payment: PaymentRow | null = null;
  if (paymentId && /^[0-9a-f-]{36}$/i.test(paymentId)) {
    payment = (await admin.from("payments").select("*").eq("id", paymentId).maybeSingle()).data as PaymentRow | null;
  }
  if (!payment && identifier) {
    payment = (await admin.from("payments").select("*").eq("payment_intent_token", identifier).maybeSingle()).data as PaymentRow | null;
  }
  if (!payment) return Response.json({ ok: true, ignored: true });

  try {
    const status = await settlePayment(admin, payment);
    return Response.json({ ok: true, status });
  } catch (e) {
    console.error("[cubo] webhook", e);
    // 500 para que Cubo reintente si su sistema lo hace
    return Response.json({ ok: false }, { status: 500 });
  }
}
