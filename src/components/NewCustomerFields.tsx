"use client";
import { useState } from "react";
import type { FoundCustomer } from "@/app/(app)/clientes/actions";
import { CustomerPicker, PickedCustomer } from "./CustomerPicker";

/** Clienta de un pedido nuevo: buscar una registrada (jala sus datos) o crear una nueva. */
export function NewCustomerFields() {
  const [picked, setPicked] = useState<{ c: FoundCustomer | null; name: string } | null>(null);

  if (!picked) {
    return (
      <div className="md:col-span-2">
        <label className="label">Clienta</label>
        <CustomerPicker required onPick={(c, name) => setPicked({ c, name })} />
      </div>
    );
  }
  const c = picked.c;
  return (
    <div key={c?.id ?? "nueva"} className="contents">
      <div className="md:col-span-2">
        <label className="label">Clienta</label>
        <PickedCustomer name={picked.name} isNew={!c} onChange={() => setPicked(null)} />
        {c && <input type="hidden" name="customer_id" value={c.id} />}
        <input type="hidden" name="customer_name" value={picked.name} />
      </div>
      <div>
        <label className="label">Teléfono / WhatsApp *</label>
        <input className="input" name="customer_phone" inputMode="tel" required defaultValue={c?.phone ?? ""} />
      </div>
      <div>
        <label className="label">Instagram</label>
        <input className="input" name="customer_instagram" placeholder="@usuario" defaultValue={c?.instagram ?? ""} />
      </div>
      <div className="md:col-span-2">
        <label className="label">Email (para la factura) *</label>
        <input className="input" name="customer_email" type="email" inputMode="email" required defaultValue={c?.email ?? ""} />
      </div>
    </div>
  );
}
