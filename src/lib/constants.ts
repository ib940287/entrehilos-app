export const STAGES = [
  { key: "nuevo", label: "Nuevo", hint: "Por confirmar o pagar" },
  { key: "bordado", label: "En bordado", hint: "Pagado y en producción" },
  { key: "listo", label: "Listo para empacar", hint: "Ya bordado (o en stock): planchar y preparar" },
  { key: "empacado", label: "Empacado", hint: "Listo para entregar" },
  { key: "entregado", label: "Entregado", hint: "" },
] as const;
export type Stage = (typeof STAGES)[number]["key"];

// "confirmado" ya no se usa (pasó a "En bordado"), pero se mantiene por si aparece en el historial
const LEGACY: Record<string, string> = { confirmado: "En bordado" };
export const stageLabel = (s: string) => STAGES.find((x) => x.key === s)?.label ?? LEGACY[s] ?? s;
export const nextStage = (s: Stage): Stage | null => {
  const i = STAGES.findIndex((x) => x.key === s);
  return i >= 0 && i < STAGES.length - 1 ? STAGES[i + 1].key : null;
};
export const prevStage = (s: Stage): Stage | null => {
  const i = STAGES.findIndex((x) => x.key === s);
  return i > 0 ? STAGES[i - 1].key : null;
};

export const PAYMENT_STATUS = [
  { key: "pendiente", label: "Pendiente" },
  { key: "abono", label: "Abono" },
  { key: "pagado", label: "Pagado" },
  { key: "cortesia", label: "PR (regalo de mercadeo)" },
] as const;

/** Método de pago que pone el app cuando cobra con link de pago de CuboPago (tienda o link del pedido). */
export const CARD_METHOD = "Tarjeta (Link)";
/** Tarjeta pasada en el POS de Cubo (pop-up, en persona). */
export const CUBO_POS = "Tarjeta (POS)";
export const PAYMENT_METHODS = ["Yappy", "Transferencia", "Efectivo", CUBO_POS, CARD_METHOD, "Cuanto (tarjeta)", "Otro"];
export const CHANNELS = ["Instagram", "WhatsApp", "Cuanto App", "Referido", "Evento / feria", "Pop-Up", "Otro"];
export const PICKUP_POINTS = ["El Cangrejo", "Tumba Muerto", "Ibu"];

export const PRODUCT_KINDS = [
  { key: "tshirt", label: "T-shirt" },
  { key: "tank", label: "Tank top" },
  { key: "camisa", label: "Camisa" },
  { key: "tote", label: "Tote" },
  { key: "cartera", label: "Cartera" },
  { key: "accesorio", label: "Accesorios" },
  { key: "otro", label: "Otro" },
];
export const PRODUCT_LINES = [
  { key: "coleccion", label: "Colección entrehilos", hint: "Se hace en cantidad para tener en stock. Lleva inventario por talla." },
  { key: "custom", label: "Custom made", hint: "Base para pedidos únicos (tote, t-shirt, tank…). Se hace por pedido, sin stock." },
] as const;
/** Colecciones de la tienda (solo productos de la Colección). El orden es el de la tienda. */
export const COLLECTIONS = [
  { key: "panama", label: "panamá collection", intro: "inspirada en panamá, su cultura, sus sabores y su eterno verano. una colección que transforma esos pequeños detalles tan característicos de nuestro país en piezas bordadas a mano, llenas de color y personalidad. una manera diferente de llevar un pedacito de panamá contigo, estés donde estés." },
  { key: "vida", label: "vida collection", intro: "una colección inspirada en disfrutar el presente, celebrar las pequeñas cosas y dejar de guardar nuestras piezas favoritas para algún día. entre flores, colores y little reminders bordados a mano, vida nos invita a hacer de lo cotidiano algo especial." },
  { key: "xmas", label: "xmas collection", intro: "it’s the most wonderful time of the year! una colección inspirada en nuestros detalles favoritos de la navidad, con piezas bordadas a mano y llenas de color. perfectas para regalar, regalarte y acompañarte en todos tus christmas plans." },
] as const;
export const collectionLabel = (c: string | null | undefined) => COLLECTIONS.find((x) => x.key === c)?.label ?? null;

export const lineLabel = (l: string) => PRODUCT_LINES.find((x) => x.key === l)?.label ?? l;

export const kindLabel = (k: string) => PRODUCT_KINDS.find((x) => x.key === k)?.label ?? k;

export const SIZES = [
  "regular fit", "oversize fit", "kids", "propio",
  "tank top (s)", "tank top (m)", "tank top (l)",
  "s", "m", "l", "xl", "única",
];

export const EXPENSE_CATEGORIES = [
  "Materia prima (blanks)",
  "Insumos de bordado",
  "Empaque",
  "Mano de obra",
  "Delivery / envíos",
  "Marketing",
  "Herramientas",
  "Comisiones / bancos",
  "Otros",
];

export const MATERIAL_CATEGORIES = ["Materia prima (blanks)", "Insumos de bordado", "Empaque", "Otros"];

export const EXPENSE_SCOPES = [
  { key: "drop", label: "Drop" },
  { key: "producto", label: "Producto" },
  { key: "insumo", label: "Insumo" },
  { key: "pedido", label: "Pedido" },
  { key: "general", label: "General" },
] as const;

/** Custom de la tienda: precio fijo por tamaño del bordado (incluye la prenda). */
export const EMBROIDERY_SIZES = [
  { key: "pequeno", label: "Pequeño", price: 50 },
  { key: "mediano", label: "Mediano", price: 70 },
  { key: "grande", label: "Grande", price: 85 },
] as const;
export const embroideryOf = (key: string | null | undefined) => EMBROIDERY_SIZES.find((e) => e.key === key) ?? null;
