/**
 * Fotos y videos que las clientas nos mandaron para "seen on u" (viven en /public/clientas).
 * Para agregar: guarda el archivo en /public/clientas y súmalo aquí. Las fotos subidas desde el admin
 * (Productos → Clientas) salen antes que estas.
 */
export type SeenMedia = { src: string; alt: string; video?: boolean; poster?: string; handle?: string; /** false = no sale en el reel de la portada (sí en "seen on u"). */ reel?: boolean };

const ph = (file: string, alt: string, opts: Partial<SeenMedia> = {}): SeenMedia => ({ src: `/clientas/${file}`, alt, ...opts });
const vid = (n: number, alt: string): SeenMedia => ({ src: `/clientas/video-${n}.mp4`, poster: `/clientas/video-${n}.jpg`, alt, video: true });

export const SEEN_ON_U: SeenMedia[] = [
  ph("clienta-colores-tank.jpg", "Clienta con tank top blanca bordada con letras de colores en mostacillas"),
  ph("clienta-cumple-legal.jpg", "Clienta en su cumpleaños con tank top blanca bordada legal en rojo"),
  ph("clienta-concierto-1.jpg", "Clienta en un concierto con tank top blanca bordada en colores", { reel: false }),
  ph("clienta-concierto-2.jpg", "Dos clientas en un concierto con tank tops blancas bordadas en colores", { reel: false }),
  ph("clienta-tank-celeste.jpg", "Clienta con tank top celeste bordada con un círculo de mostacillas blancas", { reel: false }),
  vid(2, "Clienta mostrando su tote de denim y t-shirt bordados con la frase la ocasión especial es hoy"),
  ph("clienta-wife-1.jpg", "Clienta con tank top bordada Wife of the party y jeans", { reel: false }),
  ph("clienta-frase-2.jpg", "Clienta en Foz do Iguaçu con t-shirt bordado lo malo siempre se sabe y lo bueno nunca se cuenta"),
  vid(1, "Clienta con t-shirt blanco bordado con flores de colores"),
  ph("clienta-palmera-1.jpg", "Clienta con tank top blanca bordada con una palmera"),
  ph("clienta-brasil.jpg", "Clienta con top azul bordado con la bandera de Brasil"),
  vid(3, "Clienta abriendo su bolsa de regalo bordada"),
  ph("clienta-frase-colores.jpg", "Clienta con t-shirt blanco con frase bordada en letras de colores", { reel: false }),
  ph("clienta-frase-1.jpg", "Clienta al atardecer con t-shirt bordado con frase en mostacillas rojas", { reel: false }),
  ph("clienta-bandera.jpg", "T-shirt blanco con la bandera de Panamá bordada en mostacillas, puesto por una clienta", { reel: false }),
  vid(4, "Unboxing del empaque entrehilos con la tarjeta y el papel de seda"),
  ph("clienta-palmera-2.jpg", "Clienta con tank top de palmerita bordada frente a un espejo", { reel: false }),
  ph("clienta-wife-2.jpg", "Clienta con café y tank top Wife of the party bordada", { reel: false }),
  ph("clienta-escudos.jpg", "Escudos bordados en mostacillas en t-shirts blancos, pedido de una clienta", { reel: false }),
  vid(5, "Detalle de escudos bordados a mano en mostacillas"),
  ph("clienta-frase-3.jpg", "Clienta con lentes de sol y t-shirt bordado lo malo siempre se sabe", { reel: false }),
  ph("clienta-playa.jpg", "T-shirt bordado de una clienta en la playa", { reel: false }),
  ph("clienta-palmera-3.jpg", "Clienta bailando con tank top de palmerita bordada", { reel: false }),
];

/** Video vertical para el teléfono de la portada mientras no se suba uno desde el admin. */
export const DEFAULT_REEL = { video: "/clientas/video-2.mp4", poster: "/clientas/video-2.jpg" };
