import { createClient } from "@/lib/supabase/server";
import { Nav } from "@/components/Nav";

/** Páginas internas del pop-up (crear, resumen) con la barra de navegación; la vitrina va sin barra. */
export async function WithNav({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  return (
    <>
      <Nav email={String(data?.claims?.email ?? "")} />
      <div className="pb-28 md:pb-0 md:pl-56">{children}</div>
    </>
  );
}
