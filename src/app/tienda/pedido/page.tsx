import type { Metadata } from "next";
import { LookupForm } from "./LookupForm";

export const metadata: Metadata = {
  title: "Sigue tu pedido · entrehilos",
  description: "Mira en qué paso va tu pedido de entrehilos: recibido, en bordado, listo para empacar, empacado o entregado.",
  alternates: { canonical: "/pedido" },
};

/** /pedido: la clienta entra desde la tienda y busca su pedido. */
export default async function PedidoLookupPage({ searchParams }: PageProps<"/tienda/pedido">) {
  const { n } = await searchParams;
  return (
    <main className="mx-auto grid max-w-5xl gap-10 px-4 py-12 md:grid-cols-2 md:items-center md:px-8 md:py-20">
      <div className="eh-rise">
        <p className="text-[11px] font-semibold uppercase tracking-[0.25em] text-fucsia">Seguimiento</p>
        <h1 className="mt-2 font-serif text-4xl font-bold lowercase italic leading-tight md:text-5xl">¿en qué va tu pedido?</h1>
        <p className="mt-4 max-w-md text-gris">
          Cada pieza se borda a mano, bead by bead. Aquí ves en qué paso va la tuya. El número de pedido está en el correo de tu factura.
        </p>
        <svg viewBox="0 0 320 60" className="mt-8 h-12 w-64" aria-hidden>
          <path d="M6 30 C 50 0, 80 60, 120 30 S 200 0, 240 30 S 300 50, 314 30" fill="none" stroke="#ec1763" strokeWidth="3" strokeLinecap="round" />
          {[6, 63, 120, 180, 240, 314].map((x, i) => (
            <circle key={x} cx={x} cy={30 + (i % 2 ? (i === 1 ? 2 : -2) : 0)} r={i % 2 ? 5 : 8} fill={i % 2 ? "#cdd629" : "#ec1763"} />
          ))}
        </svg>
      </div>
      <div className="eh-rise bg-white p-6 ring-1 ring-black/5 md:p-8" style={{ animationDelay: ".1s" }}>
        <LookupForm defaultNumber={typeof n === "string" ? n.replace(/\D/g, "").slice(0, 9) : undefined} />
      </div>
    </main>
  );
}
