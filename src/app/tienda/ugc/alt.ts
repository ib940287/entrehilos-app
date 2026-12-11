/** Texto alternativo de una foto de clienta (sirve en servidor y navegador). */
export function photoAlt(p: { customer_name: string | null; product_name: string | null }) {
  const who = p.customer_name ? `${p.customer_name} usando` : "Clienta usando";
  return `${who} ${p.product_name ?? "su pieza entrehilos"}, bordada a mano en Panamá`;
}
