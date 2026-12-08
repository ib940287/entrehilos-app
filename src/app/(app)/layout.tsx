import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Nav } from "@/components/Nav";
import { Toaster } from "@/components/toast";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/login");
  return (
    <div className="min-h-screen">
      <Nav email={String(data.claims.email ?? "")} />
      <main className="mx-auto max-w-6xl px-4 pb-24 pt-4 md:ml-56 md:px-8 md:pb-10 md:pt-8">{children}</main>
      <Toaster />
    </div>
  );
}
