import { getSiteDisplay } from "@/lib/admin/settings";
import { saveSiteDisplayAction } from "@/lib/admin/actions";
import { BOTTOM_NAV_ICON_OPTIONS } from "@/lib/nav";
import { AdminPageHeader } from "@/components/admin/page-header";
import { AdminBanner } from "@/components/admin/banner";
import { SubmitButton } from "@/components/admin/submit-button";
import { RepeatableList } from "@/components/admin/repeatable-list";

// Halaman tampilan situs membaca DB — blocking render.
export const instant = false;

interface Props {
  searchParams: Promise<{ pesan?: string }>;
}

const inputCls =
  "h-9 w-full rounded-lg border border-neutral-300 bg-white px-2.5 text-sm text-neutral-900 outline-none focus:border-shopee focus:ring-2 focus:ring-shopee/15";
const labelCls = "mb-1 block text-xs font-medium text-neutral-600";
const sectionCls = "rounded-xl border border-neutral-200/80 bg-white p-4 sm:p-5";
const noteCls = "text-[11px] leading-relaxed text-neutral-400";

export default async function AdminTampilanPage({ searchParams }: Props) {
  const { pesan } = await searchParams;
  const display = await getSiteDisplay();

  return (
    <div className="space-y-4">
      <AdminPageHeader
        title="Tampilan Website"
        description="Navigasi header, bottom navigation mobile, dan isi footer — semua bisa ditambah, diubah, atau dihapus."
      />

      {pesan ? <AdminBanner tone="success">{pesan}</AdminBanner> : null}

      <form action={saveSiteDisplayAction} className="space-y-4">
        {/* Nav header */}
        <section className={sectionCls}>
          <h2 className="mb-1 text-sm font-semibold text-neutral-900">Navigasi Header (desktop)</h2>
          <p className="mb-3 text-xs text-neutral-400">
            Link di bawah logo toko. Anchor beranda memakai format <code>/#produk</code>,{" "}
            <code>/#flash-sale</code>, <code>/#kategori</code>. Kosongkan semua = nav disembunyikan.
          </p>
          <RepeatableList
            name="navLinks"
            items={display.navLinks.map((l) => ({ label: l.label, href: l.href }))}
            fields={[
              { key: "label", label: "Label", placeholder: "Semua Produk" },
              { key: "href", label: "URL / anchor", placeholder: "/#produk" },
            ]}
            max={8}
            addLabel="+ Tambah menu"
          />
        </section>

        {/* Bottom nav */}
        <section className={sectionCls}>
          <h2 className="mb-1 text-sm font-semibold text-neutral-900">Bottom Navigation (mobile)</h2>
          <p className="mb-3 text-xs text-neutral-400">
            Menu di bagian bawah layar HP. Anchor hanya berguna untuk item beranda (href{" "}
            <code>/</code> + hash <code>#produk</code>). Hapus semua = bottom nav hilang.
          </p>
          <RepeatableList
            name="bottomNav"
            items={display.bottomNav.map((b) => ({
              label: b.label,
              href: b.href,
              hash: b.hash,
              icon: b.icon,
            }))}
            fields={[
              { key: "label", label: "Label", placeholder: "Produk" },
              { key: "href", label: "Halaman", placeholder: "/" },
              { key: "hash", label: "Anchor (opsional)", placeholder: "#produk" },
              {
                key: "icon",
                label: "Ikon",
                type: "select",
                options: BOTTOM_NAV_ICON_OPTIONS,
              },
            ]}
            max={5}
            addLabel="+ Tambah menu"
          />
        </section>

        {/* Footer */}
        <section className={sectionCls}>
          <h2 className="mb-1 text-sm font-semibold text-neutral-900">Footer — Layanan Pelanggan</h2>
          <p className="mb-3 text-xs text-neutral-400">
            Kolom pertama di footer. Hapus semua baris = kolom disembunyikan.
          </p>
          <RepeatableList
            name="footerLayanan"
            items={display.footerLayanan.map((l) => ({ label: l.label, href: l.href }))}
            fields={[
              { key: "label", label: "Label", placeholder: "Cek Status Pesanan" },
              { key: "href", label: "URL", placeholder: "/pesanan" },
            ]}
            max={8}
            addLabel="+ Tambah link"
          />
        </section>

        <section className={sectionCls}>
          <h2 className="mb-1 text-sm font-semibold text-neutral-900">Footer — Tentang Kami</h2>
          <p className="mb-3 text-xs text-neutral-400">
            Isi <strong>URL kosong</strong> untuk teks biasa (bukan link).
          </p>
          <RepeatableList
            name="footerTentang"
            items={display.footerTentang.map((l) => ({ label: l.label, href: l.href }))}
            fields={[
              { key: "label", label: "Teks", placeholder: "Katalog Produk" },
              { key: "href", label: "URL (kosong = teks)", placeholder: "/" },
            ]}
            max={8}
            addLabel="+ Tambah baris"
          />
        </section>

        <section className={sectionCls}>
          <h2 className="mb-1 text-sm font-semibold text-neutral-900">Footer — Metode Pembayaran</h2>
          <p className="mb-3 text-xs text-neutral-400">
            Chip di kolom “Pembayaran”. Kurir diambil otomatis dari menu Pengiriman.
          </p>
          <RepeatableList
            name="footerPayments"
            items={display.footerPayments.map((p) => ({ text: p }))}
            fields={[{ key: "text", label: "Metode", placeholder: "QRIS" }]}
            max={12}
            addLabel="+ Tambah metode"
          />

          <div className="mt-4">
            <label className={labelCls} htmlFor="copyright">
              Teks copyright
            </label>
            <input
              id="copyright"
              name="copyright"
              defaultValue={display.copyright}
              className={inputCls}
            />
            <p className={`mt-1 ${noteCls}`}>
              Token <code>{"{tahun}"}</code> = tahun berjalan, <code>{"{toko}"}</code> = nama toko.
            </p>
          </div>
        </section>

        <div className="flex flex-wrap items-center gap-2">
          <SubmitButton pendingText="Menyimpan…">Simpan Tampilan</SubmitButton>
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
