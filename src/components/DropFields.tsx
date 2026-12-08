import type { Drop } from "@/lib/types";

export function DropFields({ d }: { d?: Drop }) {
  return (
    <>
      <input name="name" required defaultValue={d?.name} placeholder="Nombre (ej. XMAS DROP)" className="input md:col-span-2" />
      <input type="date" name="start_date" defaultValue={d?.start_date ?? ""} className="input" />
      <input type="date" name="end_date" defaultValue={d?.end_date ?? ""} className="input" />
      <input name="goal_units" type="number" defaultValue={d?.goal_units ?? ""} placeholder="Meta de piezas" className="input" />
      <select name="status" defaultValue={d?.status ?? "activo"} className="input">
        <option value="planeado">Planeado</option><option value="activo">Activo</option><option value="cerrado">Cerrado</option>
      </select>
      <input name="notes" defaultValue={d?.notes ?? ""} placeholder="Notas" className="input md:col-span-2" />
    </>
  );
}

