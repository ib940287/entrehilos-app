import { createClient } from "@/lib/supabase/server";
import { todayISO } from "@/lib/format";
import { LANDINGS } from "@/lib/landings";
import { slugify } from "@/lib/seo";
import { BarList, Empty, PageHeader, Stat, Tabs } from "@/components/ui";

export const metadata = { title: "Tráfico" };

const PERIODS = [
  { key: "hoy", label: "Hoy", days: 1 },
  { key: "7", label: "7 días", days: 7 },
  { key: "30", label: "30 días", days: 30 },
  { key: "90", label: "90 días", days: 90 },
];

type Stats = {
  visitors: number; sessions: number; views: number; clicks: number; live: number;
  by_day: { day: string; visitors: number; views: number }[];
  by_hour: { hour: number; views: number }[];
  pages: { path: string; views: number; visitors: number }[];
  sources: { source: string; sessions: number }[];
  devices: { device: string; sessions: number }[];
  countries: { country: string; sessions: number }[];
  landing: { path: string; sessions: number }[];
  click_list: { label: string; clicks: number; visitors: number }[];
};

const FIXED: Record<string, string> = {
  "/": "Inicio",
  "/clientas": "As seen on… (clientas)",
  "/pedido": "Sigue tu pedido",
  "/pedido/…": "Seguimiento de un pedido",
  "/tienda/carrito": "Carrito",
  "/tienda/checkout": "Checkout (datos y pago)",
  "/tienda/gracias": "Gracias (compra hecha)",
};
const COUNTRY: Record<string, string> = { PA: "Panamá", US: "Estados Unidos", CO: "Colombia", CR: "Costa Rica", VE: "Venezuela", MX: "México", ES: "España", "?": "Sin dato" };
const NUM = (n: number) => n.toLocaleString("es-PA");

