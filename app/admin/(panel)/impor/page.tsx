import { prisma } from "@/lib/prisma";
import { ImportForm } from "@/components/admin/import-form";
import { AdminPageHeader } from "@/components/admin/page-header";
import { AdminBanner } from "@/components/admin/banner";
import { AdminButtonLink } from "@/components/admin/button-link";
import { AdminCard } from "@/components/admin/card";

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
        description="Tarik katalog dari ERP (CSV / Excel) dan pantau riwayat impor."
        actions={
          <AdminButtonLink href="/api/admin/isi-harga" icon="wallet">
            Isi Harga Contoh
          </AdminButtonLink>
        }
      />

      {dbError ? (
        <AdminBanner tone="warning">Database belum terhubung — riwayat impor belum bisa dimuat.</AdminBanner>
      ) : null}

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_360px] xl:items-start">
        <AdminCard>
          <h2 className="text-sm font-semibold text-neutral-900">Impor Katalog dari ERP (CSV / Excel)</h2>
          <div className="mt-2 space-y-2 text-sm text-neutral-600">
            <p>
              Join key: <strong>SKU</strong> (produk &amp; varian). Baris dengan{" "}
              <code className="rounded bg-neutral-100 px-1">variant_sku</code> mengisi varian + tier
              harga; stok produk = rollup stok varian.
            </p>
            <div className="flex flex-wrap gap-2">
              <AdminButtonLink href="/contoh/katalog.csv" download size="sm" icon="download">
                Unduh Contoh Katalog
              </AdminButtonLink>
              <AdminButtonLink href="/contoh/bundles.csv" download size="sm" icon="download">
                Unduh Contoh Bundling
              </AdminButtonLink>
            </div>
            <div className="rounded-lg bg-neutral-50 px-3 py-2 text-[11px] leading-relaxed text-neutral-500">
              <strong className="text-neutral-600">Kolom wajib katalog:</strong>{" "}
              <code>sku</code>, <code>name</code>, <code>base_price</code> — lalu{" "}
              <code>variant_sku</code>/<code>variant_name</code>/<code>variant_stock</code> untuk
              baris varian, dan <code>tier_min_qty</code>/<code>tier_price_per_unit</code> untuk
              tier grosir. <strong className="text-neutral-600">Bundling:</strong>{" "}
              <code>bundle_sku</code>, <code>name</code>, <code>price</code>,{" "}
              <code>item_sku</code>, <code>item_qty</code>. File .xlsx/.xls juga didukung.
            </div>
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
        </AdminCard>

        <AdminCard
          header={{ title: "Riwayat Impor", description: "15 impor terakhir" }}
          padded={false}
        >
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
        </AdminCard>
      </div>
    </div>
  );
}
