import { prisma } from "@/lib/prisma";
import { getHomeContent } from "@/lib/admin/settings";
import { saveHomeContentAction } from "@/lib/admin/actions";
import { AdminPageHeader } from "@/components/admin/page-header";
import { AdminBanner } from "@/components/admin/banner";
import { SubmitButton } from "@/components/admin/submit-button";
import { SectionList } from "@/components/admin/section-list";
import { RepeatableList } from "@/components/admin/repeatable-list";

// Halaman tampilan beranda membaca DB — blocking render.
export const instant = false;

interface Props {
  searchParams: Promise<{ pesan?: string }>;
}

const inputCls =
  "h-9 w-full rounded-lg border border-neutral-300 bg-white px-2.5 text-sm text-neutral-900 outline-none focus:border-shopee focus:ring-2 focus:ring-shopee/15";
const labelCls = "mb-1 block text-xs font-medium text-neutral-600";
const sectionCls = "rounded-xl border border-neutral-200/80 bg-white p-4 sm:p-5";
const noteCls = "text-[11px] leading-relaxed text-neutral-400";

export default async function AdminBerandaPage({ searchParams }: Props) {
  const { pesan } = await searchParams;
  const home = await getHomeContent();

  let products: { id: string; sku: string; name: string }[] = [];
  try {
    products = await prisma.product.findMany({
      where: { isActive: true },
      select: { id: true, sku: true, name: true },
      orderBy: { name: "asc" },
    });
  } catch {
    products = [];
  }
  const selected = new Set(home.flashSale.productIds);

  return (
    <div className="space-y-4">
      <AdminPageHeader
        title="Tampilan Beranda"
        description="Atur bagian yang tampil, urutannya, flash sale, dan konten pendukung di halaman utama toko."
      />

      {pesan ? <AdminBanner tone="success">{pesan}</AdminBanner> : null}

      <form action={saveHomeContentAction} className="space-y-4">
        {/* Urutan & visibilitas section */}
        <section className={sectionCls}>
          <h2 className="mb-1 text-sm font-semibold text-neutral-900">Bagian yang Tampil</h2>
          <p className="mb-3 text-xs text-neutral-400">
            Centang untuk menampilkan, hilangkan centang untuk menyembunyikan. Tombol ▲▼ mengatur
            urutan di halaman utama.
          </p>
          <SectionList
            items={home.sections}
            hint="Section dengan list kosong (mis. testimoni tanpa baris) otomatis tidak tampil."
          />
        </section>

        {/* Hero */}
        <section className={sectionCls}>
          <h2 className="mb-3 text-sm font-semibold text-neutral-900">Hero</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className={labelCls} htmlFor="heroBadge">
                Badge (teks kecil di atas judul)
              </label>
              <input id="heroBadge" name="heroBadge" defaultValue={home.heroBadge} className={inputCls} />
            </div>
            <div>
              <label className={labelCls} htmlFor="heroTitle">
                Judul
              </label>
              <input id="heroTitle" name="heroTitle" defaultValue={home.heroTitle} className={inputCls} />
            </div>
            <div>
              <label className={labelCls} htmlFor="heroHighlight">
                Judul — bagian oranye
              </label>
              <input
                id="heroHighlight"
                name="heroHighlight"
                defaultValue={home.heroHighlight}
                className={inputCls}
              />
            </div>
            <div className="sm:col-span-2">
              <label className={labelCls} htmlFor="heroSubtitle">
                Subjudul
              </label>
              <textarea
                id="heroSubtitle"
                name="heroSubtitle"
                rows={2}
                defaultValue={home.heroSubtitle}
                className="min-h-16 w-full rounded-lg border border-neutral-300 bg-white px-2.5 py-2 text-sm outline-none focus:border-shopee focus:ring-2 focus:ring-shopee/15"
              />
            </div>
          </div>

          <div className="mt-4">
            <p className={labelCls}>Poin keunggulan di bawah hero</p>
            <RepeatableList
              name="trustPoints"
              items={home.trustPoints.map((p) => ({ text: p }))}
              fields={[{ key: "text", label: "Poin", placeholder: "Garansi retur 3×24 jam" }]}
              max={6}
              addLabel="+ Tambah poin"
            />
          </div>
        </section>

        {/* Flash sale */}
        <section className={sectionCls}>
          <h2 className="mb-1 text-sm font-semibold text-neutral-900">Flash Sale</h2>
          <p className="mb-3 text-xs text-neutral-400">
            Produk mana yang tampil di blok Flash Sale beranda.
          </p>

          <div className="grid gap-3 sm:grid-cols-2">
            <fieldset className="rounded-lg border border-neutral-200 p-3">
              <legend className="px-1 text-xs font-medium text-neutral-600">Sumber produk</legend>
              <label className="mt-1 flex cursor-pointer items-start gap-2 text-sm text-neutral-700">
                <input
                  type="radio"
                  name="flashMode"
                  value="manual"
                  defaultChecked={home.flashSale.mode === "manual"}
                  className="mt-1 h-4 w-4 accent-[#d9480f]"
                />
                <span>
                  <strong className="font-medium">Pilih manual</strong>
                  <span className="block text-[11px] text-neutral-400">
                    Centang produk di bawah (mode ini yang dipakai bila produk dipilih).
                  </span>
                </span>
              </label>
              <label className="mt-2 flex cursor-pointer items-start gap-2 text-sm text-neutral-700">
                <input
                  type="radio"
                  name="flashMode"
                  value="auto"
                  defaultChecked={home.flashSale.mode === "auto"}
                  className="mt-1 h-4 w-4 accent-[#d9480f]"
                />
                <span>
                  <strong className="font-medium">Otomatis</strong>
                  <span className="block text-[11px] text-neutral-400">
                    Produk dengan tier harga diskon (harga grosir lebih murah dari harga dasar).
                  </span>
                </span>
              </label>
            </fieldset>

            <div className="space-y-3">
              <div>
                <label className={labelCls} htmlFor="flashBadge">
                  Label promo
                </label>
                <input
                  id="flashBadge"
                  name="flashBadge"
                  defaultValue={home.flashSale.badge}
                  placeholder="Harga Spesial"
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls} htmlFor="flashMax">
                  Maksimum produk tampil
                </label>
                <input
                  id="flashMax"
                  name="flashMax"
                  type="number"
                  min={1}
                  max={24}
                  defaultValue={home.flashSale.maxItems}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls} htmlFor="flashEndsAt">
                  Berakhir pada
                </label>
                <input
                  id="flashEndsAt"
                  name="flashEndsAt"
                  type="datetime-local"
                  defaultValue={home.flashSale.endsAt ?? ""}
                  className={inputCls}
                />
                <p className={`mt-1 ${noteCls}`}>
                  Kosong = hitung mundur ke tengah malam (reset tiap hari).
                </p>
              </div>
            </div>
          </div>

          <div className="mt-3">
            <p className={labelCls}>
              Produk dipilih ({selected.size} dipilih) — dipakai saat mode <strong>Manual</strong>
            </p>
            {products.length === 0 ? (
              <p className={noteCls}>Katalog kosong — impor/seed dulu lewat menu Katalog.</p>
            ) : (
              <div className="max-h-64 space-y-0.5 overflow-y-auto rounded-lg border border-neutral-200 p-2">
                {products.map((p) => (
                  <label
                    key={p.id}
                    className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1 text-xs transition-colors hover:bg-neutral-50"
                  >
                    <input
                      type="checkbox"
                      name="flashProducts"
                      value={p.id}
                      defaultChecked={selected.has(p.id)}
                      className="h-3.5 w-3.5 shrink-0 accent-[#d9480f]"
                    />
                    <span className="min-w-0 flex-1 truncate text-neutral-700">{p.name}</span>
                    <span className="shrink-0 font-mono text-[10px] text-neutral-400">{p.sku}</span>
                  </label>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Strip keunggulan */}
        <section className={sectionCls}>
          <h2 className="mb-1 text-sm font-semibold text-neutral-900">Strip Keunggulan</h2>
          <p className="mb-3 text-xs text-neutral-400">
            Kartu keunggulan di bawah hero (ikon emoji + judul + deskripsi). Maks. 6.
          </p>
          <RepeatableList
            name="trustStrip"
            items={home.trustStrip}
            fields={[
              { key: "icon", label: "Ikon (emoji)", placeholder: "🏭" },
              { key: "title", label: "Judul", placeholder: "Produksi Sendiri" },
              { key: "desc", label: "Deskripsi", placeholder: "Kualitas & harga pabrik" },
            ]}
            max={6}
          />
        </section>

        {/* Cara pesan */}
        <section className={sectionCls}>
          <h2 className="mb-1 text-sm font-semibold text-neutral-900">Cara Pesan</h2>
          <p className="mb-3 text-xs text-neutral-400">
            Blok “Cara Pesan — N Langkah” di beranda. Nomor langkah otomatis dari urutan baris.
          </p>
          <RepeatableList
            name="steps"
            items={home.steps}
            fields={[
              { key: "title", label: "Judul langkah", placeholder: "Pilih Produk & Jumlah" },
              {
                key: "desc",
                label: "Deskripsi",
                placeholder: "Harga per pcs turun otomatis sesuai jumlah…",
                type: "textarea",
              },
            ]}
            max={6}
          />
        </section>

        {/* Testimoni */}
        <section className={sectionCls}>
          <h2 className="mb-1 text-sm font-semibold text-neutral-900">Testimoni</h2>
          <p className="mb-3 text-xs text-neutral-400">
            Blok “Apa Kata Pelanggan” di beranda.
          </p>
          <RepeatableList
            name="testimonials"
            items={home.testimonials}
            fields={[
              { key: "quote", label: "Kutipan", placeholder: "Cup untuk katering rapi…" },
              { key: "name", label: "Nama", placeholder: "Bu Ratna" },
              { key: "role", label: "Keterangan", placeholder: "Katering & Frozen Food" },
            ]}
            max={6}
            addLabel="+ Tambah testimoni"
          />
        </section>

        <div className="flex flex-wrap items-center gap-2">
          <SubmitButton pendingText="Menyimpan…">Simpan Tampilan Beranda</SubmitButton>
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
