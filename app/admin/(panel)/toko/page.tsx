import { prisma } from "@/lib/prisma";
import { getStoreProfile } from "@/lib/admin/settings";
import { saveProfileAction } from "@/lib/admin/actions";
import { AdminPageHeader } from "@/components/admin/page-header";
import { AdminBanner } from "@/components/admin/banner";
import { AdminCard } from "@/components/admin/card";
import { AdminActionBar } from "@/components/admin/action-bar";
import {
  fieldInputCls,
  fieldLabelCls,
  fieldTextareaCls,
  fieldHintCls,
} from "@/components/admin/form-fields";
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

      <form action={saveProfileAction} className="space-y-4">
        <AdminCard>
          <h2 className="mb-3 text-sm font-semibold text-neutral-900">Identitas Toko</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className={fieldLabelCls} htmlFor="name">Nama toko</label>
              <input id="name" name="name" defaultValue={profile.name} required className={fieldInputCls} />
            </div>
            <div>
              <label className={fieldLabelCls} htmlFor="tagline">Tagline</label>
              <input id="tagline" name="tagline" defaultValue={profile.tagline} className={fieldInputCls} placeholder="CUP & PACKAGING CUSTOM" />
            </div>
            <div className="sm:col-span-2">
              <label className={fieldLabelCls} htmlFor="description">Deskripsi singkat</label>
              <textarea
                id="description"
                name="description"
                rows={3}
                defaultValue={profile.description}
                className={fieldTextareaCls}
              />
            </div>
            <div className="sm:col-span-2">
              <label className={fieldLabelCls} htmlFor="logoUrl">Logo toko</label>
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
                    className={fieldInputCls}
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
              <p className={fieldHintCls}>
                Dipakai di header, footer, dan halaman login admin. Unggah file (maks 2 MB) atau
                isi URL/path; kosongkan = tetap logo sekarang. Ikon tab browser (favicon) memakai
                logo bawaan situs.
              </p>
            </div>
          </div>
        </AdminCard>

        <AdminCard>
          <h2 className="mb-3 text-sm font-semibold text-neutral-900">Kontak & Jam Operasional</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className={fieldLabelCls} htmlFor="whatsapp">Nomor WhatsApp (tanpa +62)</label>
              <input id="whatsapp" name="whatsapp" inputMode="tel" defaultValue={profile.whatsapp} placeholder="62812xxxxxxx" className={fieldInputCls} />
            </div>
            <div>
              <label className={fieldLabelCls} htmlFor="instagram">Instagram (tanpa @)</label>
              <input id="instagram" name="instagram" defaultValue={profile.instagram} placeholder="dutasablonduta" className={fieldInputCls} />
            </div>
            <div className="sm:col-span-2">
              <label className={fieldLabelCls} htmlFor="hours">Jam operasional</label>
              <input id="hours" name="hours" defaultValue={profile.hours} className={fieldInputCls} placeholder="Senin–Sabtu · 08.00–17.00 WIB" />
            </div>
          </div>
          <p className="mt-3 rounded-lg bg-shopee-light px-3 py-2 text-[11px] leading-relaxed text-neutral-600">
            Nomor WhatsApp dipakai untuk tombol chat, template pesan pesanan, dan alamat pengirim di
            label/faktur. Isi juga alamat pickup di menu <strong>Pengiriman</strong>.
          </p>
        </AdminCard>

        <AdminCard
          header={{
            title: "Lokasi Toko & Google Maps",
            description:
              "Alamat tampil di footer & section Lokasi Toko di beranda. Alamat yang sama dipakai sebagai alamat asal pengirim di menu Pengiriman.",
          }}
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className={fieldLabelCls} htmlFor="pic">Nama PIC (opsional)</label>
              <input id="pic" name="pic" defaultValue={profile.address.pic} className={fieldInputCls} />
            </div>
            <div>
              <label className={fieldLabelCls} htmlFor="originPhone">Telepon/WA PIC (opsional)</label>
              <input id="originPhone" name="phone" inputMode="tel" defaultValue={profile.address.phone} className={fieldInputCls} />
            </div>
            <div className="sm:col-span-2">
              <label className={fieldLabelCls} htmlFor="line1">Alamat</label>
              <textarea
                id="line1"
                name="line1"
                rows={2}
                defaultValue={profile.address.line1}
                placeholder="Jalan, nomor, patokan…"
                className={fieldTextareaCls}
              />
            </div>
            <div>
              <label className={fieldLabelCls} htmlFor="district">Kecamatan</label>
              <input id="district" name="district" defaultValue={profile.address.district} className={fieldInputCls} />
            </div>
            <div>
              <label className={fieldLabelCls} htmlFor="city">Kabupaten/Kota</label>
              <input id="city" name="city" defaultValue={profile.address.city} className={fieldInputCls} />
            </div>
            <div>
              <label className={fieldLabelCls} htmlFor="province">Provinsi</label>
              <input id="province" name="province" defaultValue={profile.address.province} className={fieldInputCls} />
            </div>
            <div>
              <label className={fieldLabelCls} htmlFor="postalCode">Kode pos</label>
              <input id="postalCode" name="postalCode" inputMode="numeric" defaultValue={profile.address.postalCode} className={fieldInputCls} />
            </div>
            <div className="sm:col-span-2">
              <label className={fieldLabelCls} htmlFor="mapsUrl">Link Google Maps (opsional)</label>
              <input
                id="mapsUrl"
                name="mapsUrl"
                type="text"
                defaultValue={profile.mapsUrl}
                placeholder="https://maps.app.goo.gl/… atau https://www.google.com/maps/place/…"
                className={fieldInputCls}
              />
              <p className={fieldHintCls}>
                Untuk tombol &ldquo;Buka di Google Maps&rdquo; di footer &amp; beranda. Salin dari
                Google Maps → Bagikan → Salin link.
              </p>
            </div>
            <div className="sm:col-span-2">
              <label className={fieldLabelCls} htmlFor="mapsEmbedUrl">Kode sematan / URL embed Google Maps (opsional)</label>
              <textarea
                id="mapsEmbedUrl"
                name="mapsEmbedUrl"
                rows={3}
                defaultValue={profile.mapsEmbedUrl}
                placeholder={'<iframe src="https://www.google.com/maps/embed?pb=…"></iframe>'}
                className={fieldTextareaCls}
              />
              <p className={fieldHintCls}>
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
        </AdminCard>

        <AdminCard
          header={{
            title: "Rekening Transfer (0% fee)",
            description:
              "Ditampilkan di halaman sukses & lacak pesanan sebagai alternatif bayar tanpa biaya gateway.",
          }}
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className={fieldLabelCls} htmlFor="bankName">Bank</label>
              <input id="bankName" name="bankName" defaultValue={profile.bankName} className={fieldInputCls} placeholder="BCA / Mandiri / BRI…" />
            </div>
            <div>
              <label className={fieldLabelCls} htmlFor="bankAccount">Nomor rekening</label>
              <input id="bankAccount" name="bankAccount" inputMode="numeric" defaultValue={profile.bankAccount} className={fieldInputCls} placeholder="1234567890" />
            </div>
          </div>
        </AdminCard>

        <AdminActionBar>
          <SubmitButton pendingText="Menyimpan…">Simpan Profil Toko</SubmitButton>
          <a
            href="/"
            target="_blank"
            className="text-xs font-medium text-neutral-400 transition-colors hover:text-shopee"
          >
            Lihat toko ↗
          </a>
        </AdminActionBar>
      </form>
    </div>
  );
}
