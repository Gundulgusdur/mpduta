"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";

interface ImportResult {
  catalog?: {
    filename: string;
    rowCount: number;
    created: number;
    updated: number;
    errors: { line?: number; sku?: string; message: string }[];
  };
  bundles?: { created: number; updated: number; errors: { message: string }[] };
}

export function ImportForm() {
  const [catalogFile, setCatalogFile] = useState<File | null>(null);
  const [bundleFile, setBundleFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!catalogFile && !bundleFile) {
      setError("Pilih minimal satu file CSV.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const body: Record<string, string> = {};
      if (catalogFile) body.catalog = await catalogFile.text();
      if (bundleFile) body.bundles = await bundleFile.text();
      const res = await fetch("/api/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Impor gagal");
      setResult(json);
      setCatalogFile(null);
      setBundleFile(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Impor gagal");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <form onSubmit={onSubmit} className="space-y-4 rounded-sm border border-neutral-200 bg-white p-4">
        <div className="space-y-1">
          <Label htmlFor="catalog">File Katalog CSV (dari ERP)</Label>
          <Input
            id="catalog"
            type="file"
            accept=".csv,text/csv"
            onChange={(e) => setCatalogFile(e.target.files?.[0] ?? null)}
            className="file:mr-3 file:rounded-sm file:border-0 file:bg-shopee-light file:px-2 file:py-1 file:text-shopee"
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="bundles">File Bundling CSV (opsional)</Label>
          <Input
            id="bundles"
            type="file"
            accept=".csv,text/csv"
            onChange={(e) => setBundleFile(e.target.files?.[0] ?? null)}
            className="file:mr-3 file:rounded-sm file:border-0 file:bg-shopee-light file:px-2 file:py-1 file:text-shopee"
          />
        </div>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <Button type="submit" disabled={busy}>
          {busy ? "Mengimpor…" : "Impor Sekarang"}
        </Button>
      </form>

      {result && (
        <div className="rounded-sm border border-neutral-200 bg-white p-4 text-sm">
          {result.catalog && (
            <div className="space-y-1">
              <p className="font-medium text-neutral-900">
                Katalog: {result.catalog.created} produk baru · {result.catalog.updated} diperbarui ·{" "}
                {result.catalog.rowCount} baris dibaca
              </p>
              {result.catalog.errors.length > 0 && (
                <ul className="list-inside list-disc text-amber-700">
                  {result.catalog.errors.map((e, i) => (
                    <li key={i}>
                      baris {e.line ?? "?"} {e.sku ? `[${e.sku}]` : ""}: {e.message}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
          {result.bundles && (
            <p className="mt-2 font-medium text-neutral-900">
              Bundling: {result.bundles.created} baru · {result.bundles.updated} diperbarui
            </p>
          )}
        </div>
      )}
    </div>
  );
}
