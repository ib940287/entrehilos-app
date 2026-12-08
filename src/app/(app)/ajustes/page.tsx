import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/ui";
import { addMember, changePassword, toggleMember } from "./actions";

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
      <form action={changePassword} className="card mt-6 grid gap-2 p-4">
        <h2 className="h2">Cambiar mi contraseña</h2>
        <input name="password" type="password" minLength={8} required placeholder="Nueva contraseña" className="input" autoComplete="new-password" />
        <input name="confirm" type="password" minLength={8} required placeholder="Repítela" className="input" autoComplete="new-password" />
        <button className="btn-primary w-fit">Guardar contraseña</button>
      </form>
      <p className="mt-6 text-sm text-gris">
        Para dar acceso a otro socio: se crea su usuario en Supabase → Authentication → Users → &quot;Add user&quot; y se agrega su correo a la tabla app_users. Sin ese paso no ve ningún dato.
      </p>
    </div>
  );
}
