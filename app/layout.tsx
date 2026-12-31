import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const STORE_NAME = process.env.NEXT_PUBLIC_STORE_NAME ?? "Duta Sablon Cup";
const STORE_DESCRIPTION =
  "Duta Sablon Cup — toko sablon cup plastik & packaging custom: tier harga per kuantitas, pre-order, dan checkout langsung — desain disepakati via WhatsApp.";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_BASE_URL ?? "http://localhost:3000"),
  title: {
    default: STORE_NAME,
    template: `%s — ${STORE_NAME}`,
  },
  description: STORE_DESCRIPTION,
  // Share ke WhatsApp/IG/Kopdar — gambar memakai logo sampai foto hero tersedia.
  openGraph: {
    type: "website",
    siteName: STORE_NAME,
    title: { default: STORE_NAME, template: `%s — ${STORE_NAME}` },
    description: STORE_DESCRIPTION,
    images: [{ url: "/logo.png", width: 512, height: 512, alt: STORE_NAME }],
    locale: "id_ID",
  },
  twitter: {
    card: "summary",
    title: { default: STORE_NAME, template: `%s — ${STORE_NAME}` },
    description: STORE_DESCRIPTION,
    images: ["/logo.png"],
  },
};

/**
 * Root layout minimal — hanya dokumen & font.
 * Chrome halaman dipisah per area: toko di app/(shop)/layout.tsx,
 * admin di app/admin/(panel)/layout.tsx (terlindungi login).
 */
export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="id"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
