"use client";

import Link from "next/link";

const STORE_NAME = process.env.NEXT_PUBLIC_STORE_NAME ?? "Toko Brand";
const WHATSAPP = process.env.NEXT_PUBLIC_WHATSAPP ?? "";
const COPYRIGHT_YEAR = new Date().getFullYear();

export function SiteFooter() {
  return (
    <footer className="mt-12 border-t border-neutral-200 bg-neutral-50">
      <div className="mx-auto grid max-w-6xl gap-6 px-4 py-8 text-sm sm:grid-cols-3">
        <div>
          <p className="font-semibold text-teal-800">{STORE_NAME}</p>
          <p className="mt-1 text-neutral-500">
            Sablon cup plastik &amp; packaging custom — produksi dalam negeri.
          </p>
        </div>
        <div>
          <p className="font-semibold text-neutral-800">Bantuan</p>
          <ul className="mt-1 space-y-1 text-neutral-500">
            <li><Link href="/pesanan" className="hover:text-teal-700">Cek Status Pesanan</Link></li>
            <li><span className="cursor-default">SOP Klaim &amp; Retur (sebelumnya: footer)</span></li>
            <li><span className="cursor-default">Kebijakan Privasi</span></li>
          </ul>
        </div>
        <div>
          <p className="font-semibold text-neutral-800">Hubungi Kami</p>
          {WHATSAPP && (
            <a
              href={`https://wa.me/${WHATSAPP.replace(/\D/g, "")}`}
              className="mt-1 inline-block text-neutral-500 hover:text-teal-700"
            >
              WhatsApp: +{WHATSAPP.replace(/\D/g, "")}
            </a>
          )}
        </div>
      </div>
      <div className="border-t border-neutral-200 py-3 text-center text-xs text-neutral-400">
        © {COPYRIGHT_YEAR} {STORE_NAME}
      </div>
    </footer>
  );
}
