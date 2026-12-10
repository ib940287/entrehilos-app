import Link from "next/link";
import { CartButton } from "./CartButton";

const IG = process.env.NEXT_PUBLIC_INSTAGRAM ?? "entrehilos.pa";

export default function TiendaLayout({ children }: LayoutProps<"/tienda">) {
  return (
    <div className="min-h-screen bg-crema">
      <div className="sticky top-0 z-20 bg-fucsia/95 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-2">
          <Link href="/tienda" className="text-2xl">
            <span className="font-serif font-bold text-white">entre</span><span className="font-serif italic font-bold text-lima">hilos</span>
          </Link>
          <CartButton />
        </div>
      </div>
      {children}
      <footer className="py-10 text-center text-sm text-gris">
        <a href={`https://instagram.com/${IG}`} className="text-fucsia">@{IG}</a> · made in pty ✿
      </footer>
    </div>
  );
}
