"use client";
import { useActionState } from "react";
import { lookupOrder, type LookupState } from "./actions";

export function LookupForm({ defaultNumber }: { defaultNumber?: string }) {
  const [state, action, pending] = useActionState<LookupState, FormData>(lookupOrder, null);
  return (
    <form action={action} className="space-y-4">
      <label className="block">
        <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-gris">Número de pedido</span>
        <input name="numero" inputMode="numeric" autoComplete="off" required defaultValue={defaultNumber} placeholder="1999079" className="shop-field mt-1" />
      </label>
      <label className="block">
        <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-gris">Correo o celular de la compra</span>
        <input name="contacto" required autoComplete="email" placeholder="tu@correo.com o 6000-0000" className="shop-field mt-1" />
      </label>
      {state?.error && <p className="rounded bg-fucsia-50 px-3 py-2 text-sm text-fucsia-700" role="alert">{state.error}</p>}
      <button type="submit" disabled={pending} className="shop-btn">{pending ? "Buscando…" : "Ver mi pedido"}</button>
    </form>
  );
}
