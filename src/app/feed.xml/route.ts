import { createClient } from "@supabase/supabase-js";
import { SITE_NAME, SITE_URL, absUrl, productDescription, productPath, productTitle } from "@/lib/seo";
import { productGallery } from "../tienda/product-photos";
import { isSizeVariant } from "@/lib/variants";
import { onSale, salePrice } from "@/lib/sale";

/**
 * Catálogo de productos para Google Merchant Center (Google Shopping gratis) y para Meta
 * (Instagram / Facebook Shopping y anuncios de catálogo). Los dos leen este mismo formato (RSS 2.0 con g:).
 * URL: /feed.xml. Se actualiza solo: Google y Meta lo leen cada día.
 * Solo entra la Colección con precio (los custom se cotizan, no tienen precio fijo).
 */
export const revalidate = 3600;

type Row = {
  id: string; name: string; kind: string; line: string; price: number; description: string | null;
  image_url: string | null; sizes: string[] | null; gallery?: string[] | null; preorder?: boolean | null; preorder_date?: string | null;
  product_stock: { size: string; qty: number }[] | null;
};

/** Categoría de Google: https://www.google.com/basepages/producttype/taxonomy-with-ids.es-ES.txt */
const GOOGLE_CATEGORY: Record<string, string> = {
  tshirt: "212", tank: "212", camisa: "212", // Ropa > Camisas y tops
  cartera: "3032", tote: "3032", // Bolsos, carteras y estuches > Bolsos
  accesorio: "167", // Accesorios de ropa
};

const KIND_TYPE: Record<string, string> = { tshirt: "T-shirts", tank: "Tank tops", camisa: "Camisas", tote: "Tote bags", cartera: "Carteras de mostacilla", accesorio: "Accesorios" };

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const tag = (name: string, value: string | number | null | undefined) => (value === null || value === undefined || value === "" ? "" : `<${name}>${esc(String(value))}</${name}>`);
const usd = (n: number) => `${n.toFixed(2)} USD`;

async function load(): Promise<Row[]> {
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const base = "id,name,kind,line,price,description,image_url,sizes,product_stock(size,qty)";
  // Si la base todavía no tiene gallery / preorder, el catálogo sale igual sin ellas.
  for (const cols of [`${base},gallery,preorder,preorder_date`, `${base},gallery,preorder`, `${base},gallery`, base]) {
    const { data, error } = await supabase.from("products").select(cols).eq("is_public", true).eq("active", true).eq("line", "coleccion").order("created_at", { ascending: false });
    if (!error) return (data ?? []) as unknown as Row[];
  }
  return [];
}

function items(p: Row): string[] {
  const price = Number(p.price);
  if (!(price > 0) || !p.image_url) return [];
  const photos = productGallery(p.id, p.image_url, p.name, p.gallery).map((g) => absUrl(g.src));
  const sale = onSale(p.line, p.name);
  const stock = p.product_stock ?? [];
  // "por confirmar" es una talla interna del inventario, no se publica.
  const variants = (p.sizes?.length ? p.sizes : stock.map((s) => s.size)).filter((v) => v && v.toLowerCase() !== "por confirmar");
  const age = (v?: string) => tag("g:age_group", v?.toLowerCase() === "kids" ? "kids" : "adult");
  const common = [
    tag("g:title", productTitle(p)),
    tag("g:description", productDescription(p)),
    tag("g:link", absUrl(productPath(p))),
    tag("g:image_link", photos[0]),
    ...photos.slice(1, 10).map((u) => tag("g:additional_image_link", u)),
    tag("g:price", usd(price)),
    sale ? tag("g:sale_price", usd(salePrice(price, p.line, p.name))) : "",
    tag("g:brand", SITE_NAME),
    tag("g:condition", "new"),
    tag("g:identifier_exists", "no"),
    tag("g:google_product_category", GOOGLE_CATEGORY[p.kind] ?? "166"),
    tag("g:product_type", `Hecho a mano en ${/\bindia\b/i.test(p.description ?? "") ? "India" : "Panamá"} > ${KIND_TYPE[p.kind] ?? "Piezas"}`),
    tag("g:gender", p.kind === "tshirt" ? "unisex" : "female"),
    tag("g:custom_label_0", p.kind),
    // Pre-order: Google pide la fecha en que se entrega.
    p.preorder && p.preorder_date ? tag("g:availability_date", `${p.preorder_date.slice(0, 10)}T12:00-05:00`) : "",
  ];
  const availability = (qty: number) => (p.preorder ? "preorder" : qty > 0 ? "in_stock" : "out_of_stock");
  if (variants.length <= 1) {
    const qty = stock.reduce((a, s) => a + (s.qty ?? 0), 0);
    const v = variants[0];
    return [`<item>${tag("g:id", p.id)}${common.join("")}${tag("g:availability", availability(qty))}${age(v)}${v ? tag(isSizeVariant(v) ? "g:size" : "g:color", v) : ""}</item>`];
  }
  // Una entrada por talla o color, agrupadas por pieza (así lo pide Google para ropa).
  return variants.map((v) => {
    const qty = stock.find((s) => s.size === v)?.qty ?? 0;
    return `<item>${tag("g:id", `${p.id}-${v}`)}${tag("g:item_group_id", p.id)}${common.join("")}${tag("g:availability", availability(qty))}${age(v)}${tag(isSizeVariant(v) ? "g:size" : "g:color", v)}</item>`;
  });
}

export async function GET() {
  const rows = await load().catch(() => [] as Row[]);
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">
<channel>
<title>${esc(SITE_NAME)}</title>
<link>${esc(SITE_URL)}</link>
<description>Ropa bordada a mano con mostacillas, hecha en Panamá</description>
${rows.flatMap(items).join("\n")}
</channel>
</rss>`;
  return new Response(xml, { headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=0, s-maxage=3600" } });
}
