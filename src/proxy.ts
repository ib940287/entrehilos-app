import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { LANDING_BY_SLUG, landingFor } from "@/lib/landings";

// La raíz "/" es la tienda pública (se sirve desde /tienda). El app interno de socios vive en /admin y
// demás rutas internas: refresca la sesión de Supabase y protege todo excepto la tienda, /login,
// el link de pago (/pagar) y el aviso de CuboPago.
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  // Páginas con URL para Google (/t-shirts-bordados, /regalos-hechos-a-mano…): se sirven desde /tienda?tipo=… / ?ver=…
  const landing = LANDING_BY_SLUG.get(pathname.slice(1).replace(/\/+$/, ""));
  if (landing) {
    const url = request.nextUrl.clone();
    url.pathname = "/tienda";
    for (const [k, v] of Object.entries(landing.query)) url.searchParams.set(k, v);
    return NextResponse.rewrite(url);
  }
  // Links viejos /?tipo=tshirt, /?ver=custom (o /tienda?…) van a su URL nueva, conservando el resto (#solicitud lo mantiene el navegador).
  if (pathname === "/" || pathname === "/tienda") {
    const sp = request.nextUrl.searchParams;
    const target = landingFor({ tipo: sp.get("tipo") ?? undefined, ver: sp.get("tipo") ? undefined : sp.get("ver") ?? undefined });
    if (target) {
      const url = request.nextUrl.clone();
      url.pathname = `/${target.slug}`;
      url.searchParams.delete("tipo");
      url.searchParams.delete("ver");
      return NextResponse.redirect(url, 308);
    }
  }
  if (pathname === "/") {
    const url = request.nextUrl.clone();
    url.pathname = "/tienda";
    return NextResponse.rewrite(url);
  }
  // Links viejos a /tienda (QR, Instagram) van a la raíz, conservando ?ver= / ?tipo=.
  if (pathname === "/tienda") {
    const url = request.nextUrl.clone();
    url.pathname = "/";
    return NextResponse.redirect(url, 308);
  }
  // Fotos y reseñas de clientas: URL corta /clientas (se sirve desde /tienda/clientas).
  if (pathname === "/clientas") {
    const url = request.nextUrl.clone();
    url.pathname = "/tienda/clientas";
    return NextResponse.rewrite(url);
  }
  // Política de cambios y devoluciones: URL corta (se sirve desde /tienda/devoluciones).
  if (pathname === "/cambios-y-devoluciones") {
    const url = request.nextUrl.clone();
    url.pathname = "/tienda/devoluciones";
    return NextResponse.rewrite(url);
  }
  if (pathname === "/tienda/devoluciones") {
    const url = request.nextUrl.clone();
    url.pathname = "/cambios-y-devoluciones";
    return NextResponse.redirect(url, 308);
  }
  if (pathname === "/tienda/clientas") {
    const url = request.nextUrl.clone();
    url.pathname = "/clientas";
    return NextResponse.redirect(url, 308);
  }
  // Seguimiento de pedido: URL corta /pedido y /pedido/<token> (se sirve desde /tienda/pedido).
  if (pathname === "/pedido" || pathname.startsWith("/pedido/")) {
    const url = request.nextUrl.clone();
    url.pathname = `/tienda${pathname}`;
    return NextResponse.rewrite(url);
  }
  if (pathname === "/tienda/pedido" || pathname.startsWith("/tienda/pedido/")) {
    const url = request.nextUrl.clone();
    url.pathname = pathname.slice("/tienda".length);
    return NextResponse.redirect(url, 308);
  }
  // Fichas, carrito y checkout de la tienda: públicas, sin tocar la sesión (más rápido).
  if (pathname.startsWith("/tienda/")) return NextResponse.next();
  // Contador de visitas de la tienda: público, sin tocar la sesión.
  if (pathname === "/api/t") return NextResponse.next();

  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
          Object.entries(headers ?? {}).forEach(([k, v]) => response.headers.set(k, v));
        },
      },
    },
  );

  const { data } = await supabase.auth.getClaims();
  const path = request.nextUrl.pathname;
  const isPublic = path.startsWith("/login") || path.startsWith("/tienda") || path.startsWith("/pagar/") || path === "/api/cubo/webhook" || path === "/manifest.webmanifest";

  if (!data?.claims && !isPublic) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    return NextResponse.redirect(url);
  }
  if (data?.claims && path === "/login") {
    const url = request.nextUrl.clone();
    url.pathname = "/admin";
    url.search = "";
    return NextResponse.redirect(url);
  }
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|robots.txt|sitemap.xml|feed.xml|brand/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|mp4|webm|mp3|m4a)$).*)"],
};
