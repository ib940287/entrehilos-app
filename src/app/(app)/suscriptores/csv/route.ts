import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { todayISO } from "@/lib/format";

const cell = (v: unknown) => {
  const s = v == null ? "" : String(v);
  // Evita que Excel interprete una celda como fórmula.
  const safe = /^[=+\-@]/.test(s) && !/^\+\d/.test(s) ? `'${s}` : s;
  return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

/** Base de correos de la tienda en CSV (abre en Excel / Google Sheets / Mailchimp). */
export async function GET() {
  const supabase = await createClient();
  const { data, error } = await supabase.from("subscribers").select("email, phone, discount_code, code_used_at, created_at").order("created_at", { ascending: false });
  if (error) return new NextResponse("No disponible", { status: 403 });
  const rows = [
    ["correo", "telefono", "codigo", "codigo_usado", "fecha_registro"],
    ...(data ?? []).map((s) => [s.email, s.phone, s.discount_code, s.code_used_at ? s.code_used_at.slice(0, 10) : "", s.created_at.slice(0, 10)]),
  ];
  const csv = "﻿" + rows.map((r) => r.map(cell).join(",")).join("\r\n");
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="entrehilos-correos-${todayISO()}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
