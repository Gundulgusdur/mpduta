import { prisma } from "@/lib/prisma";
import { getStoreProfile } from "@/lib/admin/settings";
import { saveProfileAction } from "@/lib/admin/actions";
import { AdminPageHeader } from "@/components/admin/page-header";
import { AdminBanner } from "@/components/admin/banner";
import { SubmitButton } from "@/components/admin/submit-button";

// Halaman profil toko membaca DB — blocking render.
export const instant = false;

interface Props {
  searchParams: Promise<{ pesan?: string; galat?: string }>;
}

const GALAT_LABEL: Record<string, string> = {
  blob: "Upload file butuh BLOB_READ_WRITE_TOKEN (Vercel Blob). Sementara isi URL/path logo saja.",
  logo: "File logo harus berupa gambar maksimal 2 MB.",
  upload: "Gagal mengunggah logo. Coba lagi.",
  maps: "Link Google Maps tidak valid. Gunakan link dari maps.google.com / maps.app.goo.gl.",
  embed: "Kode/URL sematan Google Maps tidak valid. Salin dari Google Maps → Bagikan → Sematkan peta.",
};

const inputCls =
  "h-9 w-full rounded-lg border border-neutral-300 bg-white px-2.5 text-sm text-neutral-900 outline-none focus:border-shopee focus:ring-2 focus:ring-shopee/15";
const labelCls = "mb-1 block text-xs font-medium text-neutral-600";

