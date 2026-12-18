import Script from "next/script";

// Google tag (gtag.js) de Google Ads / Analytics. Va solo en las páginas públicas (tienda y link de pago),
// nunca en el app interno de socios. Convive con Vercel Analytics del layout raíz.
const GOOGLE_TAG_ID = process.env.NEXT_PUBLIC_GOOGLE_TAG_ID ?? "G-CMQHR33Q39";

export function GoogleTag() {
  if (!GOOGLE_TAG_ID) return null;
  return (
    <>
      <Script src={`https://www.googletagmanager.com/gtag/js?id=${GOOGLE_TAG_ID}`} strategy="afterInteractive" />
      <Script id="google-tag" strategy="afterInteractive">
        {`window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());
gtag('config', '${GOOGLE_TAG_ID}');`}
      </Script>
    </>
  );
}
