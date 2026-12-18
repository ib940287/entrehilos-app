const IG = process.env.NEXT_PUBLIC_INSTAGRAM ?? "entrehilos.pa";

/** Política de cambios y devoluciones: va en cada factura (PDF) y en la página /cambios-y-devoluciones. */
export const RETURN_POLICY: { title: string; body: string }[] = [
  { title: "Piezas de stock:", body: "tienes 30 días desde la entrega para solicitar un cambio o devolución. La pieza debe estar sin usar, sin lavar, con sus etiquetas y empaque original, y con esta factura." },
  { title: "Pedidos personalizados (custom):", body: "se bordan a mano especialmente para ti, por eso no aceptan cambios ni devoluciones." },
  { title: "Revisa tu pieza al recibirla:", body: "no se aceptan reclamos por defectos o daños visibles reportados después de la entrega, ni por daños causados por uso, lavado o cuidado inadecuado." },
  { title: "Hecho a mano:", body: "pequeñas variaciones en el bordado, el color o la posición de los detalles son parte de cada pieza y no se consideran defectos." },
  { title: "Inspección:", body: "todo cambio o devolución se inspecciona antes de ser aprobado. Los costos de envío no son reembolsables." },
  { title: "¿Cómo lo solicito?", body: `escríbenos por Instagram @${IG} con tu número de pedido dentro de los 30 días.` },
];
