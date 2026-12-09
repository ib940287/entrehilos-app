"use client";
import { useMemo, useState, useTransition } from "react";
import { pct } from "@/lib/format";
import { deleteScenario, saveScenario } from "@/app/(app)/simulador/actions";
import { toast } from "./toast";
import { cash } from "@/lib/cash";

export type SimMaterial = { id: string; name: string; unit: string; cost: number; supplier: string | null };
export type SimProduct = {
  id: string; name: string; price: number; labor: number; drop_id: string | null;
  recipe: { material_id: string; qty: number }[];
};
type Line = {
  key: string; name: string; qty: number; price: number; labor: number;
  recipe: { material_id: string; qty: number }[];
};
type Fixed = { key: string; name: string; amount: number };
type State = {
  lines: Line[];
  costs: Record<string, number>; // costo simulado por insumo
  fixed: Fixed[];
  discount: number; // % de descuento promedio (bundles, promos)
  sellThrough: number; // % de piezas que se espera vender
};
type Saved = { id: string; name: string; created_at: string; data: { state: State; summary: Summary } };
type Summary = { investment: number; revenue: number; profit: number; margin: number; breakEven: number | null; units: number };

const uid = () => Math.random().toString(36).slice(2, 9);

function compute(s: State, materials: SimMaterial[]) {
  const matCost = (id: string) => s.costs[id] ?? materials.find((m) => m.id === id)?.cost ?? 0;
  const lines = s.lines.map((l) => {
    const unitMat = l.recipe.reduce((a, r) => a + r.qty * matCost(r.material_id), 0);
    const unitCost = unitMat + l.labor;
    const netPrice = l.price * (1 - s.discount / 100);
    const sold = Math.round(l.qty * (s.sellThrough / 100));
    return { ...l, unitCost, netPrice, unitProfit: netPrice - unitCost, sold, invest: unitCost * l.qty, revenue: netPrice * sold };
  });
  const fixed = s.fixed.reduce((a, f) => a + f.amount, 0);
  const investment = lines.reduce((a, l) => a + l.invest, 0) + fixed;
  const revenue = lines.reduce((a, l) => a + l.revenue, 0);
  const units = lines.reduce((a, l) => a + l.qty, 0);
  const avgPrice = units ? lines.reduce((a, l) => a + l.netPrice * l.qty, 0) / units : 0;
  const breakEven = avgPrice > 0 ? Math.ceil(investment / avgPrice) : null;
  const profit = revenue - investment;
  return { lines, fixed, investment, revenue, profit, margin: revenue ? profit / revenue : 0, breakEven, units };
}

