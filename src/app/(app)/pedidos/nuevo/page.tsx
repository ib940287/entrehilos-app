import { createClient } from "@/lib/supabase/server";
import { OrderFields } from "@/components/OrderFields";
import { ItemsEditor } from "@/components/ItemsEditor";
import { PageHeader } from "@/components/ui";
import { createOrder } from "../actions";
import { ActionForm } from "@/components/ActionForm";
import { deliveryFee } from "@/lib/shop";

export default async function NuevoPedido() {
  const supabase = await createClient();
  const [{ data: customers }, { data: drops }, { data: products }, { data: team }] = await Promise.all([
    supabase.from("customers").select("id,name").order("name"),
    supabase.from("drops").select("id,name").neq("status", "cerrado").order("created_at", { ascending: false }),
    supabase.from("products").select("id,name,price,design,line").eq("active", true).order("name"),
    supabase.from("team_members").select("id,name").eq("active", true).order("name"),
  ]);
  return (
    <div>
      <PageHeader title="Nuevo pedido" subtitle="un pedido puede tener varias piezas" />
      <ActionForm action={createOrder} success="Pedido creado" className="space-y-6">
        <section className="card p-5"><OrderFields customers={customers ?? []} drops={drops ?? []} fee={deliveryFee()} /></section>
        <section className="card p-5">
          <h2 className="h2 mb-3">Piezas</h2>
          <ItemsEditor products={(products ?? []).map((p) => ({ ...p, price: Number(p.price) }))} team={team ?? []} />
        </section>
        <button className="btn-primary w-full md:w-auto">Guardar pedido</button>
      </ActionForm>
    </div>
  );
}