export default async function AdminTokoPage({ searchParams }: Props) {
  const { pesan, galat } = await searchParams;
  const profile = await getStoreProfile();

  let savedAt: Date | null = null;
  try {
    const row = await prisma.siteSetting.findUnique({ where: { key: "profil" } });
    savedAt = row?.updatedAt ?? null;
  } catch {
    // DB belum siap
  }

  return (
    <div className="space-y-4">
      <AdminPageHeader
        title="Profil Toko"
        description="Identitas & kontak yang dipakai di header, footer, faktur, dan tombol WhatsApp."
      />

      {pesan ? <AdminBanner tone="success">{pesan}</AdminBanner> : null}
      {galat ? (
        <AdminBanner tone="error">{GALAT_LABEL[galat] ?? "Gagal menyimpan profil toko."}</AdminBanner>
      ) : null}
      {savedAt ? (
        <p className="text-[11px] text-neutral-400">
          Terakhir disimpan {savedAt.toLocaleString("id-ID")}.
        </p>
      ) : null}

      <form action={saveProfileAction} encType="multipart/form-data" className="space-y-4">
        <section className="rounded-xl border border-neutral-200/80 bg-white p-4 sm:p-5">
          <h2 className="mb-3 text-sm font-semibold text-neutral-900">Identitas Toko</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className={labelCls} htmlFor="name">Nama toko</label>
              <input id="name" name="name" defaultValue={profile.name} required className={inputCls} />
            </div>
            <div>
              <label className={labelCls} htmlFor="tagline">Tagline</label>
              <input id="tagline" name="tagline" defaultValue={profile.tagline} className={inputCls} placeholder="CUP & PACKAGING CUSTOM" />
            </div>
            <div className="sm:col-span-2">
              <label className={labelCls} htmlFor="description">Deskripsi singkat</label>
              <textarea
                id="description"
                name="description"
                rows={3}
                defaultValue={profile.description}
                className="min-h-20 w-full rounded-lg border border-neutral-300 bg-white px-2.5 py-2 text-sm outline-none focus:border-shopee focus:ring-2 focus:ring-shopee/15"
              />
            </div>
            <div className="sm:col-span-2">
              <label className={labelCls} htmlFor="logoUrl">Logo toko</label>
              <div className="flex items-start gap-3">
                <span className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-neutral-200 bg-ink">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={profile.logoUrl} alt="Logo toko" className="h-full w-full object-cover" />
                </span>
                <div className="min-w-0 flex-1 space-y-2">
                  <input
                    id="logoUrl"
                    name="logoUrl"
                    type="text"
                    defaultValue={profile.logoUrl}
                    placeholder="/logo.png atau https://…/logo.png"
                    className={inputCls}
                  />
                  <input
                    id="logoFile"
                    name="logoFile"
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/svg+xml"
                    className="block w-full text-xs text-neutral-600 file:mr-3 file:rounded-lg file:border-0 file:bg-ink file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-white"
                  />
                </div>
              </div>
              <p className="mt-1 text-[11px] text-neutral-400">
                Dipakai di header, footer, dan halaman login admin. Unggah file (maks 2 MB) atau
                isi URL/path; kosongkan = tetap logo sekarang. Ikon tab browser (favicon) memakai
                logo bawaan situs.
              </p>
            </div>
          </div>
        </section>

        <section className="rounded-xl border border-neutral-200/80 bg-white p-4 sm:p-5">
          <h2 className="mb-3 text-sm font-semibold text-neutral-900">Kontak & Jam Operasional</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className={labelCls} htmlFor="whatsapp">Nomor WhatsApp (tanpa +62)</label>
              <input id="whatsapp" name="whatsapp" inputMode="tel" defaultValue={profile.whatsapp} placeholder="62812xxxxxxx" className={inputCls} />
            </div>
            <div>
              <label className={labelCls} htmlFor="instagram">Instagram (tanpa @)</label>
              <input id="instagram" name="instagram" defaultValue={profile.instagram} placeholder="dutasablonduta" className={inputCls} />
            </div>
            <div className="sm:col-span-2">
              <label className={labelCls} htmlFor="hours">Jam operasional</label>
              <input id="hours" name="hours" defaultValue={profile.hours} className={inputCls} placeholder="Senin–Sabtu · 08.00–17.00 WIB" />
            </div>
          </div>
          <p className="mt-3 rounded-lg bg-shopee-light px-3 py-2 text-[11px] leading-relaxed text-neutral-600">
            Nomor WhatsApp dipakai untuk tombol chat, template pesan pesanan, dan alamat pengirim di
            label/faktur. Isi juga alamat pickup di menu <strong>Pengiriman</strong>.
          </p>
        </section>

        <section className="rounded-xl border border-neutral-200/80 bg-white p-4 sm:p-5">
          <h2 className="mb-1 text-sm font-semibold text-neutral-900">Lokasi Toko &amp; Google Maps</h2>
          <p className="mb-3 text-xs text-neutral-400">
            Alamat tampil di footer &amp; section Lokasi Toko di beranda. Alamat yang sama dipakai
            sebagai alamat asal pengirim di menu Pengiriman.
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className={labelCls} htmlFor="pic">Nama PIC (opsional)</label>
              <input id="pic" name="pic" defaultValue={profile.address.pic} className={inputCls} />
            </div>
            <div>
              <label className={labelCls} htmlFor="originPhone">Telepon/WA PIC (opsional)</label>
              <input id="originPhone" name="phone" inputMode="tel" defaultValue={profile.address.phone} className={inputCls} />
            </div>
            <div className="sm:col-span-2">
              <label className={labelCls} htmlFor="line1">Alamat</label>
              <textarea
                id="line1"
                name="line1"
                rows={2}
                defaultValue={profile.address.line1}
                placeholder="Jalan, nomor, patokan…"
                className="min-h-14 w-full rounded-lg border border-neutral-300 bg-white px-2.5 py-2 text-sm outline-none focus:border-shopee focus:ring-2 focus:ring-shopee/15"
              />
            </div>
            <div>
              <label className={labelCls} htmlFor="district">Kecamatan</label>
              <input id="district" name="district" defaultValue={profile.address.district} className={inputCls} />
            </div>
            <div>
              <label className={labelCls} htmlFor="city">Kabupaten/Kota</label>
              <input id="city" name="city" defaultValue={profile.address.city} className={inputCls} />
            </div>
            <div>
              <label className={labelCls} htmlFor="province">Provinsi</label>
              <input id="province" name="province" defaultValue={profile.address.province} className={inputCls} />
            </div>
            <div>
              <label className={labelCls} htmlFor="postalCode">Kode pos</label>
              <input id="postalCode" name="postalCode" inputMode="numeric" defaultValue={profile.address.postalCode} className={inputCls} />
            </div>
            <div className="sm:col-span-2">
              <label className={labelCls} htmlFor="mapsUrl">Link Google Maps (opsional)</label>
              <input
                id="mapsUrl"
                name="mapsUrl"
                type="text"
                defaultValue={profile.mapsUrl}
                placeholder="https://maps.app.goo.gl/… atau https://www.google.com/maps/place/…"
                className={inputCls}
              />
              <p className="mt-1 text-[11px] text-neutral-400">
                Untuk tombol &ldquo;Buka di Google Maps&rdquo; di footer &amp; beranda. Salin dari
                Google Maps → Bagikan → Salin link.
              </p>
            </div>
            <div className="sm:col-span-2">
              <label className={labelCls} htmlFor="mapsEmbedUrl">Kode sematan / URL embed Google Maps (opsional)</label>
              <textarea
                id="mapsEmbedUrl"
                name="mapsEmbedUrl"
                rows={3}
                defaultValue={profile.mapsEmbedUrl}
                placeholder={'<iframe src="https://www.google.com/maps/embed?pb=…"></iframe>'}
                className="min-h-20 w-full rounded-lg border border-neutral-300 bg-white px-2.5 py-2 text-xs outline-none focus:border-shopee focus:ring-2 focus:ring-shopee/15"
              />
              <p className="mt-1 text-[11px] text-neutral-400">
                Untuk peta di section Lokasi Toko pada beranda. Google Maps → Bagikan → Sematkan
                peta → Salin HTML, tempel di sini.
              </p>
            </div>
            {profile.mapsEmbedUrl ? (
              <div className="overflow-hidden rounded-xl border border-neutral-200 sm:col-span-2">
                <iframe
                  src={profile.mapsEmbedUrl}
                  title="Pratinjau peta lokasi toko"
                  loading="lazy"
                  className="h-56 w-full border-0"
                />
              </div>
            ) : null}
          </div>
        </section>

        <section className="rounded-xl border border-neutral-200/80 bg-white p-4 sm:p-5">
          <h2 className="mb-1 text-sm font-semibold text-neutral-900">Rekening Transfer (0% fee)</h2>
          <p className="mb-3 text-xs text-neutral-400">
            Ditampilkan di halaman sukses &amp; lacak pesanan sebagai alternatif bayar tanpa biaya gateway.
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className={labelCls} htmlFor="bankName">Bank</label>
              <input id="bankName" name="bankName" defaultValue={profile.bankName} className={inputCls} placeholder="BCA / Mandiri / BRI…" />
            </div>
            <div>
              <label className={labelCls} htmlFor="bankAccount">Nomor rekening</label>
              <input id="bankAccount" name="bankAccount" inputMode="numeric" defaultValue={profile.bankAccount} className={inputCls} placeholder="1234567890" />
            </div>
          </div>
        </section>

        <div className="flex flex-wrap items-center gap-2">
          <SubmitButton pendingText="Menyimpan…">Simpan Profil Toko</SubmitButton>
          <a
            href="/"
            target="_blank"
            className="text-xs font-medium text-neutral-400 transition-colors hover:text-shopee"
          >
            Lihat toko ↗
          </a>
        </div>
      </form>
    </div>
  );
}
