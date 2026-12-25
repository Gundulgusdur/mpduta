import { prisma } from "@/lib/prisma";
import { formatIDR } from "@/lib/format";
import {
  saveShippingMethodAction,
  toggleShippingMethodAction,
  deleteShippingMethodAction,
  saveShippingRulesAction,
  saveStoreOriginAction,
} from "@/lib/admin/actions";
import { getStoreProfile } from "@/lib/admin/settings";
import { AdminPageHeader } from "@/components/admin/page-header";
import { AdminBanner } from "@/components/admin/banner";
import { SubmitButton } from "@/components/admin/submit-button";
import { AdminIcon } from "@/components/admin/icons";
import { Badge } from "@/components/ui/badge";

// Halaman pengiriman membaca DB — blocking render.
export const instant = false;

interface Props {
  searchParams: Promise<{ pesan?: string; galat?: string }>;
}

const GALAT: Record<string, string> = {
  data: "Nama layanan & kurir wajib diisi.",
  simpan: "Gagal menyimpan layanan — coba lagi.",
};

const inputCls =
  "h-9 w-full rounded-lg border border-neutral-300 bg-white px-2.5 text-sm text-neutral-900 outline-none focus:border-shopee focus:ring-2 focus:ring-shopee/15";
const labelCls = "mb-1 block text-xs font-medium text-neutral-600";

