import type { Metadata, Viewport } from "next";
import { Inter, Playfair_Display, Architects_Daughter } from "next/font/google";
import "./globals.css";
import { PRIVACY_BOOT } from "@/components/PrivacyToggle";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const playfair = Playfair_Display({
  variable: "--font-playfair",
  subsets: ["latin"],
  style: ["normal", "italic"],
  weight: ["400", "700"],
});
const hand = Architects_Daughter({ variable: "--font-hand", subsets: ["latin"], weight: "400" });

export const metadata: Metadata = {
  title: "EntreHilos",
  description: "Ropa y accesorios bordados a mano en Panamá. Cada pieza es única.",
  // Al agregarlo a la pantalla de inicio se abre como app (sin barras del navegador)
  appleWebApp: { capable: true, title: "EntreHilos", statusBarStyle: "default" },
  icons: { icon: "/icon-192.png", apple: "/apple-icon.png" },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#ffffff" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" suppressHydrationWarning className={`${inter.variable} ${playfair.variable} ${hand.variable} h-full antialiased`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: PRIVACY_BOOT }} />
      </head>
      <body className="min-h-full">{children}</body>
    </html>
  );
}
