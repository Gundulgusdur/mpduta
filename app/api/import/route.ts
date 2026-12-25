import { NextResponse } from "next/server";
import { importBundles, importCatalog } from "@/lib/import/catalog";
import { isAdmin } from "@/lib/admin/auth";

/**
 * POST /api/import — dipanggil dari panel admin (components/admin/import-form).
 * Body JSON: { catalog?: string (isi CSV), bundles?: string, filename?: string }
 * Wajib sesi admin (cookie login).
 */
export async function POST(req: Request) {
  if (!(await isAdmin())) {
    return NextResponse.json({ error: "Tidak diizinkan — login admin diperlukan" }, { status: 401 });
  }
  try {
    const body = (await req.json()) as {
      catalog?: string;
      bundles?: string;
      filename?: string;
    };

    const result: Record<string, unknown> = {};
    if (body.catalog) {
      result.catalog = await importCatalog(body.catalog, body.filename ?? "katalog.csv");
    }
    if (body.bundles) {
      result.bundles = await importBundles(body.bundles);
    }
    if (!body.catalog && !body.bundles) {
      return NextResponse.json({ error: "Tidak ada file CSV yang dikirim" }, { status: 400 });
    }
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Impor gagal" },
      { status: 500 },
    );
  }
}
