import Link from "next/link";

const STORE_NAME = process.env.NEXT_PUBLIC_STORE_NAME ?? "Duta Sablon Cup";
const WHATSAPP = process.env.NEXT_PUBLIC_WHATSAPP ?? "";
const COPYRIGHT_YEAR = 2026;

const LAYANAN = [
  { label: "Cek Status Pesanan", href: "/pesanan" },
  { label: "Garansi Retur 3×24 Jam", href: "/#produk" },
  { label: "Cara Pesan & Desain", href: "/#produk" },
];

export function SiteFooter() {
  const waDigits = WHATSAPP.replace(/\D/g, "");

  return (
    <footer className="mt-8 border-t-4 border-shopee bg-white">
      <div className="mx-auto grid max-w-6xl gap-6 px-4 py-8 text-sm sm:grid-cols-2 lg:grid-cols-5">
        <div className="lg:col-span-1">
          <p className="flex items-center gap-2 font-bold text-shopee">
            <span className="flex h-7 w-7 items-center justify-center rounded-sm bg-shopee text-sm font-black text-white">
              {STORE_NAME.trim().charAt(0).toUpperCase() || "B"}
            </span>
            {STORE_NAME}
          </p>
          <p className="mt-2 text-xs leading-relaxed text-neutral-500">
            Sablon cup plastik &amp; packaging custom — produksi dalam negeri, harga grosir
            transparan.
          </p>
        </div>

        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-neutral-800">Layanan Pelanggan</p>
          <ul className="mt-2 space-y-1.5 text-xs text-neutral-500">
            {LAYANAN.map((l) => (
              <li key={l.label}>
                <Link href={l.href} className="hover:text-shopee">
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-neutral-800">Tentang Kami</p>
          <ul className="mt-2 space-y-1.5 text-xs text-neutral-500">
            <li>
              <Link href="/" className="hover:text-shopee">
                Katalog Produk
              </Link>
            </li>
            <li>
              <Link href="/admin" className="hover:text-shopee">
                Panel Admin
              </Link>
            </li>
            <li>Pre-order &amp; lead time jelas di tiap produk</li>
          </ul>
        </div>

        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-neutral-800">Pengiriman</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {["JNE", "J&T", "SiCepat", "AnterAja", "RajaOngkir"].map((k) => (
              <span key={k} className="rounded-sm border border-neutral-200 bg-neutral-50 px-2 py-1 text-[11px] text-neutral-500">
                {k}
              </span>
            ))}
          </div>
          <p className="mt-2 text-[11px] leading-relaxed text-neutral-400">
            Ongkir otomatis dihitung dari alamat tujuan.
          </p>
        </div>

        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-neutral-800">Pembayaran</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {["QRIS", "Virtual Account", "E-Wallet", "Midtrans"].map((k) => (
              <span key={k} className="rounded-sm border border-neutral-200 bg-neutral-50 px-2 py-1 text-[11px] text-neutral-500">
                {k}
              </span>
            ))}
          </div>
          {waDigits && (
            <a
              href={`https://wa.me/${waDigits}`}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-success hover:underline"
            >
              💬 WhatsApp: +{waDigits}
            </a>
          )}
        </div>
      </div>
      <div className="border-t border-neutral-200 py-4 text-center text-[11px] text-neutral-400">
        © {COPYRIGHT_YEAR} {STORE_NAME}. Desain/logo disepakati via WhatsApp setelah pesanan masuk.
      </div>
    </footer>
  );
}
