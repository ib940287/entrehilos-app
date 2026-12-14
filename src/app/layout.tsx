import type { Metadata, Viewport } from "next";
import { Inter, Playfair_Display, Architects_Daughter } from "next/font/google";
import "./globals.css";
import { Analytics } from "@vercel/analytics/next";
import { PRIVACY_BOOT } from "@/components/PrivacyToggle";
import { SITE_DESCRIPTION, SITE_NAME, SITE_URL } from "@/lib/seo";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const playfair = Playfair_Display({
  variable: "--font-playfair",
  subsets: ["latin"],
  style: ["normal", "italic"],
  weight: ["400", "700"],
});
const hand = Architects_Daughter({ variable: "--font-hand", subsets: ["latin"], weight: "400" });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: `${SITE_NAME} | Ropa bordada a mano en Panamá`,
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  keywords: ["ropa bordada", "bordado a mano", "Panamá", "t-shirts bordados", "camisetas bordadas", "carteras bordadas", "tote bags", "bordado personalizado", "regalos hechos en Panamá", "entrehilos"],
  openGraph: { type: "website", siteName: SITE_NAME, locale: "es_PA", url: "/" },
  twitter: { card: "summary_large_image" },
  ...(process.env.GOOGLE_SITE_VERIFICATION && { verification: { google: process.env.GOOGLE_SITE_VERIFICATION } }),
  // Al agregarlo a la pantalla de inicio se abre como app (sin barras del navegador)
  appleWebApp: { capable: true, title: "entrehilos", statusBarStyle: "default" },
  icons: { icon: "/icon-192.png", apple: "/apple-icon.png" },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#ffffff" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es-PA" suppressHydrationWarning className={`${inter.variable} ${playfair.variable} ${hand.variable} h-full antialiased`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: PRIVACY_BOOT }} />
      </head>
      <body className="min-h-full">
        {children}
        <Analytics />
      </body>
    </html>
  );
}