export function Simulator({
  products, materials, drops, initialDrop, scenarios,
}: {
  products: SimProduct[]; materials: SimMaterial[]; drops: { id: string; name: string }[];
  initialDrop: string; scenarios: Saved[];
}) {
  const [drop, setDrop] = useState(initialDrop);
  const fromProducts = (list: SimProduct[]): Line[] =>
    list.map((p) => ({ key: uid(), name: p.name, qty: 20, price: p.price, labor: p.labor, recipe: p.recipe }));
  const [state, setState] = useState<State>(() => ({
    lines: fromProducts(initialDrop ? products.filter((p) => p.drop_id === initialDrop) : products.slice(0, 1)),
    costs: {},
    fixed: [],
    discount: 0,
    sellThrough: 100,
  }));
  const [name, setName] = useState("");
  const [pending, start] = useTransition();
  const [compare, setCompare] = useState<string[]>([]);

  const base = useMemo(() => compute({ ...state, costs: {} }, materials), [state, materials]);
  const sim = useMemo(() => compute(state, materials), [state, materials]);
  const usedIds = [...new Set(state.lines.flatMap((l) => l.recipe.map((r) => r.material_id)))];
  const used = materials.filter((m) => usedIds.includes(m.id));

  const setLine = (k: string, patch: Partial<Line>) =>
    setState((s) => ({ ...s, lines: s.lines.map((l) => (l.key === k ? { ...l, ...patch } : l)) }));
  const setCost = (id: string, v: number | null) =>
    setState((s) => {
      const costs = { ...s.costs };
      if (v === null) delete costs[id];
      else costs[id] = v;
      return { ...s, costs };
    });
  const bumpAll = (p: number) =>
    setState((s) => ({ ...s, costs: Object.fromEntries(used.map((m) => [m.id, +(m.cost * (1 + p / 100)).toFixed(4)])) }));

  const delta = sim.profit - base.profit;
  const changed = Object.keys(state.costs).length > 0;

  return (
    <div className="space-y-6">
      {/* Resultado */}
      <div className="sticky top-14 z-10 grid grid-cols-2 gap-2 rounded-2xl bg-crema/95 py-2 backdrop-blur md:top-0 md:grid-cols-5">
        <Kpi label="Inversión" value={cash(sim.investment, 0)} base={changed ? cash(base.investment, 0) : undefined} />
        <Kpi label="Ingreso esperado" value={cash(sim.revenue, 0)} />
        <Kpi label="Ganancia" value={cash(sim.profit, 0)} tone={sim.profit >= 0 ? "ok" : "bad"} base={changed ? <>{delta >= 0 ? "+" : ""}{cash(delta, 0)} vs hoy</> : undefined} />
        <Kpi label="Margen" value={pct(sim.margin)} />
        <Kpi label="Punto de equilibrio" value={sim.breakEven === null ? "—" : `${sim.breakEven} pzs`} base={`de ${sim.units} piezas`} />
      </div>

      {/* Productos del drop */}
      <section className="card p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="h2">1. ¿Qué vas a producir?</h2>
          <div className="flex flex-wrap gap-2">
            <select
              className="input w-auto"
              value={drop}
              onChange={(e) => {
                setDrop(e.target.value);
                const list = products.filter((p) => p.drop_id === e.target.value);
                if (list.length) setState((s) => ({ ...s, lines: fromProducts(list) }));
              }}
            >
              <option value="">Cargar productos de un drop…</option>
              {drops.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
            <select
              className="input w-auto"
              value=""
              onChange={(e) => {
                const p = products.find((x) => x.id === e.target.value);
                if (p) setState((s) => ({ ...s, lines: [...s.lines, ...fromProducts([p])] }));
              }}
            >
              <option value="">+ Agregar producto</option>
              {products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </div>
        </div>
        {state.lines.length === 0 ? (
          <p className="text-sm text-gris">Agrega productos del catálogo. Si todavía no tienes productos con receta, créalos en Catálogo.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="table">
              <thead><tr><th>Producto</th><th>Cantidad</th><th>Precio</th><th>Mano de obra</th><th className="text-right">Costo/pza</th><th className="text-right">Ganancia/pza</th><th className="text-right">Inversión</th><th></th></tr></thead>
              <tbody>
                {sim.lines.map((l) => (
                  <tr key={l.key}>
                    <td className="font-medium">{l.name}</td>
                    <td><input type="number" min={0} className="input w-20" value={l.qty} onChange={(e) => setLine(l.key, { qty: Number(e.target.value) })} /></td>
                    <td><input inputMode="decimal" className="input w-20" value={l.price} onChange={(e) => setLine(l.key, { price: Number(e.target.value) || 0 })} /></td>
                    <td><input inputMode="decimal" className="input w-20" value={l.labor} onChange={(e) => setLine(l.key, { labor: Number(e.target.value) || 0 })} /></td>
                    <td className="text-right tabular-nums">{cash(l.unitCost)}</td>
                    <td className={`text-right tabular-nums ${l.unitProfit < 0 ? "text-red-600" : "text-emerald-700"}`}>{cash(l.unitProfit)} <span className="text-xs text-gris">({l.netPrice ? pct(l.unitProfit / l.netPrice) : "—"})</span></td>
                    <td className="text-right tabular-nums">{cash(l.invest, 0)}</td>
                    <td><button className="text-xs text-gris hover:text-red-600" onClick={() => setState((s) => ({ ...s, lines: s.lines.filter((x) => x.key !== l.key) }))}>quitar</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Costos de insumos */}
      <section className="card p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="h2">2. Mueve los costos</h2>
          <div className="flex items-center gap-2 text-sm">
            <span className="text-gris">Todo</span>
            {[-10, 10, 20].map((p) => (
              <button key={p} className="btn-secondary btn-sm" onClick={() => bumpAll(p)}>{p > 0 ? "+" : ""}{p}%</button>
            ))}
            <button className="btn-ghost btn-sm" onClick={() => setState((s) => ({ ...s, costs: {} }))}>Restablecer</button>
          </div>
        </div>
        {used.length === 0 ? <p className="text-sm text-gris">Los productos elegidos no tienen receta de insumos todavía.</p> : (
          <div className="overflow-x-auto">
            <table className="table">
              <thead><tr><th>Insumo</th><th className="text-right">Hoy</th><th>Simulado</th><th className="text-right">Cambio</th></tr></thead>
              <tbody>
                {used.map((m) => {
                  const v = state.costs[m.id] ?? m.cost;
                  const ch = m.cost ? (v - m.cost) / m.cost : 0;
                  return (
                    <tr key={m.id}>
                      <td>{m.name}<div className="text-xs text-gris">{m.supplier ?? ""} · por {m.unit}</div></td>
                      <td className="text-right tabular-nums">{cash(m.cost, 3)}</td>
                      <td>
                        <div className="flex items-center gap-2">
                          <input inputMode="decimal" className="input w-24" value={v} onChange={(e) => setCost(m.id, e.target.value === "" ? null : Number(e.target.value))} />
                          <input type="range" min={-50} max={100} step={5} value={Math.round(ch * 100)} onChange={(e) => setCost(m.id, +(m.cost * (1 + Number(e.target.value) / 100)).toFixed(4))} className="w-28 accent-fucsia" aria-label={`Cambio % ${m.name}`} />
                        </div>
                      </td>
                      <td className={`text-right tabular-nums ${ch > 0 ? "text-red-600" : ch < 0 ? "text-emerald-700" : "text-gris"}`}>{ch ? `${ch > 0 ? "+" : ""}${(ch * 100).toFixed(0)}%` : "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Fijos y supuestos */}
      <section className="card p-5">
        <h2 className="h2 mb-3">3. Gastos fijos y supuestos</h2>
        <div className="space-y-2">
          {state.fixed.map((f) => (
            <div key={f.key} className="flex gap-2">
              <input className="input flex-1" value={f.name} onChange={(e) => setState((s) => ({ ...s, fixed: s.fixed.map((x) => (x.key === f.key ? { ...x, name: e.target.value } : x)) }))} />
              <input inputMode="decimal" className="input w-28" value={f.amount} onChange={(e) => setState((s) => ({ ...s, fixed: s.fixed.map((x) => (x.key === f.key ? { ...x, amount: Number(e.target.value) || 0 } : x)) }))} />
              <button className="btn-ghost btn-sm" onClick={() => setState((s) => ({ ...s, fixed: s.fixed.filter((x) => x.key !== f.key) }))}>×</button>
            </div>
          ))}
          <div className="flex flex-wrap gap-2">
            {["Flete / envío de compra", "Deliveries", "Fotos / marketing", "Mano de obra fija"].map((n) => (
              <button key={n} className="btn-secondary btn-sm" onClick={() => setState((s) => ({ ...s, fixed: [...s.fixed, { key: uid(), name: n, amount: 0 }] }))}>+ {n}</button>
            ))}
          </div>
        </div>
        <div className="mt-5 grid gap-4 md:grid-cols-2">
          <label className="block">
            <span className="label">Descuento promedio (bundles / promos): {state.discount}%</span>
            <input type="range" min={0} max={40} step={5} value={state.discount} onChange={(e) => setState((s) => ({ ...s, discount: Number(e.target.value) }))} className="w-full accent-fucsia" />
          </label>
          <label className="block">
            <span className="label">% que esperas vender: {state.sellThrough}%</span>
            <input type="range" min={10} max={100} step={5} value={state.sellThrough} onChange={(e) => setState((s) => ({ ...s, sellThrough: Number(e.target.value) }))} className="w-full accent-fucsia" />
          </label>
        </div>
      </section>

      {/* Guardar y comparar */}
      <section className="card p-5">
        <h2 className="h2 mb-3">4. Guarda y compara escenarios</h2>
        <div className="flex flex-wrap gap-2">
          <input className="input flex-1" placeholder='ej. "Proveedor nuevo de cajas" o "Precio $50"' value={name} onChange={(e) => setName(e.target.value)} />
          <button
            className="btn-primary"
            disabled={!name || pending}
            onClick={() =>
              start(async () => {
                const summary: Summary = { investment: sim.investment, revenue: sim.revenue, profit: sim.profit, margin: sim.margin, breakEven: sim.breakEven, units: sim.units };
                const r = await saveScenario(name, drop || null, { state, summary });
                if (r?.error) return toast(r.error, "error");
                toast("Escenario guardado");
                setName("");
              })
            }
          >
            Guardar escenario
          </button>
        </div>
        {scenarios.length > 0 && (
          <div className="mt-4 overflow-x-auto">
            <table className="table">
              <thead><tr><th>Comparar</th><th>Escenario</th><th className="text-right">Inversión</th><th className="text-right">Ingreso</th><th className="text-right">Ganancia</th><th className="text-right">Margen</th><th className="text-right">Equilibrio</th><th></th></tr></thead>
              <tbody>
                {scenarios.map((sc) => {
                  const x = sc.data.summary;
                  return (
                    <tr key={sc.id} className={compare.includes(sc.id) ? "bg-fucsia-50/50" : ""}>
                      <td><input type="checkbox" className="accent-fucsia" checked={compare.includes(sc.id)} onChange={(e) => setCompare((c) => (e.target.checked ? [...c, sc.id] : c.filter((i) => i !== sc.id)))} /></td>
                      <td className="font-medium">{sc.name}</td>
                      <td className="text-right tabular-nums">{cash(x.investment, 0)}</td>
                      <td className="text-right tabular-nums">{cash(x.revenue, 0)}</td>
                      <td className={`text-right tabular-nums ${x.profit < 0 ? "text-red-600" : ""}`}>{cash(x.profit, 0)}</td>
                      <td className="text-right tabular-nums">{pct(x.margin)}</td>
                      <td className="text-right tabular-nums">{x.breakEven ?? "—"} / {x.units}</td>
                      <td className="whitespace-nowrap text-right">
                        <button className="mr-2 text-xs text-fucsia" onClick={() => setState(sc.data.state)}>cargar</button>
                        <button className="text-xs text-gris hover:text-red-600" onClick={() => {
                            if (!confirm(`¿Borrar el escenario "${sc.name}"?`)) return;
                            start(async () => {
                              const r = await deleteScenario(sc.id);
                              toast(r?.error ?? "Escenario borrado", r?.error ? "error" : "ok");
                            });
                          }}>borrar</button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {compare.length >= 2 && <CompareBox items={scenarios.filter((s) => compare.includes(s.id))} />}
          </div>
        )}
      </section>
    </div>
  );
}

function Kpi({ label, value, base, tone }: { label: string; value: React.ReactNode; base?: React.ReactNode; tone?: "ok" | "bad" }) {
  return (
    <div className="rounded-2xl bg-white p-3 ring-1 ring-black/5">
      <div className="text-[11px] font-medium uppercase tracking-wide text-gris">{label}</div>
      <div className={`text-xl font-bold tabular-nums ${tone === "bad" ? "text-red-600" : tone === "ok" ? "text-emerald-700" : ""}`}>{value}</div>
      {base && <div className="text-xs text-gris">{base}</div>}
    </div>
  );
}

function CompareBox({ items }: { items: Saved[] }) {
  const best = items.reduce((a, b) => (b.data.summary.profit > a.data.summary.profit ? b : a));
  const worst = items.reduce((a, b) => (b.data.summary.profit < a.data.summary.profit ? b : a));
  const diff = best.data.summary.profit - worst.data.summary.profit;
  return (
    <p className="mt-3 rounded-xl bg-lima-50 p-3 text-sm">
      <strong>{best.name}</strong> deja {cash(diff, 0)} más de ganancia que <strong>{worst.name}</strong>.
    </p>
  );
}
