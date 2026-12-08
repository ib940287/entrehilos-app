import { money } from "@/lib/format";

type Row = { month: string; ventas: number; gastos: number };

/** Barras agrupadas: ventas (fucsia) vs gastos (lavanda) por mes. Un solo eje. */
export function MonthlyChart({ rows }: { rows: Row[] }) {
  const max = Math.max(1, ...rows.flatMap((r) => [r.ventas, r.gastos]));
  const label = (m: string) => {
    const [y, mm] = m.split("-").map(Number);
    return new Date(Date.UTC(y, mm - 1, 1)).toLocaleDateString("es-PA", { month: "short", timeZone: "UTC" });
  };
  return (
    <figure>
      <div className="mb-3 flex gap-4 text-xs text-gris">
        <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-fucsia" />Ventas</span>
        <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-lavanda" />Gastos</span>
      </div>
      <div className="flex h-44 items-end gap-3 border-b border-black/10">
        {rows.map((r) => (
          <div key={r.month} className="group relative flex h-full flex-1 items-end justify-center gap-[2px]">
            <div className="w-1/3 max-w-5 rounded-t bg-fucsia" style={{ height: `${(r.ventas / max) * 100}%` }} />
            <div className="w-1/3 max-w-5 rounded-t bg-lavanda" style={{ height: `${(r.gastos / max) * 100}%` }} />
            <div className="pointer-events-none absolute -top-2 left-1/2 z-10 hidden -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-lg bg-tinta px-2 py-1 text-xs text-white group-hover:block">
              {label(r.month)} · Ventas {money(r.ventas, 0)} · Gastos {money(r.gastos, 0)}
            </div>
          </div>
        ))}
      </div>
      <div className="mt-1 flex gap-3">
        {rows.map((r) => <div key={r.month} className="flex-1 text-center text-xs text-gris">{label(r.month)}</div>)}
      </div>
      <details className="mt-2 text-xs text-gris">
        <summary className="cursor-pointer">Ver tabla</summary>
        <table className="table mt-1">
          <thead><tr><th>Mes</th><th className="text-right">Ventas</th><th className="text-right">Gastos</th><th className="text-right">Resultado</th></tr></thead>
          <tbody>{rows.map((r) => <tr key={r.month}><td>{r.month}</td><td className="text-right">{money(r.ventas)}</td><td className="text-right">{money(r.gastos)}</td><td className="text-right">{money(r.ventas - r.gastos)}</td></tr>)}</tbody>
        </table>
      </details>
    </figure>
  );
}
