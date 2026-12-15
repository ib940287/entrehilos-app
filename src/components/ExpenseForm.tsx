"use client";
import { useState } from "react";
import { ActionForm } from "./ActionForm";
import { PhotoInput } from "./PhotoInput";
import { EXPENSE_CATEGORIES, EXPENSE_SCOPES } from "@/lib/constants";

type Opt = { id: string; name: string };

export function ExpenseForm({
  action, drops, products, materials, orders, payers, today,
}: {
  action: (fd: FormData) => Promise<unknown>;
  drops: Opt[]; products: Opt[]; materials: Opt[]; orders: Opt[]; payers: string[]; today: string;
}) {
  const [scope, setScope] = useState("general");
  return (
    <ActionForm action={action} success="Gasto registrado" resetOnSuccess className="grid gap-3 md:grid-cols-4">
      <div><label className="label">Fecha</label><input type="date" name="date" defaultValue={today} className="input" /></div>
      <div className="md:col-span-2"><label className="label">Concepto</label><input name="concept" required className="input" placeholder="ej. 25 tank tops, beads dorados, quincena Brice" /></div>
      <div><label className="label">Monto ($)</label><input name="amount" required inputMode="decimal" className="input" /></div>
      <div><label className="label">Proveedor</label><input name="supplier" className="input" list="suppliers" /></div>
      <div>
        <label className="label">Categoría</label>
        <select name="category" className="input">{EXPENSE_CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select>
      </div>
      <div><label className="label">Cantidad comprada</label><input name="quantity" inputMode="decimal" className="input" placeholder="opcional" /></div>
      <div>
        <label className="label">Pagado por</label>
        <select name="paid_by" className="input">{payers.map((p) => <option key={p}>{p}</option>)}</select>
      </div>

      <div className="md:col-span-4">
        <label className="label">¿A qué se asocia?</label>
        <div className="flex flex-wrap gap-2">
          {EXPENSE_SCOPES.map((s) => (
            <label key={s.key} className={`chip cursor-pointer px-3 py-1 text-sm ${scope === s.key ? "bg-fucsia text-white ring-fucsia" : "bg-white ring-black/10"}`}>
              <input type="radio" name="scope" value={s.key} checked={scope === s.key} onChange={() => setScope(s.key)} className="sr-only" />
              {s.label}
            </label>
          ))}
        </div>
      </div>
      <div className={scope === "general" ? "md:col-span-2" : ""}>
        <label className="label">Drop {scope === "general" ? "(opcional)" : ""}</label>
        <select name="drop_id" className="input"><option value="">—</option>{drops.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select>
      </div>
      {scope === "producto" && (
        <div><label className="label">Producto</label><select name="product_id" className="input" required><option value="">—</option>{products.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select></div>
      )}
      {scope === "insumo" && (
        <>
          <div><label className="label">Insumo</label><select name="material_id" className="input" required><option value="">—</option>{materials.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select></div>
          <label className="flex items-end gap-2 pb-2 text-sm md:col-span-2">
            <input type="checkbox" name="update_material" defaultChecked className="h-4 w-4 accent-fucsia" />
            Sumar la cantidad al stock y actualizar el costo unitario
          </label>
        </>
      )}
      {scope === "pedido" && (
        <div><label className="label">Pedido</label><select name="order_id" className="input" required><option value="">—</option>{orders.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select></div>
      )}
      <div className="md:col-span-2"><label className="label">Foto del recibo</label><PhotoInput name="receipt" accept="image/*,application/pdf" capture="environment" /></div>
      <div className="md:col-span-2"><label className="label">Notas</label><input name="notes" className="input" /></div>
      <button className="btn-primary md:col-span-4 md:w-fit">Guardar gasto</button>
    </ActionForm>
  );
}
