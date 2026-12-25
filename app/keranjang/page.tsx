import Link from "next/link";

export default function KeranjangPage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-12">
      <h1 className="text-2xl font-bold text-neutral-900">Keranjang</h1>
      <div className="mt-4 rounded-xl border border-dashed border-neutral-300 bg-neutral-50 p-6 text-sm text-neutral-600">
        <p>
          Keranjang multi-item sedang dibangun (PRD F-12, sprint keranjang &amp; checkout).
        </p>
        <p className="mt-2">
          Untuk sekarang gunakan <strong>Beli Sekarang</strong> di halaman produk atau tautan
          direct (WA/IG) — langsung menuju halaman pembayaran.
        </p>
        <Link href="/" className="mt-4 inline-block font-medium text-teal-700 hover:underline">
          ← Kembali ke katalog
        </Link>
      </div>
    </main>
  );
}
