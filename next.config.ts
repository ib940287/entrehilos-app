import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  experimental: {
    serverActions: { bodySizeLimit: "8mb" },
    // Reusar por 30 s las páginas ya visitadas: cambiar de pestaña es instantáneo.
    // Al guardar algo, la página afectada se recarga igual (revalidatePath).
    staleTimes: { dynamic: 30, static: 180 },
  },
  // El correo de cuidado lee el care tag y sus imágenes del disco; se incluyen en todas las rutas del servidor.
  outputFileTracingIncludes: {
    "/**": ["./src/assets/care-tag.pdf", "./src/assets/email/*.png"],
  },
  images: {
    remotePatterns: [{ protocol: "https", hostname: "*.supabase.co" }],
  },
};

export default nextConfig;
