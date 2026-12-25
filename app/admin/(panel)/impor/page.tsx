import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { ImportForm } from "@/components/admin/import-form";
import { AdminPageHeader } from "@/components/admin/page-header";
import { AdminBanner } from "@/components/admin/banner";
import { AdminIcon } from "@/components/admin/icons";

// Riwayat impor membaca DB — blocking render.
export const instant = false;

export default async function AdminImporPage() {
  let imports: {
    id: string;
    filename: string;
    importedAt: Date;
    rowCount: number;
    createdCount: number;
    updatedCount: number;
    errorCount: number;
  }[] = [];
  let dbError = false;

  try {
    imports = await prisma.stockImport.findMany({
      orderBy: { importedAt: "desc" },
      take: 15,
    });
  } catch {
    dbError = true;
  }

  return (
    <div className="space-y-4">
      <AdminPageHeader
        title="Impor & Ekspor"
        description="Tarik katalog dari ERP (CSV) dan pantau riwayat impor."
        actions={
          <Link
            href="/api/admin/isi-harga"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-neutral-200 bg-white px-3.5 text-xs font-semibold text-neutral-700 transition-colors hover:border-neutral-300 hover:text-neutral-900"
          >
            <AdminIcon name="wallet" className="h-4 w-4" />
            Isi Harga Contoh
          </Link>
        }
      />

      {dbError ? (
        <AdminBanner tone="warning">Database belum terhubung — riwayat impor belum bisa dimuat.</AdminBanner>
      ) : null}

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_360px] xl:items-start">
        <section className="rounded-xl border border-neutral-200/80 bg-white p-4 sm:p-5">
          <h2 className="text-sm font-semibold text-neutral-900">Impor Katalog dari ERP (CSV)</h2>
          <div className="mt-2 space-y-2 text-sm text-neutral-600">
            <p>
              Join key: <strong>SKU</strong> (produk &amp; varian). Baris dengan{" "}
              <code className="rounded bg-neutral-100 px-1">variant_sku</code> mengisi varian + tier
              harga; stok produk = rollup stok varian. Contoh file:{" "}
              <code className="rounded bg-neutral-100 px-1">imports/katalog.example.csv</code> &amp;{" "}
              <code className="rounded bg-neutral-100 px-1">imports/bundles.example.csv</code>.
            </p>
            <p className="text-xs text-neutral-400">
              Atau lewat CLI:{" "}
              <code className="rounded bg-neutral-100 px-1">
                npx tsx scripts/import-catalog.ts imports/katalog.csv imports/bundles.csv
              </code>
            </p>
          </div>
          <div className="mt-4">
            <ImportForm />
          </div>
        </section>

        <section className="overflow-hidden rounded-xl border border-neutral-200/80 bg-white">
          <div className="border-b border-neutral-100 px-4 py-3.5">
            <h2 className="text-sm font-semibold text-neutral-900">Riwayat Impor</h2>
            <p className="text-xs text-neutral-400">15 impor terakhir</p>
          </div>
          {imports.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-neutral-400">Belum ada riwayat impor.</p>
          ) : (
            <ul className="divide-y divide-neutral-100">
              {imports.map((i) => (
                <li key={i.id} className="px-4 py-3">
                  <p className="truncate text-[13px] font-medium text-neutral-800">{i.filename}</p>
                  <p className="mt-0.5 text-[11px] text-neutral-500">
                    {i.importedAt.toLocaleString("id-ID")} · {i.rowCount} baris · {i.createdCount} baru /{" "}
                    {i.updatedCount} update
                    {i.errorCount > 0 ? (
                      <span className="text-amber-700"> · {i.errorCount} error</span>
                    ) : null}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
