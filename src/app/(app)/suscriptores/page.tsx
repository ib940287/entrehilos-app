import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { shortDate, todayISO } from "@/lib/format";
import { Empty, PageHeader, Stat } from "@/components/ui";
import { ActionForm } from "@/components/ActionForm";
import { deleteSubscriber } from "./actions";

export const metadata = { title: "Correos" };

export default async function SuscriptoresPage({ searchParams }: PageProps<"/suscriptores">) {
  const { q } = await searchParams;
  const supabase = await createClient();
  let query = supabase.from("subscribers").select("id, email, phone, discount_code, code_used_at, code_order_id, created_at").order("created_at", { ascending: false });
  if (typeof q === "string" && q) query = query.ilike("email", `%${q}%`);
  const { data } = await query;
  const rows = data ?? [];
  const used = rows.filter((r) => r.code_used_at).length;
  const weekAgo = new Date(Date.parse(todayISO()) - 7 * 864e5).toISOString();
  const thisWeek = rows.filter((r) => r.created_at >= weekAgo).length;

  return (
    <div>
      <PageHeader title="Correos" subtitle="quienes dejaron su correo en la tienda por el 10%" />
      <div className="mb-4 grid grid-cols-3 gap-3">
        <Stat label="Correos" value={String(rows.length)} />
        <Stat label="Últimos 7 días" value={String(thisWeek)} />
        <Stat label="Usaron su 10%" value={String(used)} hint={rows.length ? `${Math.round((used / rows.length) * 100)}% compró` : undefined} />
      </div>
      <div className="mb-4 flex flex-wrap gap-2">
        <form className="flex flex-1 gap-2">
          <input name="q" defaultValue={q as string} placeholder="Buscar correo" className="input max-w-xs" />
          <button className="btn-secondary">Buscar</button>
        </form>
        <a href="/suscriptores/csv" className="btn-primary">Exportar CSV</a>
      </div>
      {rows.length === 0 ? <Empty>Todavía nadie ha dejado su correo. El pop-up sale en la tienda a quien no lo ha dejado.</Empty> : (
        <div className="card overflow-x-auto">
          <table className="table">
            <thead><tr><th>Correo</th><th>Teléfono</th><th>Código 10%</th><th>Fecha</th><th /></tr></thead>
            <tbody>
              {rows.map((s) => (
                <tr key={s.id}>
                  <td className="font-medium">{s.email}</td>
                  <td className="text-gris">{s.phone ? <a href={`https://wa.me/${s.phone.replace(/\D/g, "")}`} target="_blank" rel="noreferrer">{s.phone}</a> : "—"}</td>
                  <td>
                    <span className="font-mono text-xs">{s.discount_code}</span>{" "}
                    {s.code_used_at
                      ? s.code_order_id
                        ? <Link href={`/pedidos/${s.code_order_id}`} className="chip bg-lima-50 text-lima-700 ring-lima/40">usado · ver pedido</Link>
                        : <span className="chip bg-lima-50 text-lima-700 ring-lima/40">usado</span>
                      : <span className="chip bg-black/5 text-gris ring-black/10">sin usar</span>}
                  </td>
                  <td className="whitespace-nowrap">{shortDate(s.created_at)}</td>
                  <td className="text-right">
                    <ActionForm action={deleteSubscriber.bind(null, s.id)} success="Correo borrado" confirm={`¿Borrar ${s.email} de la lista?`}>
                      <button className="text-xs text-gris hover:text-red-600">Borrar</button>
                    </ActionForm>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
