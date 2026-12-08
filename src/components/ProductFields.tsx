import { PRODUCT_KINDS } from "@/lib/constants";
import type { Product } from "@/lib/types";

export function ProductFields({ p, drops }: { p?: Product; drops: { id: string; name: string }[] }) {
  return (
    <div className="grid gap-3 md:grid-cols-2">
      <div className="md:col-span-2"><label className="label">Nombre</label><input name="name" required defaultValue={p?.name} className="input" placeholder="ej. T-shirt oversize · Merry little things" /></div>
      <div>
        <label className="label">Tipo</label>
        <select name="kind" defaultValue={p?.kind ?? "tshirt"} className="input">
          {PRODUCT_KINDS.map((k) => <option key={k.key} value={k.key}>{k.label}</option>)}
        </select>
      </div>
      <div><label className="label">Diseño</label><input name="design" defaultValue={p?.design ?? ""} className="input" placeholder="palmera, coco, custom…" /></div>
      <div>
        <label className="label">Drop</label>
        <select name="drop_id" defaultValue={p?.drop_id ?? ""} className="input">
          <option value="">Ninguno (permanente / custom)</option>
          {drops.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
        </select>
      </div>
      <div><label className="label">Precio de venta ($)</label><input name="price" inputMode="decimal" defaultValue={p?.price ?? ""} className="input" /></div>
      <div><label className="label">Mano de obra por pieza ($)</label><input name="labor_cost" inputMode="decimal" defaultValue={p?.labor_cost ?? ""} className="input" placeholder="bordado / armado" /></div>
      <div><label className="label">Tallas (separadas por coma)</label><input name="sizes" defaultValue={p?.sizes?.join(", ") ?? ""} className="input" placeholder="regular fit, oversize fit, kids" /></div>
      <div>
        <label className="label">Stock disponible</label>
        <div className="flex items-center gap-3">
          <input name="stock" type="number" min={0} defaultValue={p?.stock ?? ""} className="input w-28" />
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="made_to_order" defaultChecked={p ? p.stock === null : true} className="h-4 w-4 accent-fucsia" />Hecho a pedido</label>
        </div>
      </div>
      <div className="md:col-span-2"><label className="label">Link de Cuanto App</label><input name="cuanto_url" type="url" defaultValue={p?.cuanto_url ?? ""} className="input" placeholder="https://mercadito.cuanto.app/..." /></div>
      <div className="md:col-span-2"><label className="label">Descripción (se ve en la tienda)</label><textarea name="description" rows={2} defaultValue={p?.description ?? ""} className="input" /></div>
      <div><label className="label">Foto</label><input name="image" type="file" accept="image/*" className="input" /></div>
      <div className="flex flex-col justify-end gap-2 pb-2 text-sm">
        <label className="flex items-center gap-2"><input type="checkbox" name="is_public" defaultChecked={p?.is_public} className="h-4 w-4 accent-fucsia" />Mostrar en la tienda pública</label>
        <label className="flex items-center gap-2"><input type="checkbox" name="active" value="on" defaultChecked={p ? p.active : true} className="h-4 w-4 accent-fucsia" />Activo</label>
        <input type="hidden" name="active" value="off" />
      </div>
    </div>
  );
}
