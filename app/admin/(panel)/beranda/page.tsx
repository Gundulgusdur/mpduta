import { getHomeContent } from "@/lib/admin/settings";
import { saveHomeContentAction } from "@/lib/admin/actions";
import { AdminPageHeader } from "@/components/admin/page-header";
import { AdminBanner } from "@/components/admin/banner";
import { SubmitButton } from "@/components/admin/submit-button";

// Halaman konten beranda membaca DB — blocking render.
export const instant = false;

interface Props {
  searchParams: Promise<{ pesan?: string }>;
}

const inputCls =
  "h-9 w-full rounded-lg border border-neutral-300 bg-white px-2.5 text-sm text-neutral-900 outline-none focus:border-shopee focus:ring-2 focus:ring-shopee/15";
const labelCls = "mb-1 block text-xs font-medium text-neutral-600";

export default async function AdminBerandaPage({ searchParams }: Props) {
  const { pesan } = await searchParams;
  const home = await getHomeContent();

  return (
    <div className="space-y-4">
      <AdminPageHeader
        title="Konten Beranda"
        description="Hero & strip keunggulan di halaman utama toko."
      />

      {pesan ? <AdminBanner tone="success">{pesan}</AdminBanner> : null}

      <form action={saveHomeContentAction} className="space-y-4">
        <section className="rounded-xl border border-neutral-200/80 bg-white p-4 sm:p-5">
          <h2 className="mb-3 text-sm font-semibold text-neutral-900">Bagian Hero</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className={labelCls} htmlFor="heroBadge">Badge (teks kecil di atas judul)</label>
              <input id="heroBadge" name="heroBadge" defaultValue={home.heroBadge} className={inputCls} />
            </div>
            <div>
              <label className={labelCls} htmlFor="heroTitle">Judul</label>
              <input id="heroTitle" name="heroTitle" defaultValue={home.heroTitle} className={inputCls} />
            </div>
            <div>
              <label className={labelCls} htmlFor="heroHighlight">Judul — bagian oranye</label>
              <input id="heroHighlight" name="heroHighlight" defaultValue={home.heroHighlight} className={inputCls} />
            </div>
            <div className="sm:col-span-2">
              <label className={labelCls} htmlFor="heroSubtitle">Subjudul</label>
              <textarea
                id="heroSubtitle"
                name="heroSubtitle"
                rows={2}
                defaultValue={home.heroSubtitle}
                className="min-h-16 w-full rounded-lg border border-neutral-300 bg-white px-2.5 py-2 text-sm outline-none focus:border-shopee focus:ring-2 focus:ring-shopee/15"
              />
            </div>
          </div>
        </section>

        <section className="rounded-xl border border-neutral-200/80 bg-white p-4 sm:p-5">
          <h2 className="mb-1 text-sm font-semibold text-neutral-900">Strip Keunggulan (maks. 3)</h2>
          <p className="mb-3 text-xs text-neutral-400">
            Tampil di bawah hero & footer sebagai jaminan kepercayaan pembeli.
          </p>
          <div className="grid gap-3 sm:grid-cols-3">
            {home.trustPoints.map((p, i) => (
              <div key={i}>
                <label className={labelCls} htmlFor={`trustPoint-${i}`}>Poin {i + 1}</label>
                <input id={`trustPoint-${i}`} name="trustPoint" defaultValue={p} className={inputCls} />
              </div>
            ))}
          </div>
        </section>

        <div className="flex flex-wrap items-center gap-2">
          <SubmitButton pendingText="Menyimpan…">Simpan Konten Beranda</SubmitButton>
          <a
            href="/"
            target="_blank"
            className="text-xs font-medium text-neutral-400 transition-colors hover:text-shopee"
          >
            Lihat beranda ↗
          </a>
        </div>
      </form>
    </div>
  );
}
