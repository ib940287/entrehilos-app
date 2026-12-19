/**
 * Fotos de la marca usadas en la tienda (portada, secciones y pop-up). Viven en /public/marca y se sirven
 * optimizadas (WebP/AVIF al tamaño de cada pantalla) con next/image. Para cambiar una foto: reemplaza el
 * archivo en /public/marca o cambia la ruta aquí. Los textos "alt" van en español para SEO y accesibilidad.
 */
export type BrandPhoto = { src: string; alt: string };

const p = (src: string, alt: string): BrandPhoto => ({ src: `/marca/${src}`, alt });

/** Temporada navideña: la portada y la sección XMAS se muestran hasta esta fecha (hora de Panamá). */
export const XMAS_UNTIL = new Date("2027-01-07T05:00:00Z");
export const isXmasSeason = (now = new Date()) => now < XMAS_UNTIL;

export const HERO = {
  /** Navidad: tres fotos en escritorio, una en celular. */
  xmas: [
    p("hero-candy-bow.jpg", "Chica con t-shirt blanco oversize bordado a mano con bastones de caramelo en mostacillas, entrehilos Panamá"),
    p("hero-xmas-flatlay.jpg", "T-shirts blancos con bordados navideños en mostacillas: galleta de jengibre, bastón, copo de nieve, bola y árbol de Navidad"),
    p("hero-oh-xmas-tree.jpg", "Chica sonriendo con t-shirt blanco bordado a mano con un arbolito de Navidad en mostacillas verdes y perlas"),
  ],
  /** Resto del año. */
  regular: {
    wide: p("panama-bandera-detalle.jpg", "Bandera de Panamá bordada a mano en mostacillas sobre un t-shirt blanco, entrehilos"),
    tall: p("palmera-detalle.jpg", "Palmera bordada a mano en mostacillas verdes y doradas sobre algodón blanco, entrehilos Panamá"),
  },
};

export const XMAS = {
  banner: p("xmas-dont-do-basic.jpg", "This xmas we don't do basic: colección navideña de entrehilos bordada a mano en mostacillas"),
  designs: [
    { ...p("xmas-merry-little-things.jpg", "T-shirt Merry little things bordado a mano con galleta de jengibre, bastón, copo de nieve y bola navideña"), name: "merry little things" },
    { ...p("xmas-candy-bow.jpg", "T-shirt Candy bow bordado a mano con bastones de caramelo y lazo dorado en mostacillas"), name: "candy bow" },
    { ...p("xmas-oh-xmas-tree.jpg", "T-shirt Oh xmas tree bordado a mano con arbolito de Navidad en mostacillas y perlas"), name: "oh xmas tree" },
  ],
};

/** Detalles del bordado: sección "bead by bead". */
export const DETALLES = [
  p("detalle-arbol.jpg", "Detalle de arbolito de Navidad bordado en mostacillas verdes con perlas y estrella dorada"),
  p("detalle-isla.jpg", "Bordado a mano de una isla con palmera, mar y velero en mostacillas, diseño de entrehilos"),
  p("detalle-mujer.jpg", "Figura de mujer con vestido verde bordada en mostacillas sobre algodón blanco"),
  p("detalle-ruedo.jpg", "Ruedo de t-shirt con flecos de mostacillas y perlas cosidos a mano"),
  p("detalle-xmas.jpg", "Bordados navideños en mostacillas: galleta de jengibre, bastón, copo de nieve y bola"),
];

/** Ejemplos de bordado custom (nombres, frases, iniciales). */
export const CUSTOM = [
  p("custom-legal.jpg", "Bordado custom a mano: palabra legal en letra cursiva con mostacillas rojas"),
  p("custom-wife-of-the-party.jpg", "Bordado custom Wife of the party con copa y lazo en mostacillas rojas"),
  p("custom-nombre-colores.jpg", "T-shirts con nombre bordado a mano en mostacillas de colores, pedido custom"),
  p("custom-kinder.jpg", "Frase custom bordada a mano en mostacillas rojas para graduación de kinder"),
  p("custom-iniciales.jpg", "Iniciales bordadas a mano en mostacillas azules y plateadas sobre t-shirts"),
];

/** Así se lleva: fotos de las piezas puestas. */
export const LOOKBOOK = [
  p("lookbook-merry.jpg", "Chica con t-shirt Merry little things bordado a mano y jeans, entrehilos"),
  p("lookbook-tank-palmera-1.jpg", "Chica con tank top blanco bordado con palmera en mostacillas, foto en el espejo"),
  p("lookbook-tank-palmera-2.jpg", "Tank top blanco con palmerita bordada a mano para salir de noche"),
  p("lookbook-tank-palmera-3.jpg", "Chica bailando con tank top de palmerita bordada a mano y falda de colores"),
];

/** Encuadre 7:4 igual al del pop-up, así el bordado sale completo. */
/** Pop-up del end of year sale (distinta a la del pop-up del 10%). */
export const SALE_PHOTO = p("sale-eoy-beads.jpg", "T-shirt blanco bordado a mano con galleta de jengibre, bastón de caramelo, copo de nieve y bola navideña en mostacillas y perlas, entrehilos Panamá");

export const POPUP = p("popup-bordado-xmas.jpg", "Galleta de jengibre, bastón, copo de nieve y bola navideña bordados a mano en mostacillas y perlas sobre un t-shirt blanco");

/** Imagen para compartir en redes (Open Graph) de la portada. */
export const OG_IMAGE = HERO.xmas[2];

