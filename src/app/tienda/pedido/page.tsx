import type { Metadata } from "next";
import { LookupForm } from "./LookupForm";

export const metadata: Metadata = {
  title: "Sigue tu pedido · entrehilos",
  description: "Mira en qué paso va tu pedido de entrehilos: recibido, en bordado, listo para empacar, empacado o entregado.",
  alternates: { canonical: "/pedido" },
};

/** Hilo ondulado con beads: cada bead se calcula sobre la misma curva, así quedan ensartados en el hilo. */
const THREAD_START = 12;
const THREAD_END = 308;
const threadY = (x: number) => 30 + 14 * Math.sin(((x - THREAD_START) / (THREAD_END - THREAD_START)) * 4 * Math.PI);
const THREAD_PATH = Array.from({ length: 75 }, (_, i) => {
  const x = THREAD_START + ((THREAD_END - THREAD_START) * i) / 74;
  return `${i ? "L" : "M"}${x.toFixed(1)} ${threadY(x).toFixed(1)}`;
}).join(" ");
const BEADS = Array.from({ length: 9 }, (_, i) => {
  const x = THREAD_START + ((THREAD_END - THREAD_START) * i) / 8;
  return { x, y: threadY(x), big: i % 2 === 0 };
});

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
        <svg viewBox="0 0 320 60" className="mt-8 h-12 w-64 overflow-visible" aria-hidden>
          <path d={THREAD_PATH} fill="none" stroke="#ec1763" strokeWidth="3" strokeLinecap="round" />
          {BEADS.map((b) => (
            <circle key={b.x} cx={b.x} cy={b.y} r={b.big ? 8 : 5} fill={b.big ? "#ec1763" : "#cdd629"} />
          ))}
        </svg>
      </div>
      <div className="eh-rise bg-white p-6 ring-1 ring-black/5 md:p-8" style={{ animationDelay: ".1s" }}>
        <LookupForm defaultNumber={typeof n === "string" ? n.replace(/\D/g, "").slice(0, 9) : undefined} />
      </div>
    </main>
  );
}
