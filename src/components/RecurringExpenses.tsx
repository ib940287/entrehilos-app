"use client";
import { useState } from "react";
import { archiveRecurring, logRecurring, saveRecurring } from "@/app/(app)/gastos/actions";
import { EXPENSE_CATEGORIES } from "@/lib/constants";
import { money, shortDate } from "@/lib/format";
import { ActionForm } from "./ActionForm";
import { cash } from "@/lib/cash";

export type Recurring = {
  id: string; name: string; amount: number; unit: string; category: string; paid_by: string; drop_id: string | null;
  last?: { date: string; quantity: number | null } | null; monthTotal: number;
};
type Opt = { id: string; name: string };

const UNITS = [
  { key: "dia", one: "día", many: "días", per: "por día" },
  { key: "semana", one: "semana", many: "semanas", per: "por semana" },
  { key: "mes", one: "mes", many: "meses", per: "al mes" },
  { key: "vez", one: "vez", many: "veces", per: "cada vez" },
];
const unitOf = (k: string) => UNITS.find((u) => u.key === k) ?? UNITS[3];

function Fields({ r, payers, drops }: { r?: Recurring; payers: string[]; drops: Opt[] }) {
  return (
    <>
      <div className="sm:col-span-2"><label className="label">Nombre</label><input name="name" required defaultValue={r?.name} placeholder="ej. Brice, Canva, alquiler taller" className="input" /></div>
      <div><label className="label">Monto ($)</label><input name="amount" required inputMode="decimal" defaultValue={r?.amount} className="input" /></div>
      <div>
        <label className="label">Cada</label>
        <select name="unit" defaultValue={r?.unit ?? "dia"} className="input">
          {UNITS.map((u) => <option key={u.key} value={u.key}>{u.one}</option>)}
        </select>
      </div>
      <div>
        <label className="label">Categoría</label>
        <select name="category" defaultValue={r?.category ?? "Mano de obra"} className="input">
          {EXPENSE_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
        </select>
      </div>
      <div>
        <label className="label">Lo paga</label>
        <select name="paid_by" defaultValue={r?.paid_by ?? "EntreHilos"} className="input">{payers.map((p) => <option key={p}>{p}</option>)}</select>
      </div>
      <div className="sm:col-span-2">
        <label className="label">Drop (opcional)</label>
        <select name="drop_id" defaultValue={r?.drop_id ?? ""} className="input">
          <option value="">General</option>
          {drops.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
        </select>
      </div>
    </>
  );
}

function Card({ r, payers, drops, today }: { r: Recurring; payers: string[]; drops: Opt[]; today: string }) {
  const [qty, setQty] = useState(1);
  const [editing, setEditing] = useState(false);
  const u = unitOf(r.unit);

  if (editing) {
    return (
      <div className="card p-4">
        <ActionForm action={saveRecurring.bind(null, r.id)} success="Recurrente actualizado" onSuccess={() => setEditing(false)} className="grid gap-2 sm:grid-cols-2">
          <Fields r={r} payers={payers} drops={drops} />
          <div className="flex justify-between sm:col-span-2">
            <button type="button" onClick={() => setEditing(false)} className="btn-ghost btn-sm">Cancelar</button>
            <button className="btn-primary btn-sm">Guardar</button>
          </div>
        </ActionForm>
        <ActionForm action={archiveRecurring.bind(null, r.id)} success="Recurrente archivado" confirm={`¿Archivar "${r.name}"? Los gastos ya registrados se quedan.`} className="mt-2 text-right">
          <button className="text-xs text-gris hover:text-red-600">archivar</button>
        </ActionForm>
      </div>
    );
  }

  return (
    <div className="card p-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="font-semibold">{r.name}</div>
          <div className="text-sm text-gris">{cash(r.amount)} {u.per} · {r.category}</div>
        </div>
        <button onClick={() => setEditing(true)} className="text-xs text-gris hover:text-fucsia">editar</button>
      </div>
      <ActionForm action={logRecurring.bind(null, r.id)} success={`${r.name}: ${money(Number(r.amount) * qty)} registrado`} onSuccess={() => setQty(1)} className="mt-3 flex flex-wrap items-center gap-2">
        <input type="hidden" name="qty" value={qty} />
        <div className="flex items-center gap-1">
          <button type="button" onClick={() => setQty((q) => Math.max(1, q - 1))} className="h-9 w-9 rounded-full bg-black/5 text-lg">−</button>
          <span className="w-16 text-center text-sm tabular-nums">{qty} {qty === 1 ? u.one : u.many}</span>
          <button type="button" onClick={() => setQty((q) => q + 1)} className="h-9 w-9 rounded-full bg-black/5 text-lg">+</button>
        </div>
        <input type="date" name="date" defaultValue={today} className="input w-auto flex-1" aria-label="Fecha" />
        <input name="detail" placeholder={r.unit === "dia" ? "ej. lun, mié y vie" : "nota (opcional)"} className="input basis-full" />
        <button className="btn-primary w-full">Registrar {cash(Number(r.amount) * qty)}</button>
      </ActionForm>
      <div className="mt-2 flex justify-between text-xs text-gris">
        <span>{r.last ? `Último: ${shortDate(r.last.date)}${r.last.quantity ? ` · ${r.last.quantity} ${r.last.quantity === 1 ? u.one : u.many}` : ""}` : "Aún sin registros"}</span>
        <span>Este mes: {cash(r.monthTotal)}</span>
      </div>
    </div>
  );
}

export function RecurringExpenses({ items, payers, drops, today }: { items: Recurring[]; payers: string[]; drops: Opt[]; today: string }) {
  const [adding, setAdding] = useState(false);
  return (
    <section className="mb-6">
      <div className="mb-2 flex items-center justify-between">
        <h2 className="h2">Gastos recurrentes</h2>
        <button onClick={() => setAdding((a) => !a)} className="text-sm text-fucsia">{adding ? "cerrar" : "+ nuevo recurrente"}</button>
      </div>
      {adding && (
        <div className="card mb-3 p-4">
          <ActionForm action={saveRecurring.bind(null, null)} success="Recurrente creado" resetOnSuccess onSuccess={() => setAdding(false)} className="grid gap-2 sm:grid-cols-2">
            <Fields payers={payers} drops={drops} />
            <button className="btn-primary sm:col-span-2">Crear</button>
          </ActionForm>
        </div>
      )}
      {items.length === 0 && !adding ? (
        <p className="rounded-2xl bg-black/[.03] p-4 text-sm text-gris">
          Para pagos que se repiten, como Brice a $15 por día o una suscripción mensual. Los creas una vez y después solo pones cuántos días o meses tocan.
        </p>
      ) : (
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {items.map((r) => <Card key={r.id} r={r} payers={payers} drops={drops} today={today} />)}
        </div>
      )}
    </section>
  );
}
