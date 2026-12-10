import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * Cliente con la llave secreta (ignora RLS). Solo para lo que pasa sin sesión de socio:
 * el link de pago público de la clienta y el aviso de pago de CuboPago.
 * Devuelve null si SUPABASE_SECRET_KEY no está configurada.
 */
export function createAdminClient(): SupabaseClient | null {
  const key = process.env.SUPABASE_SECRET_KEY;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!key || !url) return null;
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    // Sin caché ni "memoización" de Next: aquí se vuelve a leer un pago justo después de confirmarlo.
    global: { fetch: (input, init) => fetch(input, { ...init, cache: "no-store", signal: init?.signal ?? new AbortController().signal }) },
  });
}
