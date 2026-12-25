import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: process.env.NEXT_PUBLIC_STORE_NAME ?? "Toko Brand Sablon",
    short_name: "TokoBrand",
    description:
      "Toko sablon cup plastik & packaging custom — katalog, tier harga, dan checkout langsung.",
    start_url: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#0f766e",
    icons: [
      { src: "/favicon.ico", sizes: "any", type: "image/x-icon" },
    ],
  };
}
