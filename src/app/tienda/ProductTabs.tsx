"use client";
import { useState } from "react";
import { type DeliveryFees, DELIVERY_NOTE } from "@/lib/shipping";

const usd = (n: number | null) => (n ? n.toLocaleString("es-PA", { style: "currency", currency: "USD" }) : null);

/** Pestañas de la ficha: Descripción / Envío y cambios. */
export function ProductTabs({ description, fees }: { description: string | null; fees: DeliveryFees }) {
  const [tab, setTab] = useState<"desc" | "envio">("desc");
  const t = (on: boolean) => `pb-1 text-sm ${on ? "border-b border-tinta text-tinta" : "text-gris"}`;
  return (
    <div className="border-t border-black/10 pt-5 lowercase">
      <div className="flex gap-6">
        <button type="button" className={t(tab === "desc")} onClick={() => setTab("desc")}>Descripción</button>
        <button type="button" className={t(tab === "envio")} onClick={() => setTab("envio")}>Envío y cambios</button>
      </div>
      <div className="mt-4 space-y-3 text-sm leading-relaxed text-tinta/80">
        {tab === "desc" ? (
          <>
            {description && <p className="whitespace-pre-line">{description}</p>}
            <p>Bordado a mano, pieza por pieza. Puede tener pequeñas variaciones: eso la hace única.</p>
            <p className="font-semibold tracking-[0.15em] text-tinta">{/\bindia\b/i.test(description ?? "") ? "Hecho a mano en India" : "Hecho a mano en Panamá"}</p>
          </>
        ) : (
          <>
            <p>{DELIVERY_NOTE} Las pre-orders se entregan en la fecha que dice la pieza.</p>
            <p>Retiro gratis en El Cangrejo o Tumba Muerto. Delivery en la ciudad de Panamá {usd(fees.ciudad) ?? "con costo a coordinar"}; envíos al interior {usd(fees.interior) ?? "con costo a coordinar"}.</p>
            <p>Cambios de piezas en stock dentro de 30 días, sin uso y con su empaque. Las piezas custom no tienen devolución.</p>
          </>
        )}
      </div>
    </div>
  );
}
