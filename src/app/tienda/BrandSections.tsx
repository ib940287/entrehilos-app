import Link from "next/link";
import { ShopImage } from "./ShopImage";
import { CUSTOM, DETALLES, HERO, LOOKBOOK, XMAS, isXmasSeason } from "./brand-photos";

/** Portada: tres fotos en escritorio (una en celular) con el título encima. */
export function BrandHero() {
  const xmas = isXmasSeason();
  return (
    <section className="relative">
      <div className="relative h-[82vh] max-h-[760px] min-h-[460px] overflow-hidden bg-fucsia">
        {xmas ? (
          <div className="absolute inset-0 grid md:grid-cols-3">
            {HERO.xmas.map((ph, i) => (
              <div key={ph.src} className={`relative ${i === 2 ? "" : "hidden md:block"}`}>
                <ShopImage src={ph.src} alt={ph.alt} sizes="(min-width: 768px) 34vw, 100vw" priority={i === 2 || undefined} />
              </div>
            ))}
          </div>
        ) : (
          <>
            <div className="absolute inset-0 hidden md:block"><ShopImage src={HERO.regular.wide.src} alt={HERO.regular.wide.alt} sizes="100vw" priority /></div>
            <div className="absolute inset-0 md:hidden"><ShopImage src={HERO.regular.tall.src} alt={HERO.regular.tall.alt} sizes="100vw" priority /></div>
          </>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/10 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 px-6 pb-12 text-center text-white">
          <h1>
            <span className="block font-hand text-xl font-normal">{xmas ? "this xmas we don't do basic" : "bordado a mano en Panamá"}</span>
            <span className="mt-1 block font-serif text-4xl font-bold italic lowercase md:text-6xl">
              <span>entre</span><span className="text-lima">hilos</span>
            </span>
          </h1>
          <p className="mx-auto mt-2 max-w-sm text-sm text-white/90">Ropa bordada a mano en Panamá, cuenta por cuenta.</p>
          <Link href="/?ver=coleccion" className="mt-5 inline-block border border-white px-8 py-3 text-sm tracking-wide transition hover:bg-white hover:text-tinta">Ver la colección</Link>
        </div>
      </div>
    </section>
  );
}

/** Colección navideña: banner + los tres diseños. Solo en temporada. */
export function XmasSection() {
  if (!isXmasSeason()) return null;
  return (
    <section className="mx-auto mt-6 max-w-6xl px-4" aria-labelledby="xmas-titulo">
      <div className="grid gap-6 bg-fucsia-50 p-4 md:grid-cols-[5fr_7fr] md:items-center md:p-8">
        <div className="relative aspect-[4/5] overflow-hidden">
          <ShopImage src={XMAS.banner.src} alt={XMAS.banner.alt} sizes="(min-width: 768px) 40vw, 100vw" />
        </div>
        <div>
          <p className="font-hand text-lg text-lavanda">meet our xmas collection</p>
          <h2 id="xmas-titulo" className="font-serif text-3xl font-bold italic lowercase md:text-4xl">
            <span className="text-fucsia">xmas</span> drop
          </h2>
          <p className="mt-2 max-w-md text-sm text-gris">
            Galletas de jengibre, bastones, copos de nieve y arbolitos bordados a mano en mostacillas y perlas. Pocas piezas, hechas una por una para regalar (o regalarte).
          </p>
          <div className="mt-5 grid grid-cols-3 gap-2 md:gap-3">
            {XMAS.designs.map((d) => (
              <Link key={d.src} href="/?ver=coleccion" className="group block">
                <div className="relative aspect-square overflow-hidden bg-white">
                  <ShopImage src={d.src} alt={d.alt} sizes="(min-width: 768px) 18vw, 31vw" className="transition duration-500 group-hover:scale-[1.04]" />
                </div>
                <span className="sr-only">{d.name}</span>
              </Link>
            ))}
          </div>
          <div className="mt-6 max-w-xs"><Link href="/?ver=coleccion" className="shop-btn">Comprar xmas drop</Link></div>
        </div>
      </div>
    </section>
  );
}

/** Mosaico de detalles del bordado. */
export function CraftSection() {
  return (
    <section className="mx-auto mt-14 max-w-6xl px-4" aria-labelledby="hecho-a-mano">
      <div className="text-center">
        <h2 id="hecho-a-mano" className="font-serif text-3xl font-bold italic lowercase">cuenta por cuenta</h2>
        <p className="font-hand text-lg text-lavanda">cada pieza se borda a mano, una por una</p>
      </div>
      <div className="mt-6 grid grid-cols-2 gap-2 md:grid-cols-5 md:gap-3">
        {DETALLES.map((ph, i) => (
          <div key={ph.src} className={`relative overflow-hidden bg-lima-50 ${i === 0 ? "col-span-2 aspect-square md:col-span-1 md:aspect-[3/4]" : "aspect-[3/4]"}`}>
            <ShopImage src={ph.src} alt={ph.alt} sizes={i === 0 ? "(min-width: 768px) 20vw, 100vw" : "(min-width: 768px) 20vw, 50vw"} />
          </div>
        ))}
      </div>
    </section>
  );
}

/** Fila de ejemplos de bordado custom. */
export function CustomExamples() {
  return (
    <div className="mt-2 flex snap-x snap-mandatory gap-2 overflow-x-auto pb-1 [scrollbar-width:none] md:grid md:grid-cols-5 md:overflow-visible">
      {CUSTOM.map((ph) => (
        <div key={ph.src} className="relative aspect-[3/4] w-[42%] shrink-0 snap-start overflow-hidden bg-white md:w-auto">
          <ShopImage src={ph.src} alt={ph.alt} sizes="(min-width: 768px) 20vw, 42vw" />
        </div>
      ))}
    </div>
  );
}

/** Así se lleva: fotos de las piezas puestas. */
export function Lookbook() {
  return (
    <section className="py-10" aria-labelledby="asi-se-lleva">
      <div className="mx-auto max-w-6xl px-4">
        <h2 id="asi-se-lleva" className="font-serif text-3xl font-bold italic lowercase">así se lleva</h2>
        <p className="font-hand text-lg text-lavanda">de día, de noche y en navidad</p>
      </div>
      <div className="mx-auto mt-5 flex max-w-6xl snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-2 [scrollbar-width:none] md:grid md:grid-cols-4 md:overflow-visible">
        {LOOKBOOK.map((ph) => (
          <div key={ph.src} className="relative aspect-[3/4] w-[62%] shrink-0 snap-start overflow-hidden bg-lavanda-50 sm:w-[40%] md:w-auto">
            <ShopImage src={ph.src} alt={ph.alt} sizes="(min-width: 768px) 25vw, 62vw" />
          </div>
        ))}
      </div>
    </section>
  );
}

/** Banner "hecho en Panamá" con la bandera bordada. */
export function PanamaBanner({ children }: { children: React.ReactNode }) {
  return (
    <section className="mx-auto mt-14 max-w-6xl px-4">
      <div className="grid items-center gap-6 md:grid-cols-2">
        <div className="relative aspect-[3/2] overflow-hidden">
          <ShopImage src={HERO.regular.wide.src} alt={HERO.regular.wide.alt} sizes="(min-width: 768px) 50vw, 100vw" />
        </div>
        <div className="text-center md:text-left">{children}</div>
      </div>
    </section>
  );
}
