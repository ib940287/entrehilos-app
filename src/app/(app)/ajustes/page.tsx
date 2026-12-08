import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/ui";
import { addMember, toggleMember } from "./actions";

export default async function AjustesPage() {
  const supabase = await createClient();
  const { data } = await supabase.from("team_members").select("*").order("role").order("name");
  return (
    <div className="max-w-2xl">
      <PageHeader title="Equipo" subtitle="socios y artesanas" />
      <div className="card mb-6 divide-y divide-black/5">
        {(data ?? []).map((m) => (
          <div key={m.id} className={`flex items-center justify-between p-4 ${m.active ? "" : "opacity-50"}`}>
            <div>
              <div className="font-medium">{m.name}</div>
              <div className="text-xs text-gris">{m.role === "socio" ? "Socio · paga gastos y puede recibir reembolsos" : "Artesana · se le asignan piezas"}</div>
            </div>
            <form action={toggleMember.bind(null, m.id, !m.active)}>
              <button className="btn-ghost btn-sm">{m.active ? "Desactivar" : "Activar"}</button>
            </form>
          </div>
        ))}
      </div>
      <form action={addMember} className="card flex flex-wrap gap-2 p-4">
        <input name="name" required placeholder="Nombre" className="input flex-1" />
        <select name="role" className="input w-auto"><option value="artesana">Artesana</option><option value="socio">Socio</option></select>
        <button className="btn-primary">Agregar</button>
      </form>
      <p className="mt-6 text-sm text-gris">
        Para dar acceso al app a un socio, se crea su usuario en Supabase → Authentication → Users → &quot;Add user&quot; (correo y contraseña). Los registros públicos están apagados, así que nadie más puede entrar.
      </p>
    </div>
  );
}
