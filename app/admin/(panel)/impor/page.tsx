import { prisma } from "@/lib/prisma";
import { ImportForm } from "@/components/admin/import-form";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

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

  try {
    imports = await prisma.stockImport.findMany({
      orderBy: { importedAt: "desc" },
      take: 10,
    });
  } catch {
    // DB belum siap — riwayat kosong
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Impor Katalog dari ERP (CSV)</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm text-neutral-600">
          <p>
            Join key: <strong>SKU</strong> (produk &amp; varian). Baris dengan{" "}
            <code className="rounded bg-neutral-100 px-1">variant_sku</code> mengisi varian + tier
            harga; stok produk = rollup stok varian. File contoh:{" "}
            <code className="rounded bg-neutral-100 px-1">imports/katalog.example.csv</code> &amp;{" "}
            <code className="rounded bg-neutral-100 px-1">imports/bundles.example.csv</code>.
          </p>
          <p className="text-xs text-neutral-400">
            Atau lewat CLI: <code className="rounded bg-neutral-100 px-1">npx tsx scripts/import-catalog.ts imports/katalog.csv imports/bundles.csv</code>
          </p>
          <ImportForm />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Riwayat Impor</CardTitle>
        </CardHeader>
        <CardContent>
          {imports.length === 0 ? (
            <p className="text-sm text-neutral-500">Belum ada riwayat impor.</p>
          ) : (
            <ul className="divide-y divide-neutral-100 text-sm">
              {imports.map((i) => (
                <li key={i.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <span className="font-medium text-neutral-800">{i.filename}</span>
                  <span className="text-neutral-500">
                    {i.importedAt.toLocaleString("id-ID")} · {i.rowCount} baris ·{" "}
                    {i.createdCount} baru / {i.updatedCount} update
                    {i.errorCount > 0 && <span className="text-amber-700"> · {i.errorCount} error</span>}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
