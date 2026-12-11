import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Toaster } from "@/components/toast";

export const metadata: Metadata = { title: "EntreHilos · Pop-Up", robots: { index: false, follow: false } };

export default async function PopupLayout({ children }: LayoutProps<"/popup">) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/login");
  return (
    <div className="min-h-screen bg-crema">
      {children}
      <Toaster />
    </div>
  );
}