export default async function AdminPengirimanPage({ searchParams }: Props) {
  const { pesan, galat } = await searchParams;

  let methods: {
    id: string;
    code: string;
    name: string;
    courier: string;
    service: string | null;
    description: string | null;
    flatCost: unknown;
    etaMinDays: number | null;
    etaMaxDays: number | null;
    isActive: boolean;
    sortOrder: number;
    _count: { orders: number };
  }[] = [];
  let freeShippingMin: number | null = null;
  let shippingNote = "";
  const profile = await getStoreProfile();
  let dbError = false;

  try {
    const [rows, setting] = await Promise.all([
      prisma.shippingMethod.findMany({
        orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
        include: { _count: { select: { orders: true } } },
      }),
      prisma.siteSetting.findUnique({ where: { key: "toko" } }),
    ]);
    methods = rows;
    const raw = setting?.value as { shipping?: { freeShippingMin?: number | null; note?: string } } | null;
    freeShippingMin = typeof raw?.shipping?.freeShippingMin === "number" ? raw.shipping.freeShippingMin : null;
    shippingNote = typeof raw?.shipping?.note === "string" ? raw.shipping.note : "";
  } catch {
    dbError = true;
  }

  const eta = (m: { etaMinDays: number | null; etaMaxDays: number | null }) => {
    if (!m.etaMinDays && !m.etaMaxDays) return "—";
    if (m.etaMinDays && m.etaMaxDays) return `${m.etaMinDays}–${m.etaMaxDays} hari`;
    return `${m.etaMinDays ?? m.etaMaxDays} hari`;
  };

  return (
    <div className="space-y-4">
      <AdminPageHeader
        title="Pengiriman"
        description="Tarif flat per kurir yang dipilih pembeli saat checkout, alamat asal toko, dan aturan gratis ongkir."
      />

      {pesan ? <AdminBanner tone="success">{pesan}</AdminBanner> : null}
      {galat ? <AdminBanner tone="error">{GALAT[galat] ?? "Aksi gagal — coba lagi."}</AdminBanner> : null}
      {dbError ? (
        <AdminBanner tone="warning">
          Database belum terhubung — layanan pengiriman belum bisa dimuat.
        </AdminBanner>
      ) : null}

      {/* Layanan kurir */}
      <section className="overflow-hidden rounded-xl border border-neutral-200/80 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-100 px-4 py-3.5">
          <div>
            <h2 className="text-sm font-semibold text-neutral-900">
              Layanan Pengiriman{" "}
              <span className="font-normal text-neutral-400">({methods.length})</span>
            </h2>
            <p className="text-xs text-neutral-400">
              Urutan sesuai &quot;urutan tampil&quot; — terkecil dulu di checkout.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-lg bg-shopee-light px-2.5 py-1 text-[11px] font-medium text-shopee">
            Tarif flat manual (belum terhubung API kurir)
          </span>
        </div>

        {methods.length === 0 ? (
          <p className="px-4 py-8 text-center text-sm text-neutral-400">
            Belum ada layanan — tambahkan di bawah, lalu pembeli bisa memilih kurir saat checkout.
          </p>
        ) : (
          <ul className="divide-y divide-neutral-100">
            {methods.map((m) => (
              <li key={m.id} className="px-4 py-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-semibold text-neutral-900">{m.name}</p>
                      <span className="rounded bg-neutral-100 px-1.5 py-0.5 font-mono text-[10px] text-neutral-500">
                        {m.code}
                      </span>
                      {m.isActive ? <Badge variant="success">Aktif</Badge> : <Badge variant="muted">Nonaktif</Badge>}
                    </div>
                    <p className="mt-0.5 text-xs text-neutral-500">
                      {[m.courier, m.service].filter(Boolean).join(" · ")} · estimasi {eta(m)} ·{" "}
                      {m._count.orders} pesanan memakai layanan ini
                    </p>
                    {m.description ? (
                      <p className="mt-0.5 text-[11px] text-neutral-400">{m.description}</p>
                    ) : null}
                  </div>
                  <div className="text-right">
                    <p className="text-base font-bold tracking-tight text-neutral-900">
                      {Number(m.flatCost) > 0 ? formatIDR(String(m.flatCost)) : "Gratis"}
                    </p>
                    <p className="text-[10px] text-neutral-400">urutan {m.sortOrder}</p>
                  </div>
                </div>

                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  <form action={toggleShippingMethodAction}>
                    <input type="hidden" name="id" value={m.id} />
                    <SubmitButton variant="outline" size="sm" className="h-7 px-2 text-xs" pendingText="…">
                      {m.isActive ? "Nonaktifkan" : "Aktifkan"}
                    </SubmitButton>
                  </form>
                  <details className="group">
                    <summary className="inline-flex h-7 cursor-pointer list-none items-center gap-1 rounded-lg border border-neutral-200 px-2 text-xs font-medium text-neutral-600 transition-colors hover:border-neutral-300 hover:text-neutral-900">
                      <AdminIcon name="edit" className="h-3.5 w-3.5" />
                      Sunting
                    </summary>
                    <form
                      action={saveShippingMethodAction}
                      className="mt-2.5 grid gap-2.5 rounded-xl bg-neutral-50 p-3 sm:grid-cols-2"
                    >
                      <input type="hidden" name="id" value={m.id} />
                      <div className="sm:col-span-2">
                        <label className={labelCls}>Nama layanan</label>
                        <input name="name" defaultValue={m.name} required className={inputCls} />
                      </div>
                      <div>
                        <label className={labelCls}>Kurir</label>
                        <input name="courier" defaultValue={m.courier} required className={inputCls} placeholder="JNE / J&T / GoSend…" />
                      </div>
                      <div>
                        <label className={labelCls}>Layanan</label>
                        <input name="service" defaultValue={m.service ?? ""} className={inputCls} placeholder="REG / EZ / Instan…" />
                      </div>
                      <div>
                        <label className={labelCls}>Kode (unik)</label>
                        <input name="code" defaultValue={m.code} className={`${inputCls} font-mono`} />
                      </div>
                      <div>
                        <label className={labelCls}>Tarif (Rp)</label>
                        <input name="flatCost" type="number" min={0} step={1} defaultValue={Number(m.flatCost)} className={inputCls} />
                      </div>
                      <div>
                        <label className={labelCls}>Estimasi min (hari)</label>
                        <input name="etaMinDays" type="number" min={0} defaultValue={m.etaMinDays ?? ""} className={inputCls} />
                      </div>
                      <div>
                        <label className={labelCls}>Estimasi maks (hari)</label>
                        <input name="etaMaxDays" type="number" min={0} defaultValue={m.etaMaxDays ?? ""} className={inputCls} />
                      </div>
                      <div>
                        <label className={labelCls}>Urutan tampil</label>
                        <input name="sortOrder" type="number" min={0} defaultValue={m.sortOrder} className={inputCls} />
                      </div>
                      <div>
                        <label className={labelCls}>Keterangan (opsional)</label>
                        <input name="description" defaultValue={m.description ?? ""} className={inputCls} />
                      </div>
                      <label className="flex items-center gap-2 text-xs text-neutral-700 sm:col-span-2">
                        <input
                          type="checkbox"
                          name="isActive"
                          defaultChecked={m.isActive}
                          className="h-4 w-4 accent-[#d9480f]"
                        />
                        Tampilkan di checkout
                      </label>
                      <div className="flex items-center gap-2 sm:col-span-2">
                        <SubmitButton size="sm" pendingText="Menyimpan…">
                          Simpan layanan
                        </SubmitButton>
                      </div>
                    </form>
                  </details>
                  <form action={deleteShippingMethodAction} className="ml-auto">
                    <input type="hidden" name="id" value={m.id} />
                    <SubmitButton
                      variant="danger"
                      size="sm"
                      className="h-7 px-2 text-xs"
                      confirm={`Hapus layanan "${m.name}"?`}
                      pendingText="…"
                    >
                      Hapus
                    </SubmitButton>
                  </form>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Tambah layanan */}
      <section className="rounded-xl border border-neutral-200/80 bg-white p-4 sm:p-5">
        <h2 className="text-sm font-semibold text-neutral-900">Tambah Layanan Pengiriman</h2>
        <p className="mt-0.5 text-xs text-neutral-400">
          Contoh: JNE REG (flat Rp18.000, 2–4 hari), J&T EZ, SiCepat BEST, GoSend Instant, Ambil Sendiri (0).
        </p>
        <form action={saveShippingMethodAction} className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className={labelCls} htmlFor="newName">Nama layanan *</label>
            <input id="newName" name="name" required placeholder="JNE REG" className={inputCls} />
          </div>
          <div>
            <label className={labelCls} htmlFor="newCourier">Kurir *</label>
            <input id="newCourier" name="courier" required placeholder="JNE" className={inputCls} />
          </div>
          <div>
            <label className={labelCls} htmlFor="newService">Layanan</label>
            <input id="newService" name="service" placeholder="REG" className={inputCls} />
          </div>
          <div>
            <label className={labelCls} htmlFor="newCost">Tarif (Rp) *</label>
            <input id="newCost" name="flatCost" type="number" min={0} step={1} required defaultValue={0} className={inputCls} />
          </div>
          <div>
            <label className={labelCls} htmlFor="newEtaMin">Estimasi min (hari)</label>
            <input id="newEtaMin" name="etaMinDays" type="number" min={0} placeholder="2" className={inputCls} />
          </div>
          <div>
            <label className={labelCls} htmlFor="newEtaMax">Estimasi maks (hari)</label>
            <input id="newEtaMax" name="etaMaxDays" type="number" min={0} placeholder="4" className={inputCls} />
          </div>
          <div>
            <label className={labelCls} htmlFor="newSort">Urutan tampil</label>
            <input id="newSort" name="sortOrder" type="number" min={0} defaultValue={methods.length + 1} className={inputCls} />
          </div>
          <div className="flex items-end">
            <label className="flex items-center gap-2 text-xs text-neutral-700">
              <input type="checkbox" name="isActive" defaultChecked className="h-4 w-4 accent-[#d9480f]" />
              Aktif
            </label>
          </div>
          <div className="sm:col-span-2">
            <label className={labelCls} htmlFor="newDesc">Keterangan (opsional)</label>
            <input id="newDesc" name="description" placeholder="Mis. dikirim dari gudang Cibinong" className={inputCls} />
          </div>
          <div className="flex items-end sm:col-span-2">
            <SubmitButton pendingText="Menyimpan…">
              <AdminIcon name="plus" className="h-4 w-4" />
              Tambah Layanan
            </SubmitButton>
          </div>
        </form>
      </section>

      <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
        {/* Alamat asal toko */}
        <section className="rounded-xl border border-neutral-200/80 bg-white p-4 sm:p-5">
          <h2 className="text-sm font-semibold text-neutral-900">Alamat Asal Toko (Pengirim)</h2>
          <p className="mt-0.5 text-xs text-neutral-400">
            Dipakai di label pengiriman & faktur. Sama dengan Profil Toko.
          </p>
          <form action={saveStoreOriginAction} className="mt-3 grid gap-2.5 sm:grid-cols-2">
            <div>
              <label className={labelCls} htmlFor="pic">Nama PIC</label>
              <input id="pic" name="pic" defaultValue={profile.address.pic} placeholder="mis. Duta" className={inputCls} />
            </div>
            <div>
              <label className={labelCls} htmlFor="originPhone">Telepon/WA PIC</label>
              <input id="originPhone" name="phone" inputMode="tel" defaultValue={profile.address.phone} placeholder="08xxxxxxxxxx" className={inputCls} />
            </div>
            <div className="sm:col-span-2">
              <label className={labelCls} htmlFor="line1">Alamat</label>
              <textarea id="line1" name="line1" rows={2} defaultValue={profile.address.line1} className="min-h-14 w-full rounded-lg border border-neutral-300 bg-white px-2.5 py-2 text-sm outline-none focus:border-shopee focus:ring-2 focus:ring-shopee/15" placeholder="Jalan, gang, nomor building…" />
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
              <SubmitButton variant="outline" pendingText="Menyimpan…">
                Simpan Alamat Asal
              </SubmitButton>
            </div>
          </form>
        </section>

        {/* Aturan ongkir */}
        <section className="rounded-xl border border-neutral-200/80 bg-white p-4 sm:p-5">
          <h2 className="text-sm font-semibold text-neutral-900">Aturan Ongkir</h2>
          <p className="mt-0.5 text-xs text-neutral-400">
            Gratis ongkir otomatis saat subtotal memenuhi syarat (dihitung server saat checkout).
          </p>
          <form action={saveShippingRulesAction} className="mt-3 space-y-2.5">
            <div>
              <label className={labelCls} htmlFor="freeShippingMin">
                Gratis ongkir minimal belanja (Rp)
              </label>
              <input
                id="freeShippingMin"
                name="freeShippingMin"
                type="number"
                min={0}
                step={1}
                defaultValue={freeShippingMin ?? ""}
                placeholder="Kosong = selalu berbayar"
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls} htmlFor="shippingNote">Catatan pengiriman (tampil di checkout)</label>
              <textarea
                id="shippingNote"
                name="shippingNote"
                rows={2}
                defaultValue={shippingNote}
                placeholder="Mis. Pengiriman dari Cibinong — paket di atas 20 kg memakai 2 dus."
                className="min-h-14 w-full rounded-lg border border-neutral-300 bg-white px-2.5 py-2 text-sm outline-none focus:border-shopee focus:ring-2 focus:ring-shopee/15"
              />
            </div>
            <SubmitButton variant="outline" pendingText="Menyimpan…">
              Simpan Aturan Ongkir
            </SubmitButton>
          </form>
          <p className="mt-3 rounded-lg bg-shopee-light px-3 py-2 text-[11px] leading-relaxed text-neutral-600">
            Estimasi (ETA) bersifat informasi — admin tetap mengonfirmasi resi & kurir saat pesanan dikirim dari
            halaman Pesanan.
          </p>
        </section>
      </div>
    </div>
  );
}