export default async function TraficoPage({ searchParams }: PageProps<"/trafico">) {
  const sp = await searchParams;
  const period = PERIODS.find((p) => p.key === sp.p) ?? PERIODS[1];
  const today = todayISO();
  const startDay = new Date(Date.parse(today) - (period.days - 1) * 864e5).toISOString().slice(0, 10);
  const since = `${startDay}T00:00:00-05:00`;

  const supabase = await createClient();
  const [{ data, error }, { data: products }, { count: webOrders }] = await Promise.all([
    supabase.rpc("site_stats", { since }),
    supabase.from("products").select("name"),
    supabase.from("orders").select("id", { count: "exact", head: true }).eq("channel", "Tienda web").gte("created_at", since),
  ]);
  const s = data as Stats | null;

  // Nombres legibles: /tienda/<slug> → nombre de la pieza; /t-shirts-bordados → su sección.
  const names = new Map<string, string>(Object.entries(FIXED));
  for (const l of LANDINGS) names.set(`/${l.slug}`, l.h1);
  for (const p of products ?? []) names.set(`/tienda/${slugify(p.name)}`, p.name);
  const pageName = (path: string) => names.get(path) ?? path;
  const isProduct = (path: string) => path.startsWith("/tienda/") && !FIXED[path];

  const header = <PageHeader title="Tráfico de la tienda" subtitle="quiénes entran a shopentrehilos.com y qué tocan" />;
  const tabs = <Tabs current={period.key} tabs={PERIODS.map((p) => ({ key: p.key, label: p.label, href: `/trafico?p=${p.key}` }))} />;

  if (error || !s) {
    return (
      <div>
        {header}
        <Empty>No se pudo leer el tráfico{error ? `: ${error.message}` : ""}.</Empty>
      </div>
    );
  }

  const conv = s.visitors ? ((webOrders ?? 0) / s.visitors) * 100 : 0;
  const pagesPerVisit = s.sessions ? s.views / s.sessions : 0;
  const totalSessions = Math.max(1, s.sessions);
  const share = (n: number) => `${Math.round((n / totalSessions) * 100)}%`;

  // Gráfica: por hora si es "hoy", por día si no (rellenando los días sin visitas).
  const bars = period.days === 1
    ? Array.from({ length: 24 }, (_, h) => ({ key: String(h), label: `${h % 12 || 12}${h < 12 ? "am" : "pm"}`, value: s.by_hour.find((x) => x.hour === h)?.views ?? 0, short: h % 6 === 0 }))
    : Array.from({ length: period.days }, (_, i) => {
        const day = new Date(Date.parse(startDay) + i * 864e5).toISOString().slice(0, 10);
        const d = new Date(`${day}T12:00:00Z`);
        const step = period.days <= 7 ? 1 : period.days <= 30 ? 5 : 15;
        return {
          key: day,
          label: d.toLocaleDateString("es-PA", { day: "numeric", month: "short", timeZone: "UTC" }),
          value: s.by_day.find((x) => x.day === day)?.visitors ?? 0,
          short: (period.days - 1 - i) % step === 0,
        };
      });
  const max = Math.max(1, ...bars.map((b) => b.value));
  const products_ = s.pages.filter((p) => isProduct(p.path)).slice(0, 10);

  return (
    <div>
      {header}
      {tabs}

      <div className="mb-4 flex items-center gap-2 text-sm">
        <span className={`h-2.5 w-2.5 rounded-full ${s.live ? "animate-pulse bg-lima" : "bg-black/15"}`} />
        {s.live ? <span><b>{s.live}</b> {s.live === 1 ? "persona" : "personas"} en la tienda ahora mismo</span> : <span className="text-gris">Nadie en la tienda en los últimos 5 minutos</span>}
      </div>

      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Visitantes" value={NUM(s.visitors)} hint="personas distintas" tone="fucsia" />
        <Stat label="Visitas" value={NUM(s.sessions)} hint="veces que entraron" />
        <Stat label="Páginas vistas" value={NUM(s.views)} hint={`${pagesPerVisit.toFixed(1)} por visita`} />
        <Stat label="Clics" value={NUM(s.clicks)} hint="botones y links tocados" />
      </div>
      <div className="mb-6 grid grid-cols-2 gap-3">
        <Stat label="Compras web" value={NUM(webOrders ?? 0)} hint="pedidos pagados en la tienda" tone="lima" />
        <Stat label="Conversión" value={`${conv.toFixed(1)}%`} hint="compras ÷ visitantes" tone="lima" />
      </div>

      {s.views === 0 ? (
        <Empty>Todavía no hay visitas en este período. El contador empezó a funcionar con esta versión: las visitas van apareciendo a medida que entra gente a la tienda.</Empty>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          <section className="card p-4 lg:col-span-2">
            <h2 className="mb-3 font-semibold">{period.days === 1 ? "Páginas vistas por hora (hoy)" : "Visitantes por día"}</h2>
            <div className="flex h-40 items-end gap-[2px] border-b border-black/10">
              {bars.map((b) => (
                <div key={b.key} className="group relative flex h-full flex-1 items-end">
                  <div className="w-full rounded-t bg-fucsia" style={{ height: `${(b.value / max) * 100}%`, minHeight: b.value ? 2 : 0 }} />
                  <div className="pointer-events-none absolute -top-1 left-1/2 z-10 hidden -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-lg bg-tinta px-2 py-1 text-xs text-white group-hover:block">
                    {b.label} · {b.value}
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-1 flex gap-[2px]">
              {bars.map((b) => <div key={b.key} className="flex-1 overflow-visible whitespace-nowrap text-center text-[10px] text-gris">{b.short ? b.label : ""}</div>)}
            </div>
          </section>

          <section className="card p-4">
            <h2 className="mb-3 font-semibold">De dónde llegan</h2>
            <BarList format={NUM} rows={s.sources.map((x) => ({ label: x.source, value: x.sessions, sub: share(x.sessions) }))} />
          </section>

          <section className="card p-4">
            <h2 className="mb-3 font-semibold">Piezas más vistas</h2>
            <BarList format={NUM} rows={products_.map((p) => ({ label: pageName(p.path), value: p.views, sub: `${p.visitors} pers.` }))} />
          </section>

          <section className="card p-4">
            <h2 className="mb-3 font-semibold">Botones más tocados</h2>
            <BarList format={NUM} rows={s.click_list.slice(0, 12).map((c) => ({ label: c.label, value: c.clicks, sub: `${c.visitors} pers.` }))} />
          </section>

          <section className="card p-4">
            <h2 className="mb-3 font-semibold">Páginas más vistas</h2>
            <BarList format={NUM} rows={s.pages.slice(0, 12).map((p) => ({ label: pageName(p.path), value: p.views, sub: `${p.visitors} pers.` }))} />
          </section>

          <section className="card p-4">
            <h2 className="mb-3 font-semibold">Por dónde entran</h2>
            <p className="-mt-2 mb-3 text-xs text-gris">la primera página que abren</p>
            <BarList format={NUM} rows={s.landing.map((p) => ({ label: pageName(p.path), value: p.sessions, sub: share(p.sessions) }))} />
          </section>

          <section className="card p-4">
            <h2 className="mb-3 font-semibold">Dispositivo y país</h2>
            <BarList format={NUM} rows={s.devices.map((d) => ({ label: d.device, value: d.sessions, sub: share(d.sessions) }))} />
            <div className="mt-5">
              <BarList format={NUM} rows={s.countries.map((c) => ({ label: COUNTRY[c.country] ?? c.country, value: c.sessions, sub: share(c.sessions) }))} />
            </div>
          </section>
        </div>
      )}
      <p className="mt-6 text-xs text-gris">No cuenta tus propias visitas mientras tengas la sesión del admin abierta en ese teléfono, ni robots de Google o Instagram. Las compras web vienen de los pedidos pagados en la tienda.</p>
    </div>
  );
}
