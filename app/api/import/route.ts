import { NextResponse } from "next/server";
import { importBundles, importCatalog, type RowSource } from "@/lib/import/catalog";
import { isAdmin } from "@/lib/admin/auth";

/**
 * POST /api/import — dipanggil dari panel admin (components/admin/import-form).
 *
 * Multipart (disarankan): form-data dengan field `catalog` & `bundles` berisi
 * file .csv / .xlsx / .xls.
 * JSON (fallback): { catalog?: string (isi CSV), bundles?: string }.
 *
 * Wajib sesi admin (cookie login).
 */
export async function POST(req: Request) {
  if (!(await isAdmin())) {
    return NextResponse.json({ error: "Tidak diizinkan — login admin diperlukan" }, { status: 401 });
  }

  /** File → RowSource (biner untuk Excel, teks untuk CSV) + nama file. */
  const fromFile = async (
    value: FormDataEntryValue | null,
    fallbackName: string,
  ): Promise<{ source: RowSource; filename: string } | null> => {
    if (value instanceof File) {
      const filename = value.name || fallbackName;
      if (/\.(xlsx|xls)$/i.test(filename)) {
        return { source: new Uint8Array(await value.arrayBuffer()), filename };
      }
      return { source: await value.text(), filename };
    }
    if (typeof value === "string" && value.trim()) {
      return { source: value, filename: fallbackName };
    }
    return null;
  };

  try {
    const contentType = req.headers.get("content-type") ?? "";
    let catalog: { source: RowSource; filename: string } | null = null;
    let bundles: { source: RowSource; filename: string } | null = null;

    if (contentType.includes("multipart/form-data")) {
      const form = await req.formData();
      catalog = await fromFile(form.get("catalog"), "katalog.csv");
      bundles = await fromFile(form.get("bundles"), "bundles.csv");
    } else {
      const body = (await req.json().catch(() => null)) as {
        catalog?: string;
        bundles?: string;
        filename?: string;
      } | null;
      if (body?.catalog) catalog = { source: body.catalog, filename: body.filename ?? "katalog.csv" };
      if (body?.bundles) bundles = { source: body.bundles, filename: "bundles.csv" };
    }

    const result: Record<string, unknown> = {};
    if (catalog) {
      result.catalog = await importCatalog(catalog.source, catalog.filename);
    }
    if (bundles) {
      result.bundles = await importBundles(bundles.source, bundles.filename);
    }
    if (!catalog && !bundles) {
      return NextResponse.json({ error: "Tidak ada file yang dikirim" }, { status: 400 });
    }
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Impor gagal" },
      { status: 500 },
    );
  }
}
