import { CUSTOM } from "./brand-photos";
import type { SeenMedia } from "./seen-on-u";

/**
 * Carrusel de la página Custom: solo diseños custom que ya hicimos (pedidos únicos de clientas).
 * Para agregar uno: guarda la foto en /public/marca o /public/clientas y súmala aquí.
 */
export const CUSTOM_DESIGNS: SeenMedia[] = [
  { src: "/clientas/clienta-colores-tank.jpg", alt: "Tank top blanca custom bordada con letras de colores en mostacillas" },
  { src: "/clientas/clienta-cumple-legal.jpg", alt: "Tank top blanca custom bordada legal en rojo para un cumpleaños" },
  { src: "/clientas/clienta-concierto-1.jpg", alt: "Clienta en un concierto con su tank top custom bordada en colores" },
  { src: "/clientas/clienta-tank-celeste.jpg", alt: "Tank top celeste custom bordada con un círculo de mostacillas blancas" },
  { src: "/clientas/clienta-concierto-2.jpg", alt: "Dos clientas con tank tops custom iguales bordadas para un concierto" },
  ...CUSTOM.slice(0, 2).map((p) => ({ src: p.src, alt: p.alt })),
  { src: "/clientas/clienta-escudos.jpg", alt: "Escudos bordados a mano en mostacillas sobre t-shirts blancos, pedido custom" },
  { src: "/productos/custom-nombre-dra.jpg", alt: "Bordado custom con nombre de doctora en mostacillas sobre prenda de la clienta" },
  ...CUSTOM.slice(2, 4).map((p) => ({ src: p.src, alt: p.alt })),
  { src: "/clientas/video-5.mp4", poster: "/clientas/video-5.jpg", video: true, alt: "Detalle de escudos custom bordados a mano en mostacillas" },
  { src: "/clientas/clienta-wife-1.jpg", alt: "Clienta con su tank top custom Wife of the party" },
  ...CUSTOM.slice(4).map((p) => ({ src: p.src, alt: p.alt })),
  { src: "/clientas/clienta-brasil.jpg", alt: "Top azul custom bordado con la bandera de Brasil" },
];
