import Link from "next/link";
import {
  DEFAULT_COPYRIGHT,
  DEFAULT_FOOTER_LAYANAN,
  DEFAULT_FOOTER_PAYMENTS,
  DEFAULT_FOOTER_TENTANG,
  renderCopyright,
  type NavLink,
} from "@/lib/nav";
import { storeAddressLines, type AddressLike } from "@/lib/maps";

interface Props {
  storeName?: string;
  tagline?: string;
  description?: string;
  logoUrl?: string;
  whatsapp?: string;
  couriers?: string[];
  /** Alamat toko & lokasi Google Maps (dari Profil Toko). */
  address?: AddressLike;
  hours?: string;
  mapsUrl?: string;
  /** Kolom "Layanan Pelanggan" — diatur di /admin/tampilan. */
  layanan?: NavLink[];
  /** Kolom "Tentang Kami"; href kosong = teks biasa. */
  tentang?: NavLink[];
  /** Chip metode pembayaran di kolom "Pembayaran". */
  payments?: string[];
  /** Teks copyright — mendukung token {tahun} & {toko}. */
  copyright?: string;
}

export function SiteFooter({
  storeName = process.env.NEXT_PUBLIC_STORE_NAME ?? "Duta Sablon Cup",
  tagline = "Cup & Packaging Custom",
  description = "Sablon cup plastik & packaging custom — produksi dalam negeri, harga grosir transparan.",
  logoUrl = "/logo.png",
  whatsapp = process.env.NEXT_PUBLIC_WHATSAPP ?? "",
  couriers = ["JNE", "J&T", "SiCepat", "AnterAja", "RajaOngkir"],
  address,
  hours = "",
  mapsUrl = "",
  layanan = DEFAULT_FOOTER_LAYANAN,
  tentang = DEFAULT_FOOTER_TENTANG,
  payments = DEFAULT_FOOTER_PAYMENTS,
  copyright = DEFAULT_COPYRIGHT,
}: Props) {
  const waDigits = whatsapp.replace(/\D/g, "");
  const addressLines = storeAddressLines(address);
  const hasLocation = addressLines.length > 0 || Boolean(mapsUrl);

  return (
    <footer className="mt-8 border-t border-neutral-200 bg-white">
      <div className="mx-auto grid max-w-6xl gap-6 px-4 py-8 text-sm sm:grid-cols-2 lg:grid-cols-5">
        <div className="lg:col-span-1">
          <p className="flex items-center gap-2 font-bold text-neutral-900">
            {logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={logoUrl}
                alt=""
                className="h-7 w-7 shrink-0 rounded-lg border border-neutral-200 bg-ink object-cover"
              />
            ) : (
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-shopee text-sm font-black text-white">
                {storeName.trim().charAt(0).toUpperCase() || "B"}
              </span>
            )}
            {storeName}
          </p>
          <p className="mt-1 text-[10px] font-medium uppercase tracking-widest text-neutral-400">
            {tagline}
          </p>
          <p className="mt-2 text-xs leading-relaxed text-neutral-500">{description}</p>

          {hasLocation ? (
            <div className="mt-3 space-y-1 text-xs leading-relaxed text-neutral-500">
              <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-800">
                Lokasi Toko
              </p>
              {addressLines.length > 0 ? (
                <p>
                  {addressLines.map((line, i) => (
                    <span key={i} className="block">
                      {line}
                    </span>
                  ))}
                </p>
              ) : null}
              {hours ? <p className="text-neutral-400">{hours}</p> : null}
              {mapsUrl ? (
                <a
                  href={mapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-medium text-shopee hover:underline"
                >
                  Lihat di Google Maps ↗
                </a>
              ) : null}
            </div>
          ) : null}
        </div>

        {layanan.length > 0 ? (
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-neutral-800">Layanan Pelanggan</p>
            <ul className="mt-2 space-y-1.5 text-xs text-neutral-500">
              {layanan.map((l, i) => (
                <li key={`${l.label}-${i}`}>
                  {l.href ? (
                    <Link href={l.href} className="hover:text-shopee">
                      {l.label}
                    </Link>
                  ) : (
                    <span>{l.label}</span>
                  )}
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {tentang.length > 0 ? (
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-neutral-800">Tentang Kami</p>
            <ul className="mt-2 space-y-1.5 text-xs text-neutral-500">
              {tentang.map((l, i) => (
                <li key={`${l.label}-${i}`}>
                  {l.href ? (
                    <Link href={l.href} className="hover:text-shopee">
                      {l.label}
                    </Link>
                  ) : (
                    <span>{l.label}</span>
                  )}
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {couriers.length > 0 ? (
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-neutral-800">Pengiriman</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {couriers.map((k) => (
                <span key={k} className="rounded-xl border border-neutral-200 bg-neutral-50 px-2 py-1 text-[11px] text-neutral-500">
                  {k}
                </span>
              ))}
            </div>
            <p className="mt-2 text-[11px] leading-relaxed text-neutral-400">
              Pilih kurir & lihat ongkir saat checkout.
            </p>
          </div>
        ) : null}

        {payments.length > 0 ? (
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-neutral-800">Pembayaran</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {payments.map((k) => (
                <span key={k} className="rounded-xl border border-neutral-200 bg-neutral-50 px-2 py-1 text-[11px] text-neutral-500">
                  {k}
                </span>
              ))}
            </div>
            {waDigits ? (
              <a
                href={`https://wa.me/${waDigits}`}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-success hover:underline"
              >
                💬 WhatsApp: +{waDigits}
              </a>
            ) : null}
          </div>
        ) : waDigits ? (
          <div>
            <a
              href={`https://wa.me/${waDigits}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-success hover:underline"
            >
              💬 WhatsApp: +{waDigits}
            </a>
          </div>
        ) : null}
      </div>
      <div className="border-t border-neutral-200 py-4 text-center text-[11px] text-neutral-400">
        {renderCopyright(copyright, storeName)}
      </div>
    </footer>
  );
}
