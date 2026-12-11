import Link from "next/link";
import { PRIORITY_STYLE, type Priority } from "@/lib/format";

export function PageHeader({
  title, subtitle, action,
}: { title: string; subtitle?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="h1">{title}</h1>
        {subtitle && <p className="mt-1 font-hand text-lavanda">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function PriorityChip({ p, text }: { p: Priority; text?: string }) {
  const s = PRIORITY_STYLE[p];
  return (
    <span className={`chip ${s.chip}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${s.dot}`} />
      {text ?? s.label}
    </span>
  );
}

export function Stat({ label, value, hint, tone = "default" }: {
  label: string; value: React.ReactNode; hint?: React.ReactNode; tone?: "default" | "fucsia" | "lima" | "lavanda";
}) {
  const tones = {
    default: "bg-white",
    fucsia: "bg-fucsia text-white",
    lima: "bg-lima-50",
    lavanda: "bg-lavanda-50",
  };
  return (
    <div className={`rounded-2xl p-4 ring-1 ring-black/5 ${tones[tone]}`}>
      <div className={`text-xs font-medium uppercase tracking-wide ${tone === "fucsia" ? "text-white/80" : "text-gris"}`}>{label}</div>
      <div className="mt-1 text-2xl font-bold tabular-nums">{value}</div>
      {hint && <div className={`mt-1 text-xs ${tone === "fucsia" ? "text-white/80" : "text-gris"}`}>{hint}</div>}
    </div>
  );
}

export function Tabs({
  tabs, current,
}: { tabs: { key: string; label: string; shortLabel?: string; href: string; count?: number }[]; current: string }) {
  // En celular ocupa todo el ancho, sin partir texto y con scroll horizontal si no cabe; en pantallas grandes se ajusta al contenido.
  return (
    <div className="no-scrollbar mb-4 flex w-full gap-1 overflow-x-auto rounded-full bg-white p-1 ring-1 ring-black/5 sm:inline-flex sm:w-auto">
      {tabs.map((t) => {
        const on = t.key === current;
        return (
          <Link
            key={t.key}
            href={t.href}
            className={`flex flex-1 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1.5 text-[13px] sm:flex-none sm:px-4 sm:text-sm ${on ? "bg-fucsia text-white" : "text-gris hover:text-tinta"}`}
          >
            {t.shortLabel ? (
              <>
                <span className="sm:hidden">{t.shortLabel}</span>
                <span className="hidden sm:inline">{t.label}</span>
              </>
            ) : (
              t.label
            )}
            {!!t.count && (
              <span className={`rounded-full px-1.5 text-[11px] font-semibold leading-4 ${on ? "bg-white/25 text-white" : "bg-fucsia-50 text-fucsia"}`}>{t.count}</span>
            )}
          </Link>
        );
      })}
    </div>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <div className="rounded-2xl border border-dashed border-black/10 p-8 text-center text-sm text-gris">{children}</div>;
}

export function PaymentChip({ status }: { status: string }) {
  const map: Record<string, string> = {
    pendiente: "bg-red-50 text-red-700 ring-red-200",
    abono: "bg-amber-50 text-amber-800 ring-amber-200",
    pagado: "bg-emerald-50 text-emerald-700 ring-emerald-200",
    cortesia: "bg-lavanda-50 text-lavanda ring-lavanda/20",
  };
  const label: Record<string, string> = { pendiente: "Sin pagar", abono: "Abono", pagado: "Pagado", cortesia: "PR" };
  return <span className={`chip ${map[status] ?? ""}`}>{label[status] ?? status}</span>;
}

/** Barra horizontal simple (para rankings en el dashboard). */
export function BarList({ rows, format }: { rows: { label: string; value: number; sub?: string }[]; format: (n: number) => string }) {
  const max = Math.max(1, ...rows.map((r) => Math.abs(r.value)));
  if (!rows.length) return <p className="text-sm text-gris">Sin datos todavía.</p>;
  return (
    <ul className="space-y-2">
      {rows.map((r) => (
        <li key={r.label}>
          <div className="mb-0.5 flex justify-between gap-2 text-sm">
            <span className="truncate">{r.label}</span>
            <span className="tabular-nums text-gris"><span className={format(r.value).includes("$") ? "money" : undefined}>{format(r.value)}</span>{r.sub ? ` · ${r.sub}` : ""}</span>
          </div>
          <div className="h-2 rounded-full bg-black/5">
            <div className="h-2 rounded-full bg-fucsia" style={{ width: `${(Math.abs(r.value) / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
