import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Nav, SectionTabs } from "@/components/Nav";
import { QuickAdd } from "@/components/QuickAdd";
import { Toaster } from "@/components/toast";
import { deliveryFee, interiorFee } from "@/lib/shop";

// El app interno nunca se indexa en Google.
export const metadata: Metadata = { title: "entrehilos · Socios", robots: { index: false, follow: false } };

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/login");
  const [{ data: products }, { data: team }, { data: drops }] = await Promise.all([
    supabase.from("products").select("id, name, price, sizes, line").eq("active", true).order("name"),
    supabase.from("team_members").select("name").eq("active", true).order("name"),
    supabase.from("drops").select("id, name").order("created_at", { ascending: false }),
  ]);
  return (
    <div className="min-h-screen">
      <Nav email={String(data.claims.email ?? "")} />
      <main className="mx-auto max-w-6xl px-4 pb-40 pt-4 md:ml-56 md:px-8 md:pb-10 md:pt-8">
        <SectionTabs />
        {children}
      </main>
      <QuickAdd
        products={(products ?? []).map((p) => ({ ...p, price: Number(p.price), sizes: p.sizes ?? [] }))}
        payers={["entrehilos", ...(team ?? []).map((t) => t.name)]}
        drops={drops ?? []}
        fee={deliveryFee()}
        interior={interiorFee()}
      />
      <Toaster />
    </div>
  );
}
