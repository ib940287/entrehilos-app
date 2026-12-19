/**
 * Preguntas frecuentes de la portada. Responden lo que la gente busca en Google Panamá
 * (bordado a mano vs. a máquina, mostacillas, regalos, delivery) y van también como datos para Google (FAQPage).
 */
export type FaqItem = { q: string; a: string };

export const FAQ: FaqItem[] = [
  {
    q: "¿Los bordados son a mano o a máquina?",
    a: "Todo es a mano. En entrehilos no usamos máquina de bordar ni estampado: cada t-shirt, tank top y cartera se borda en Ciudad de Panamá, mostacilla por mostacilla. Por eso cada pieza sale un poquito distinta y hacemos pocas de cada diseño.",
  },
  {
    q: "¿Con qué materiales bordan?",
    a: "Con mostacillas (también conocidas como beads o chaquiras), perlas e hilo, sobre camisetas de algodón. Las carteras de mostacilla (bead bags) se tejen a mano con miles de mostacillas.",
  },
  {
    q: "¿Puedo pedir un bordado personalizado?",
    a: "Sí. Bordamos nombres, fechas, frases o la idea que tengas, en la prenda que quieras. Llena el formulario de bordado personalizado con fotos de referencia y te escribimos para afinar el diseño y darte el precio.",
  },
  {
    q: "¿Sirve para regalo?",
    a: "Es de los regalos más especiales que puedes dar en Panamá: una pieza hecha a mano que nadie más tiene. Es ideal para cumpleaños, Navidad, el Día de la Madre o para tu novia o una amiga.",
  },
  {
    q: "¿Cómo compro y cómo me llega?",
    a: "Compras en línea en esta tienda y pagas con tarjeta. Retiras gratis en El Cangrejo o Tumba Muerto, o pides delivery en Ciudad de Panamá. Las entregas son de 3 a 5 días hábiles (las pre-orders, en su fecha). Con tu número de pedido puedes ver en qué etapa va.",
  },
];

export function faqJsonLd(items: FaqItem[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
  };
}

/** Acordeón sencillo (details/summary): el texto está en la página aunque esté cerrado, así Google lo lee. */
export function FaqSection({ items }: { items: FaqItem[] }) {
  return (
    <section className="mx-auto max-w-3xl px-4 pb-16" aria-labelledby="faq-titulo">
      <p className="flex items-center gap-2 text-[11px] uppercase tracking-[0.25em] text-gris"><span className="h-1.5 w-1.5 rounded-full border border-fucsia" aria-hidden />preguntas</p>
      <h2 id="faq-titulo" className="mt-2 font-serif text-3xl italic lowercase md:text-4xl">lo que nos <span className="text-fucsia">preguntan</span></h2>
      <div className="mt-6 divide-y divide-black/10 border-y border-black/10">
        {items.map((f) => (
          <details key={f.q} className="group py-4">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-base font-semibold [&::-webkit-details-marker]:hidden">
              {f.q}
              <span aria-hidden className="text-xl leading-none text-fucsia transition group-open:rotate-45">+</span>
            </summary>
            <p className="mt-3 text-sm leading-relaxed text-gris">{f.a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
