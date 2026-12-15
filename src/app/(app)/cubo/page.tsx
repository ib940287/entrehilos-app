import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { todayISO, shortDate, orderNo } from "@/lib/format";
import { cash } from "@/lib/cash";
import { Empty, PageHeader, Stat } from "@/components/ui";
import { ActionForm } from "@/components/ActionForm";
import { cuboTransactions, loadFees } from "@/lib/cubo-fees";
import { saveFees, setInternational } from "./actions";

const MONTHS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const monthLabel = (m: string) => { const [y, mm] = m.split("-").map(Number); return `${MONTHS[mm - 1]} ${y}`; };

/** Ventas cobradas con Cubo, su comisión y cuánto debe depositar Cubo (para comparar con el depósito real). */
export default async function CuboPage({ searchParams }: PageProps<"/cubo">) {
  const sp = await searchParams;
  const month = typeof sp.mes === "string" && /^\d{4}-\d{2}$/.test(sp.mes) ? sp.mes : todayISO().slice(0, 7);
  const [y, m] = month.split("-").map(Number);
  const from = `${month}-01`;
  const to = new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 10);

  const supabase = await createClient();
  const fees = await loadFees(supabase);
  const txs = await cuboTransactions(supabase, from, to, fees);
  const sum = (k: "gross" | "fee" | "net", list = txs) => Math.round(list.reduce((s, t) => s + t[k], 0) * 100) / 100;
  const pos = txs.filter((t) => t.kind === "pos");
  const link = txs.filter((t) => t.kind === "link");
  const months = Array.from({ length: 6 }, (_, i) => {
    const t = new Date(); t.setUTCDate(1); t.setUTCMonth(t.getUTCMonth() - i);
    return t.toISOString().slice(0, 7);
  });

  return (
    <div>
      <PageHeader
        title="CuboPago"
        subtitle="lo que se cobró con tarjeta, la comisión y cuánto debe depositar Cubo"
        action={
          <div className="flex flex-wrap gap-1">
            {months.map((mm) => (
              <Link key={mm} href={`/cubo?mes=${mm}`} className={`chip ${mm === month ? "bg-fucsia text-white ring-fucsia" : "bg-white ring-black/10"}`}>{monthLabel(mm)}</Link>
            ))}
          </div>
        }
      />

      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label="Cobrado con tarjeta" value={cash(sum("gross"))} hint={`${txs.length} ${txs.length === 1 ? "transacción" : "transacciones"} en ${monthLabel(month)}`} />
        <Stat label="Comisión Cubo" value={cash(sum("fee"))} hint={sum("gross") ? `${((sum("fee") / sum("gross")) * 100).toFixed(2)}% del total` : undefined} tone="lavanda" />
        <Stat label="Debe depositar Cubo" value={cash(sum("net"))} hint="compáralo con lo que llegó al banco" tone="fucsia" />
      </div>

      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <div className="card p-4 text-sm">
          <div className="label">POS (en persona)</div>
          <div className="flex justify-between"><span>{pos.length} ventas · {cash(sum("gross", pos))}</span><span>comisión {cash(sum("fee", pos))} · neto <strong>{cash(sum("net", pos))}</strong></span></div>
        </div>
        <div className="card p-4 text-sm">
          <div className="label">Link de pago / tienda</div>
          <div className="flex justify-between"><span>{link.length} pagos · {cash(sum("gross", link))}</span><span>comisión {cash(sum("fee", link))} · neto <strong>{cash(sum("net", link))}</strong></span></div>
        </div>
      </div>

      <section className="card mt-6 p-5">
        <h2 className="h2 mb-3">Transacciones</h2>
        {txs.length === 0 ? (
          <Empty>No hay ventas cobradas con Cubo en {monthLabel(month)}. Las ventas del pop-up y del ＋ con &quot;Tarjeta (POS)&quot; o &quot;Tarjeta (Link)&quot; y los pagos de la tienda aparecen aquí.</Empty>
        ) : (
          <div className="overflow-x-auto">
            <table className="table">
              <thead>
                <tr><th>Fecha</th><th>Pedido</th><th>Tipo</th><th>Tarjeta</th><th className="text-right">Cobrado</th><th className="text-right">Comisión</th><th className="text-right">Neto</th></tr>
              </thead>
              <tbody>
                {txs.map((t) => (
                  <tr key={t.key}>
                    <td className="whitespace-nowrap">{shortDate(t.date)}</td>
                    <td>{t.orderId ? <Link className="underline" href={`/pedidos/${t.orderId}`}>#{orderNo(t.number)}</Link> : "—"} <span className="text-gris">{t.customer ?? ""}</span>{t.reference && <div className="text-xs text-gris">ref {t.reference}</div>}</td>
                    <td>{t.kind === "pos" ? "POS" : "Link"}</td>
                    <td>
                      {t.orderId ? (
                        <ActionForm action={setInternational.bind(null, t.orderId, !t.international)} success={t.international ? "Marcada como local" : "Marcada como internacional"}>
                          <button className={`chip ${t.international ? "bg-amber-50 text-amber-800 ring-amber-200" : "bg-white ring-black/10 text-gris"}`} title="Toca para cambiar">
                            {t.international ? "Internacional" : "Local"}
                          </button>
                        </ActionForm>
                      ) : t.international ? "Internacional" : "Local"}
                    </td>
                    <td className="text-right tabular-nums">{cash(t.gross)}</td>
                    <td className="text-right tabular-nums text-gris">−{cash(t.fee)}</td>
                    <td className="text-right font-medium tabular-nums">{cash(t.net)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="font-bold"><td colSpan={4}>Total</td><td className="text-right">{cash(sum("gross"))}</td><td className="text-right">−{cash(sum("fee"))}</td><td className="text-right">{cash(sum("net"))}</td></tr>
              </tfoot>
            </table>
          </div>
        )}
        <p className="mt-3 text-xs text-gris">Si una tarjeta era extranjera, toca &quot;Local&quot; para marcarla como internacional: suma {fees.intl_pct}% a su comisión (más ITBMS).</p>
      </section>

      <details className="card mt-6 p-5">
        <summary className="cursor-pointer font-medium">Tarifas de Cubo</summary>
        <ActionForm action={saveFees} success="Tarifas guardadas" className="mt-4 grid gap-3 sm:grid-cols-3">
          <div><label className="label">% comisión</label><input name="pct" inputMode="decimal" defaultValue={fees.pct} className="input" /></div>
          <div><label className="label">% extra internacional</label><input name="intl_pct" inputMode="decimal" defaultValue={fees.intl_pct} className="input" /></div>
          <div><label className="label">% ITBMS sobre la comisión</label><input name="itbms_pct" inputMode="decimal" defaultValue={fees.itbms_pct} className="input" /></div>
          <div><label className="label">Fee transacción POS ($)</label><input name="pos_fee" inputMode="decimal" defaultValue={fees.pos_fee} className="input" /></div>
          <div><label className="label">Fee transacción link ($)</label><input name="link_fee" inputMode="decimal" defaultValue={fees.link_fee} className="input" /></div>
          <div><label className="label">3D Secure, solo link ($)</label><input name="threeds_fee" inputMode="decimal" defaultValue={fees.threeds_fee} className="input" /></div>
          <p className="text-xs text-gris sm:col-span-2">Retención = monto × % comisión (+ % internacional si aplica) + ITBMS sobre esas comisiones + fee de transacción + 3D Secure si es link. Ej.: $93 local por link = 3.67 + 0.26 + 0.15 + 0.20 = $4.28, neto $88.72.</p>
          <button className="btn-primary">Guardar tarifas</button>
        </ActionForm>
      </details>
    </div>
  );
}
