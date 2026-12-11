import Link from "next/link";
import { ShopImage } from "./ShopImage";
import { EMBROIDERY_SIZES } from "@/lib/constants";
import { CUSTOM, DETALLES, HERO, LOOKBOOK, XMAS, isXmasSeason } from "./brand-photos";

const eyebrowCls = "flex items-center gap-2 text-[11px] uppercase tracking-[0.25em] text-gris";
function Eyebrow({ children }: { children: React.ReactNode }) {
  return <p className={eyebrowCls}><span className="h-1.5 w-1.5 rounded-full border border-fucsia" aria-hidden />{children}</p>;
}

/** Fotos que pasan en el reel de la portada mientras no haya video subido. */
export function reelSlides() {
  return isXmasSeason() ? [HERO.xmas[2], HERO.xmas[0], LOOKBOOK[0], HERO.xmas[1]] : [LOOKBOOK[1], HERO.regular.tall, LOOKBOOK[3], HERO.regular.wide];
}

/** El taller: los tres pasos de cada pieza. */
export function AtelierSection() {
  const steps = [
    { n: "01", title: "dibujado", text: "Cada diseño empieza a mano, en papel, inspirado en Panamá y en lo que nos cuentas.", ph: DETALLES[2] },
    { n: "02", title: "bordado", text: "Mostacilla por mostacilla, con una sola aguja. Una pieza puede tomar horas o días.", ph: DETALLES[0] },
    { n: "03", title: "tuyo", text: "Elige un diseño de la colección o cuéntanos tu idea y la bordamos solo para ti.", ph: CUSTOM[2] },
  ];
  return (
    <section className="bg-lavanda-50/60 py-12 md:py-16" aria-labelledby="taller-titulo">
      <div className="mx-auto max-w-6xl px-4 md:grid md:grid-cols-[2fr_3fr] md:items-end md:gap-10">
        <div>
          <Eyebrow>el taller</Eyebrow>
          <h2 id="taller-titulo" className="mt-2 font-serif text-3xl italic lowercase md:text-4xl">cada pieza pasa por nuestras manos</h2>
        </div>
        <p className="mt-3 text-sm leading-relaxed text-gris md:mt-0 md:text-base">Ninguna máquina hace esta parte. Las mostacillas se eligen a ojo y se cosen una por una, y muchas piezas se hacen solo para ti.</p>
      </div>
      <ol className="mx-auto mt-8 grid max-w-6xl gap-5 px-4 md:grid-cols-3 md:gap-6">
        {steps.map((s) => (
          <li key={s.n} className="flex items-center gap-4 md:flex-col md:items-start">
            <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-full ring-4 ring-white md:aspect-[4/5] md:h-auto md:w-full md:rounded-2xl md:ring-0">
              <ShopImage src={s.ph.src} alt={s.ph.alt} sizes="(min-width: 768px) 30vw, 96px" />
            </div>
            <div>
              <span className="text-xs text-fucsia">{s.n}</span>
              <h3 className="font-serif text-xl italic lowercase">{s.title}</h3>
              <p className="mt-1 text-sm leading-relaxed text-gris">{s.text}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** Pieza destacada: la colección navideña (solo en temporada). */
export function XmasSection() {
  if (!isXmasSeason()) return null;
  return (
    <section className="bg-fucsia-50 py-12 md:py-16" aria-labelledby="xmas-titulo">
      <div className="mx-auto grid max-w-6xl gap-6 px-4 md:grid-cols-2 md:items-center md:gap-12">
        <div className="relative aspect-[4/5] overflow-hidden rounded-2xl bg-white">
          <ShopImage src={XMAS.banner.src} alt={XMAS.banner.alt} sizes="(min-width: 768px) 50vw, 100vw" />
        </div>
        <div>
          <Eyebrow>de la línea navideña</Eyebrow>
          <h2 id="xmas-titulo" className="mt-2 font-serif text-5xl italic lowercase md:text-6xl"><span className="text-fucsia">xmas</span> drop</h2>
          <p className="mt-3 max-w-md text-sm leading-relaxed text-gris md:text-base">
            Galletas de jengibre, bastones, copos de nieve y arbolitos bordados a mano en mostacillas y perlas. Pocas piezas, hechas una por una para regalar (o regalarte).
          </p>
          <ul className="mt-4 flex flex-wrap gap-2 text-xs text-gris">
            {["Bordado a mano", "Mostacillas y perlas", "Pocas piezas"].map((t) => (
              <li key={t} className="flex items-center gap-1.5"><span className="h-1 w-1 rounded-full bg-lima-700" aria-hidden />{t}</li>
            ))}
          </ul>
          <div className="mt-5 grid grid-cols-3 gap-2 md:gap-3">
            {XMAS.designs.map((d) => (
              <Link key={d.src} href="/?ver=coleccion" className="group block">
                <div className="relative aspect-square overflow-hidden rounded-xl bg-white">
                  <ShopImage src={d.src} alt={d.alt} sizes="(min-width: 768px) 16vw, 31vw" className="transition duration-500 group-hover:scale-[1.04]" />
                </div>
                <span className="mt-1 block text-center font-serif text-xs italic lowercase text-gris">{d.name}</span>
              </Link>
            ))}
          </div>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href="/?ver=coleccion" className="rounded-full bg-tinta px-6 py-3 text-sm font-medium text-white transition hover:bg-black">Comprar xmas drop</Link>
            <Link href="/?ver=custom" className="rounded-full border border-tinta px-6 py-3 text-sm transition hover:bg-tinta hover:text-white">Hazlo custom</Link>
          </div>
        </div>
      </div>
    </section>
  );
}

/** Custom: "elige tu bordado", con ejemplos y precios por tamaño. */
export function CustomPick({ whatsappHref, hasCustom }: { whatsappHref: string; hasCustom: boolean }) {
  return (
    <section className="py-12 md:py-16" aria-labelledby="custom-titulo">
      <div className="mx-auto max-w-6xl px-4 md:grid md:grid-cols-[2fr_3fr] md:items-end md:gap-10">
        <div>
          <Eyebrow>custom a pedido</Eyebrow>
          <h2 id="custom-titulo" className="mt-2 font-serif text-3xl italic lowercase md:text-4xl">elige tu bordado</h2>
        </div>
        <p className="mt-3 text-sm leading-relaxed text-gris md:mt-0 md:text-base">Nombres, fechas, frases, logos o lo que imagines, bordado a mano en la prenda. La prenda va incluida.</p>
      </div>
      <div className="mx-auto mt-6 max-w-6xl px-4"><CustomExamples /></div>
      <div className="mx-auto mt-6 flex max-w-6xl flex-wrap items-center gap-3 px-4">
        {EMBROIDERY_SIZES.map((s) => (
          <span key={s.key} className="rounded-full border border-tinta/20 bg-white px-4 py-2 text-sm"><span className="font-serif italic lowercase">{s.label}</span> · ${s.price}</span>
        ))}
      </div>
      <div className="mx-auto mt-6 flex max-w-6xl flex-wrap gap-3 px-4">
        {hasCustom && <Link href="/?ver=custom" className="rounded-full bg-fucsia px-6 py-3 text-sm font-medium text-white transition hover:bg-fucsia-700">Diseñar mi custom</Link>}
        <a href={whatsappHref} target="_blank" rel="noreferrer" className="rounded-full border border-tinta px-6 py-3 text-sm transition hover:bg-tinta hover:text-white">¿Dudas? Escríbenos</a>
      </div>
    </section>
  );
}

/** Fila de ejemplos de bordado custom. */
export function CustomExamples() {
  return (
    <div className="mt-2 flex snap-x snap-mandatory gap-2 overflow-x-auto pb-1 [scrollbar-width:none] md:grid md:grid-cols-5 md:overflow-visible">
      {CUSTOM.map((ph) => (
        <div key={ph.src} className="relative aspect-[3/4] w-[42%] shrink-0 snap-start overflow-hidden rounded-2xl bg-white md:w-auto">
          <ShopImage src={ph.src} alt={ph.alt} sizes="(min-width: 768px) 20vw, 42vw" />
        </div>
      ))}
    </div>
  );
}

/** Banner "hecho en Panamá" con la bandera bordada. */
export function PanamaBanner({ children }: { children: React.ReactNode }) {
  return (
    <section className="mx-auto max-w-6xl px-4 py-14">
      <div className="grid items-center gap-6 md:grid-cols-2">
        <div className="relative aspect-[3/2] overflow-hidden rounded-2xl">
          <ShopImage src={HERO.regular.wide.src} alt={HERO.regular.wide.alt} sizes="(min-width: 768px) 50vw, 100vw" />
        </div>
        <div className="text-center md:text-left">{children}</div>
      </div>
    </section>
  );
}
