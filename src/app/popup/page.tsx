import Link from "next/link";
import { headers } from "next/headers";
import QRCode from "qrcode";
import { createClient } from "@/lib/supabase/server";
import { dateRange, todayISO } from "@/lib/format";
import { ActionForm } from "@/components/ActionForm";
import { PopupPOS, type PosProduct } from "@/components/PopupPOS";
import { createPopup } from "./actions";
import { WithNav } from "./WithNav";
import { cash } from "@/lib/cash";
import { PopupProductPicker } from "@/components/PopupProductPicker";
import { pickableProducts } from "@/lib/popup-products";

const IG = process.env.NEXT_PUBLIC_INSTAGRAM ?? "entrehilos.pa";

export default async function PopupPage() {
  const supabase = await createClient();
  const { data: active } = await supabase
    .from("popups")
    .select("id, name, location")
    .eq("status", "activo")
    .order("date", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!active) return <Setup />;

  const [{ data: chosen }, { data: team }] = await Promise.all([
    // Solo las piezas elegidas para este pop-up; las agotadas se quedan (con tag "Sold out")
    supabase
      .from("popup_products")
      .select("products(id, name, price, sizes, stock, image_url, kind, product_stock(size, qty))")
      .eq("popup_id", active.id),
    supabase.from("team_members").select("name").eq("active", true).order("name"),
  ]);
  type Row = {
    id: string; name: string; price: number; sizes: string[] | null; stock: number | null; image_url: string | null; kind: string;
    product_stock: { size: string; qty: number }[] | null;
  };
  const list: PosProduct[] = (chosen ?? [])
    .map((r) => r.products as unknown as Row | null)
    .filter((p): p is Row => !!p)
    .map(({ product_stock, ...p }) => ({
      ...p, price: Number(p.price), sizes: p.sizes ?? [], featured: false,
      // Colección: piezas por talla (custom no lleva stock)
      bySize: p.stock === null ? null : Object.fromEntries((product_stock ?? []).map((r) => [r.size, Number(r.qty)])),
    }))
    .sort((a, b) => a.name.localeCompare(b.name));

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
  const [{ data: past }, products] = await Promise.all([
    supabase.from("popups").select("id, name, location, date, end_date, orders(amount_paid)").order("date", { ascending: false }).limit(12),
    pickableProducts(supabase),
  ]);
  return (
    <WithNav>
      <header className="bg-fucsia px-4 pb-10 pt-6 text-center text-white">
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
          <div><label className="label">Efectivo para cambio</label><input name="cash_start" inputMode="decimal" placeholder="$0" className="input" /></div>
          <div>
            <label className="label">¿Qué productos llevas?</label>
            <PopupProductPicker products={products} emptyText="Primero agrega productos en el Catálogo." />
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
                    <span className="font-semibold tabular-nums">{cash(sold, 0)}</span>
                  </Link>
                );
              })}
            </div>
          </section>
        )}
      </main>
    </WithNav>
  );
}
