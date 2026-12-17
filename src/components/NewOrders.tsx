import Link from "next/link";
import { money } from "@/lib/format";
import { cash } from "@/lib/cash";

export type NewOrderRow = { id: string; name: string; number: string; channel: string | null; pieces: number; total: number; ago: string };

/** Anuncio de la portada del admin: pedidos que entraron en las últimas 24 horas. Siempre visible. */
export function NewOrders({ rows }: { rows: NewOrderRow[] }) {
  const has = rows.length > 0;
  return (
    <section className={`card overflow-hidden p-0 ${has ? "ring-2 ring-fucsia" : ""}`}>
      <div className={`flex items-center gap-3 px-5 py-4 ${has ? "bg-fucsia text-white" : ""}`}>
        <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-lg ${has ? "bg-white/20" : "bg-black/5"}`}>🛍️</span>
        <div className="min-w-0 flex-1">
          <p className="font-serif text-xl font-bold leading-tight">
            {has ? `${rows.length} ${rows.length === 1 ? "pedido nuevo" : "pedidos nuevos"}` : "Sin pedidos nuevos"}
          </p>
          <p className={`text-sm ${has ? "text-white/85" : "text-gris"}`}>
            en las últimas 24 horas{has && <> · {cash(rows.reduce((a, r) => a + r.total, 0), 0)}</>}
          </p>
        </div>
      </div>
      {has && (
        <ul className="divide-y divide-black/5">
          {rows.map((r) => (
            <li key={r.id}>
              <Link href={`/pedidos/${r.id}`} className="flex items-center gap-3 px-5 py-3 hover:bg-fucsia-50">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">
                    {r.name} <span className="text-gris">· #{r.number}</span>
                  </p>
                  <p className="truncate text-sm text-gris">
                    {[r.channel, `${r.pieces} ${r.pieces === 1 ? "pieza" : "piezas"}`, r.ago].filter(Boolean).join(" · ")}
                  </p>
                </div>
                <span className="shrink-0 font-semibold tabular-nums text-fucsia">{money(r.total)}</span>
                <span className="text-gris">›</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
