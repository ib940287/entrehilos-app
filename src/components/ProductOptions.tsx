/** Opciones de un <select> de productos, separadas en Colección (stock) y Custom made. */
export function ProductOptions<T extends { id: string; name: string; line?: string | null }>({
  products, label = (p) => p.name,
}: { products: T[]; label?: (p: T) => string }) {
  const coleccion = products.filter((p) => p.line === "coleccion");
  const custom = products.filter((p) => p.line !== "coleccion");
  return (
    <>
      {coleccion.length > 0 && (
        <optgroup label="Colección EntreHilos (de stock)">
          {coleccion.map((p) => <option key={p.id} value={p.id}>{label(p)}</option>)}
        </optgroup>
      )}
      {custom.length > 0 && (
        <optgroup label="Custom made (pedido único)">
          {custom.map((p) => <option key={p.id} value={p.id}>{label(p)}</option>)}
        </optgroup>
      )}
    </>
  );
}
