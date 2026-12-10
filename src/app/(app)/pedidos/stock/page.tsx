import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/ui";
import { StockForm } from "@/components/StockForm";

export default async function NuevaProduccionStock({ searchParams }: PageProps<"/pedidos/stock">) {
  const { producto } = await searchParams;
  const supabase = await createClient();
  const [{ data: products }, { data: team }] = await Promise.all([
    supabase.from("products").select("id, name, sizes, stock").eq("active", true).eq("line", "coleccion").order("name"),
    supabase.from("team_members").select("id, name").eq("active", true).order("name"),
  ]);
  return (
    <div className="max-w-4xl">
      <Link href="/pedidos?tipo=stock" className="text-sm text-gris">← Pedidos</Link>
      <PageHeader title="Producir para stock" subtitle="piezas que se hacen sin pedido, para tener en inventario" />
      <p className="mb-4 rounded-2xl bg-lavanda-50 p-4 text-sm text-lavanda">
        Pasan por las mismas etapas del tablero (Nuevo → En bordado → Empacado). Cuando la marcas como terminada, se suma sola al stock de esa talla en Inventario. Solo aparece la Colección: lo custom se hace por pedido.
      </p>
      <div className="card p-5">
        <StockForm
          products={(products ?? []).map((p) => ({ ...p, sizes: p.sizes ?? [] }))}
          team={team ?? []}
          initialProduct={typeof producto === "string" ? producto : undefined}
        />
      </div>
    </div>
  );
}
