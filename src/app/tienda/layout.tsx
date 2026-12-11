import { ShopHeader, type ShopNavItem } from "./ShopHeader";
import { KIND_PLURAL, publicProducts } from "./shop-data";
import { WelcomePopup } from "./WelcomePopup";
import { publicUgc } from "@/lib/ugc";

const IG = process.env.NEXT_PUBLIC_INSTAGRAM ?? "entrehilos.pa";
const WA = process.env.NEXT_PUBLIC_WHATSAPP;

export default async function TiendaLayout({ children }: LayoutProps<"/tienda">) {
  const [products, ugc] = await Promise.all([publicProducts(), publicUgc()]);
  const hasClientas = ugc.photos.length > 0 || ugc.reviews.length > 0;
  const kinds = [...new Set(products.filter((p) => p.line === "coleccion").map((p) => p.kind))];
  const nav: ShopNavItem[] = [
    { href: "/?ver=coleccion", label: "Colección" },
    ...kinds.map((k) => ({ href: `/?tipo=${k}`, label: KIND_PLURAL[k] ?? k })),
    ...(products.some((p) => p.line !== "coleccion") ? [{ href: "/?ver=custom", label: "Custom a pedido" }] : []),
    ...(hasClientas ? [{ href: "/clientas", label: "Clientas" }] : []),
    { href: "/tienda/carrito", label: "Carrito" },
  ];

  const popupImage = (products.find((p) => p.line === "coleccion" && p.image_url) ?? products.find((p) => p.image_url))?.image_url ?? null;

  return (
    <div className="min-h-screen bg-white text-tinta">
      <WelcomePopup image={popupImage} />
      <ShopHeader nav={nav} instagram={IG} whatsapp={WA} />
      {children}
      <footer className="mt-16 bg-crema px-4 py-12">
        <div className="mx-auto max-w-6xl space-y-6">
          <div>
            <h2 className="text-xs font-semibold uppercase tracking-[0.2em]">Hecho a mano en Panamá</h2>
            <p className="mt-2 max-w-md text-sm text-gris">Cada pieza se borda a mano, una por una. Por eso ninguna queda exactamente igual a otra.</p>
          </div>
          <div className="flex gap-5 text-sm">
            {hasClientas && <a href="/clientas" className="underline underline-offset-4">Clientas y reseñas</a>}
            <a href={`https://instagram.com/${IG}`} className="underline underline-offset-4">Instagram</a>
            {WA && <a href={`https://wa.me/${WA}`} className="underline underline-offset-4">WhatsApp</a>}
          </div>
          <div className="flex flex-wrap items-center gap-2 text-[11px] text-gris">
            {["Visa", "Mastercard"].map((c) => <span key={c} className="border border-black/15 px-2 py-0.5">{c}</span>)}
            <span>Pago seguro con CuboPago</span>
          </div>
          <div className="flex items-center justify-between text-xs text-gris">
            <p>© {new Date().getFullYear()} EntreHilos</p>
            <a href="/login" rel="nofollow" className="opacity-50 hover:opacity-100">Acceso</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
