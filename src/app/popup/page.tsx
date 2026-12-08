import Link from "next/link";
import { headers } from "next/headers";
import QRCode from "qrcode";
import { createClient } from "@/lib/supabase/server";
import { dateRange, money, todayISO } from "@/lib/format";
import { ActionForm } from "@/components/ActionForm";
import { PopupPOS, type PosProduct } from "@/components/PopupPOS";
import { createPopup } from "./actions";

const IG = process.env.NEXT_PUBLIC_INSTAGRAM ?? "entrehilos.pa";

export default async function PopupPage() {
  const supabase = await createClient();
  const { data: active } = await supabase
    .from("popups")
    .select("id, name, location, drop_id")
    .eq("status", "activo")
    .order("date", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!active) return <Setup />;

  const [{ data: products }, { data: team }] = await Promise.all([
    supabase.from("products").select("id, name, price, sizes, stock, image_url, kind, drop_id").eq("active", true).order("name"),
    supabase.from("team_members").select("name").eq("active", true).order("name"),
  ]);
  const list: PosProduct[] = (products ?? [])
    .map((p) => ({ ...p, price: Number(p.price), sizes: p.sizes ?? [], featured: !!active.drop_id && p.drop_id === active.drop_id }))
    // Primero las piezas del drop del evento, luego las que hay en stock, al final las agotadas
    .sort((a, b) => Number(b.featured) - Number(a.featured) || Number(a.stock === 0) - Number(b.stock === 0));

  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? "https";
  const qrSvg = host
    ? await QRCode.toString(`${proto}://${host}/tienda`, { type: "svg", margin: 0, color: { dark: "#2b2d42", light: "#ffffff" } })
    : null;

  return (
    <PopupPOS
      popup={active}
      products={list}
      payers={["EntreHilos", ...(team ?? []).map((t) => t.name)]}
      instagram={IG}
      qrSvg={qrSvg}
    />
  );
}

async function Setup() {
  const supabase = await createClient();
  const [{ data: drops }, { data: past }] = await Promise.all([
    supabase.from("drops").select("id, name").order("created_at", { ascending: false }),
    supabase.from("popups").select("id, name, location, date, end_date, orders(amount_paid)").order("date", { ascending: false }).limit(12),
  ]);
  return (
    <div>
      <header className="bg-fucsia px-4 pb-10 pt-6 text-center text-white">
        <div className="flex justify-end">
          <Link href="/" className="rounded-full bg-white/15 px-3 py-1.5 text-xs hover:bg-white/25">← Volver</Link>
        </div>
        <div className="mt-2 text-5xl md:text-7xl">
          <span className="font-serif font-bold">pop</span>
          <span className="font-serif font-bold italic text-lima">-up</span>
        </div>
        <p className="mt-2 font-hand text-lg">abre un evento para vender en persona</p>
      </header>
      <main className="mx-auto max-w-xl px-4 py-8">
        <ActionForm action={createPopup} success="¡Pop-up abierto! ✿" className="card grid gap-3 p-5">
          <h2 className="font-serif text-xl font-bold">Nuevo pop-up</h2>
          <div><label className="label">Nombre</label><input name="name" required placeholder="ej. Mercadito Navideño" className="input" /></div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div><label className="label">Desde</label><input name="date" type="date" required defaultValue={todayISO()} className="input" /></div>
            <div><label className="label">Hasta (si dura varios días)</label><input name="end_date" type="date" className="input" /></div>
          </div>
          <div><label className="label">Lugar</label><input name="location" placeholder="ej. Casco Viejo" className="input" /></div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label">Drop</label>
              <select name="drop_id" className="input">
                <option value="">—</option>
                {drops?.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
            </div>
            <div><label className="label">Efectivo para cambio</label><input name="cash_start" inputMode="decimal" placeholder="$0" className="input" /></div>
          </div>
          <button className="btn-primary mt-1">Abrir pop-up</button>
        </ActionForm>

        {past && past.length > 0 && (
          <section className="mt-8">
            <h2 className="h2 mb-3">Pop-ups anteriores</h2>
            <div className="card divide-y divide-black/5">
              {past.map((p) => {
                const sold = (p.orders as { amount_paid: number }[]).reduce((s, o) => s + Number(o.amount_paid), 0);
                return (
                  <Link key={p.id} href={`/popup/${p.id}`} className="flex items-center justify-between p-4 hover:bg-black/[.02]">
                    <div>
                      <div className="font-medium">{p.name}</div>
                      <div className="text-xs text-gris">{dateRange(p.date, p.end_date)}{p.location ? ` · ${p.location}` : ""}</div>
                    </div>
                    <span className="font-semibold tabular-nums">{money(sold, 0)}</span>
                  </Link>
                );
              })}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
