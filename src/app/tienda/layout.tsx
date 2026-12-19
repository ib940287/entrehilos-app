import Link from "next/link";
import { kindPath, viewPath } from "@/lib/landings";
import { ShopHeader, type ShopNavItem } from "./ShopHeader";
import { KIND_PLURAL, publicProducts, shopKinds } from "./shop-data";
import { WelcomePopup } from "./WelcomePopup";
import { SalePopup } from "./SalePopup";
import { publicUgc } from "@/lib/ugc";
import { POPUP, SALE_PHOTO } from "./brand-photos";
import { SEEN_ON_U } from "./seen-on-u";
import { COLLECTIONS } from "@/lib/constants";
import { GoogleTag } from "@/components/GoogleTag";
import { SiteTracker } from "@/components/SiteTracker";

const IG = process.env.NEXT_PUBLIC_INSTAGRAM ?? "entrehilos.pa";
const WA = process.env.NEXT_PUBLIC_WHATSAPP;

export default async function TiendaLayout({ children }: LayoutProps<"/tienda">) {
  const [products, ugc] = await Promise.all([publicProducts(), publicUgc()]);
  const hasClientas = ugc.photos.length > 0 || ugc.reviews.length > 0 || SEEN_ON_U.length > 0;
  const coleccion = products.filter((p) => p.line === "coleccion");
  const kinds = shopKinds(products);
  const cols = COLLECTIONS.filter((c) => coleccion.some((p) => p.collection === c.key));
  // Menú: Collections y Products son desplegables para que no se vea tan largo.
  const nav: ShopNavItem[] = [
    { href: viewPath("coleccion"), label: "Collections", children: cols.map((c) => ({ href: `/?col=${c.key}`, label: c.label })) },
    { href: viewPath("todo"), label: "Products", children: kinds.map((k) => ({ href: kindPath(k), label: KIND_PLURAL[k] ?? k })) },
    { href: viewPath("custom"), label: "Custom order" },
    { href: viewPath("regalos"), label: "Gifts" },
    ...(hasClientas ? [{ href: "/clientas", label: "As seen on…" }] : []),
    { href: "/pedido", label: "Track your order" },
    { href: "/tienda/carrito", label: "Cart" },
  ];
  const footerLinks = nav.flatMap((n) => n.children ?? [n]).filter((n) => n.href !== "/tienda/carrito" && n.href !== "/pedido");

  return (
    <div className="min-h-screen bg-crema text-tinta">
      <GoogleTag />
      <SiteTracker />
      <WelcomePopup image={POPUP.src} alt={POPUP.alt} />
      <SalePopup image={SALE_PHOTO.src} alt={SALE_PHOTO.alt} />
      <ShopHeader nav={nav} instagram={IG} whatsapp={WA} />
      {children}
      <footer className="mt-0 bg-tinta px-4 pb-8 pt-14 text-white/80 md:px-8">
        <div className="mx-auto grid max-w-7xl gap-10 md:grid-cols-[2fr_1fr_1fr_1fr]">
          <div>
            <Link href="/" className="text-4xl leading-none" aria-label="entrehilos, inicio">
              <span className="font-serif font-bold text-fucsia">entre</span><span className="font-serif font-bold italic text-lima">hilos</span>
            </Link>
            <p className="mt-4 font-serif text-xl italic lowercase text-white">para las que no nacieron para vestirse básicas.</p>
            <p className="mt-2 max-w-sm text-sm">Bordado a mano en Panamá, en pocas piezas. Cada una se cose bead by bead, y muchas se hacen solo para ti.</p>
          </div>
          <div>
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.25em] text-white">Tienda</h2>
            <ul className="mt-4 space-y-2 text-sm">
              {footerLinks.map((n) => <li key={n.href}><Link href={n.href} className="hover:text-white">{n.label}</Link></li>)}
            </ul>
          </div>
          <div>
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.25em] text-white">Detalles</h2>
            <ul className="mt-4 space-y-2 text-sm">
              {hasClientas && <li><Link href="/clientas" className="hover:text-white">Clientas y reseñas</Link></li>}
              <li><Link href="/tienda/carrito" className="hover:text-white">Carrito</Link></li>
              <li><Link href="/pedido" className="hover:text-white">Sigue tu pedido</Link></li>
              <li><Link href="/cambios-y-devoluciones" className="hover:text-white">Cambios y devoluciones</Link></li>
              <li>Retiro gratis en El Cangrejo o Tumba Muerto</li>
              <li>Delivery en Ciudad de Panamá</li>
            </ul>
          </div>
          <div>
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.25em] text-white">Hablemos</h2>
            <ul className="mt-4 space-y-2 text-sm">
              <li><a href={`https://instagram.com/${IG}`} className="hover:text-white">Instagram @{IG}</a></li>
              {WA && <li><a href={`https://wa.me/${WA}`} className="hover:text-white">WhatsApp</a></li>}
              <li>Panamá</li>
            </ul>
          </div>
        </div>
        <div className="mx-auto mt-12 flex max-w-7xl flex-wrap items-center justify-between gap-3 border-t border-white/15 pt-6 text-xs">
          <p>© {new Date().getFullYear()} entrehilos. Hecho a mano en Panamá.</p>
          <div className="flex items-center gap-2">
            {["Visa", "Mastercard"].map((c) => <span key={c} className="rounded border border-white/25 px-2 py-0.5">{c}</span>)}
            <span>Pago seguro con CuboPago</span>
            <a href="/login" rel="nofollow" className="ml-3 opacity-50 hover:opacity-100">Acceso</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
