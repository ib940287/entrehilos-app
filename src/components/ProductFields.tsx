import { COLLECTIONS, PRODUCT_KINDS, PRODUCT_LINES } from "@/lib/constants";
import type { Product } from "@/lib/types";
import { PhotoInput } from "./PhotoInput";

export function ProductFields({ p, drops }: { p?: Product; drops: { id: string; name: string }[] }) {
  const line = p?.line ?? "coleccion";
  return (
    <div className="grid gap-3 md:grid-cols-2">
      <fieldset className="md:col-span-2">
        <legend className="label">¿Qué es?</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {PRODUCT_LINES.map((l) => (
            <label key={l.key} className="flex cursor-pointer gap-3 rounded-2xl p-3 ring-1 ring-black/10 has-[:checked]:bg-fucsia-50 has-[:checked]:ring-fucsia">
              <input type="radio" name="line" value={l.key} defaultChecked={line === l.key} className="mt-1 h-4 w-4 accent-fucsia" />
              <span><span className="block font-medium">{l.label}</span><span className="block text-xs text-gris">{l.hint}</span></span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="md:col-span-2"><label className="label">Nombre</label><input name="name" required defaultValue={p?.name} className="input" placeholder="ej. Panamá · T-shirt  (o para custom: Canvas tote)" /></div>
      <div>
        <label className="label">Tipo de prenda</label>
        <select name="kind" defaultValue={p?.kind ?? "tshirt"} className="input">
          {PRODUCT_KINDS.map((k) => <option key={k.key} value={k.key}>{k.label}</option>)}
        </select>
      </div>
      <div><label className="label">Diseño</label><input name="design" defaultValue={p?.design ?? ""} className="input" placeholder="panamá, palmerita, vida… (vacío si es custom)" /></div>
      <div><label className="label">Precio de venta ($)</label><input name="price" inputMode="decimal" defaultValue={p?.price ?? ""} className="input" /></div>
      <div><label className="label">Mano de obra por pieza ($)</label><input name="labor_cost" inputMode="decimal" defaultValue={p?.labor_cost ?? ""} className="input" placeholder="bordado / armado" /></div>
      <div className="md:col-span-2">
        <label className="label">Tallas (separadas por coma)</label>
        <input name="sizes" defaultValue={p?.sizes?.join(", ") ?? ""} className="input" placeholder="regular fit, oversize fit  ·  S, M, L  ·  única" />
        <p className="mt-1 text-xs text-gris">En la Colección, cada talla lleva su propio conteo de stock.</p>
      </div>
      <div>
        <label className="label">Colección en la tienda</label>
        <select name="collection" defaultValue={p?.collection ?? ""} className="input">
          <option value="">Ninguna (sale en “más piezas”)</option>
          {COLLECTIONS.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
        </select>
      </div>
      <div>
        <label className="label">Drop (opcional)</label>
        <select name="drop_id" defaultValue={p?.drop_id ?? ""} className="input">
          <option value="">Ninguno</option>
          {drops.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
        </select>
      </div>
      <div className="md:col-span-2"><label className="label">Descripción (se ve en la tienda)</label><textarea name="description" rows={2} defaultValue={p?.description ?? ""} className="input" /></div>
      <fieldset className="grid gap-3 rounded-2xl p-3 ring-1 ring-black/10 has-[:checked]:bg-lavanda-50 has-[:checked]:ring-lavanda md:col-span-2 md:grid-cols-2">
        <label className="flex cursor-pointer gap-3 md:col-span-2">
          <input type="checkbox" name="preorder" defaultChecked={!!p?.preorder} className="mt-1 h-4 w-4 accent-fucsia" />
          <span>
            <span className="block font-medium">Pre-order</span>
            <span className="block text-xs text-gris">Sale en la tienda con el tag “pre-order” y se puede comprar aunque no haya stock. Se entrega a futuro. Solo para la Colección.</span>
          </span>
        </label>
        <div>
          <label className="label">Entrega estimada (opcional)</label>
          <input type="date" name="preorder_date" defaultValue={p?.preorder_date ?? ""} className="input" />
        </div>
      </fieldset>
      {p ? (
        <p className="self-end pb-2 text-sm text-gris">Las fotos se cambian arriba, en <a href="#fotos" className="underline">Fotos</a>.</p>
      ) : (
        <div><label className="label">Foto principal</label><PhotoInput name="image" /><p className="mt-1 text-xs text-gris">Al guardar puedes agregar más fotos.</p></div>
      )}
      <div className="flex flex-col justify-end gap-2 pb-2 text-sm">
        <label className="flex items-center gap-2"><input type="checkbox" name="is_public" defaultChecked={p?.is_public} className="h-4 w-4 accent-fucsia" />Mostrar en la tienda pública</label>
        <label className="flex items-center gap-2"><input type="checkbox" name="active" value="on" defaultChecked={p ? p.active : true} className="h-4 w-4 accent-fucsia" />Activo</label>
        <input type="hidden" name="active" value="off" />
      </div>
    </div>
  );
}
