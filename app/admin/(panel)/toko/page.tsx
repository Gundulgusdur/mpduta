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

const inputCls =
  "h-9 w-full rounded-lg border border-neutral-300 bg-white px-2.5 text-sm text-neutral-900 outline-none focus:border-shopee focus:ring-2 focus:ring-shopee/15";
const labelCls = "mb-1 block text-xs font-medium text-neutral-600";

export default async function AdminTokoPage({ searchParams }: Props) {
  const { pesan } = await searchParams;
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
      {savedAt ? (
        <p className="text-[11px] text-neutral-400">
          Terakhir disimpan {savedAt.toLocaleString("id-ID")}.
        </p>
      ) : null}

      <form action={saveProfileAction} className="space-y-4">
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
              <label className={labelCls} htmlFor="logoUrl">URL logo (opsional)</label>
              <input id="logoUrl" name="logoUrl" type="url" defaultValue={profile.logoUrl} placeholder="https://…/logo.png" className={inputCls} />
              <p className="mt-1 text-[11px] text-neutral-400">
                Kosong = inisial nama toko dipakai sebagai logo (seperti sekarang).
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
