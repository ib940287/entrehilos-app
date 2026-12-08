import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/ui";
import { Simulator, type SimProduct, type SimMaterial } from "@/components/Simulator";

export default async function SimuladorPage({ searchParams }: PageProps<"/simulador">) {
  const { drop } = await searchParams;
  const supabase = await createClient();
  const [{ data: products }, { data: recipes }, { data: materials }, { data: drops }, { data: scenarios }] = await Promise.all([
    supabase.from("products").select("id,name,price,labor_cost,drop_id").eq("active", true).order("name"),
    supabase.from("product_materials").select("product_id, material_id, qty"),
    supabase.from("materials").select("id,name,unit,unit_cost,supplier").order("name"),
    supabase.from("drops").select("id,name").order("created_at", { ascending: false }),
    supabase.from("scenarios").select("*").order("created_at", { ascending: false }),
  ]);
  const simProducts: SimProduct[] = (products ?? []).map((p) => ({
    id: p.id,
    name: p.name,
    price: Number(p.price),
    labor: Number(p.labor_cost),
    drop_id: p.drop_id,
    recipe: (recipes ?? []).filter((r) => r.product_id === p.id).map((r) => ({ material_id: r.material_id, qty: Number(r.qty) })),
  }));
  const simMaterials: SimMaterial[] = (materials ?? []).map((m) => ({ id: m.id, name: m.name, unit: m.unit, cost: Number(m.unit_cost), supplier: m.supplier }));
  return (
    <div>
      <PageHeader title="Simulador" subtitle="¿y si sube el precio de los beads? ¿y si encuentro otro proveedor?" />
      <Simulator
        products={simProducts}
        materials={simMaterials}
        drops={drops ?? []}
        initialDrop={(drop as string) ?? ""}
        scenarios={(scenarios ?? []).map((s) => ({ id: s.id, name: s.name, created_at: s.created_at, data: s.data }))}
      />
    </div>
  );
}
