import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { formatIDR } from "@/lib/format";
import {
  createVoucherAction,
  updateVoucherAction,
  toggleVoucherAction,
  deleteVoucherAction,
} from "@/lib/admin/actions";
import { AdminPageHeader } from "@/components/admin/page-header";
import { AdminBanner } from "@/components/admin/banner";
import { AdminTabs } from "@/components/admin/tabs";
import { SubmitButton } from "@/components/admin/submit-button";
import { AdminIcon } from "@/components/admin/icons";
import { Badge } from "@/components/ui/badge";

// Daftar voucher membaca DB — blocking render.
export const instant = false;

interface Props {
  searchParams: Promise<{ q?: string; status?: string; pesan?: string; galat?: string }>;
}

const GALAT: Record<string, string> = {
  kode: "Kode voucher wajib diisi.",
  nilai: "Nilai diskon harus lebih dari 0.",
  duplikat: "Kode voucher sudah dipakai.",
  simpan: "Gagal menyimpan voucher — coba lagi.",
};

const inputCls =
  "h-9 w-full rounded-lg border border-neutral-300 bg-white px-2.5 text-sm text-neutral-900 outline-none focus:border-shopee focus:ring-2 focus:ring-shopee/15";
const labelCls = "mb-1 block text-xs font-medium text-neutral-600";

const STATUS_TABS = [
  { key: "semua", label: "Semua" },
  { key: "aktif", label: "Aktif" },
  { key: "nonaktif", label: "Nonaktif" },
  { key: "personal", label: "Personal" },
] as const;

function dateInput(d: Date | null): string {
  if (!d) return "";
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export default async function AdminVoucherPage({ searchParams }: Props) {
  const sp = await searchParams;
  const q = (sp.q ?? "").trim();
  const status = STATUS_TABS.some((t) => t.key === sp.status) ? (sp.status ?? "semua") : "semua";

  let vouchers: {
    id: string;
    code: string;
    type: string;
    value: unknown;
    minPurchase: unknown;
    maxDiscount: unknown;
    usageLimit: number | null;
    usedCount: number;
    isActive: boolean;
    boundPhone: string | null;
    startsAt: Date | null;
    endsAt: Date | null;
  }[] = [];
  let counts = { semua: 0, aktif: 0, nonaktif: 0, personal: 0 };
  let dbError = false;

  try {
    const [rows, cAll, cAktif, cNonaktif, cPersonal] = await Promise.all([
      prisma.voucher.findMany({
        where: {
          ...(q
            ? {
                OR: [
                  { code: { contains: q, mode: "insensitive" } },
                  { boundPhone: { contains: q.replace(/\D/g, "") || q } },
                ],
              }
            : {}),
          ...(status === "aktif" ? { isActive: true } : {}),
          ...(status === "nonaktif" ? { isActive: false } : {}),
          ...(status === "personal" ? { boundPhone: { not: null } } : {}),
        },
        orderBy: [{ isActive: "desc" }, { createdAt: "desc" }],
        take: 100,
      }),
      prisma.voucher.count(),
      prisma.voucher.count({ where: { isActive: true } }),
      prisma.voucher.count({ where: { isActive: false } }),
      prisma.voucher.count({ where: { boundPhone: { not: null } } }),
    ]);
    vouchers = rows;
    counts = { semua: cAll, aktif: cAktif, nonaktif: cNonaktif, personal: cPersonal };
  } catch {
    dbError = true;
  }

  function valueLabel(v: (typeof vouchers)[number]): string {
    return v.type === "PERCENT" ? `${Number(v.value)}%` : formatIDR(Number(v.value));
  }

  function hrefWith(over: Record<string, string | undefined>): string {
    const params = new URLSearchParams();
    const merged = {
      q: q || undefined,
      status: status !== "semua" ? status : undefined,
      ...over,
    };
    for (const [k, v] of Object.entries(merged)) if (v) params.set(k, v);
    const s = params.toString();
    return s ? `/admin/voucher?${s}` : "/admin/voucher";
  }

  return (
    <div className="space-y-4">
      <AdminPageHeader
        title="Voucher & Promosi"
        description="Voucher umum untuk promo; voucher personal terikat nomor WhatsApp pelanggan loyal."
      />

      {sp.pesan ? <AdminBanner tone="success">{sp.pesan}</AdminBanner> : null}
      {sp.galat ? <AdminBanner tone="error">{GALAT[sp.galat] ?? "Aksi gagal — coba lagi."}</AdminBanner> : null}

      <AdminTabs
        tabs={STATUS_TABS.map((t) => ({
          href: hrefWith({ status: t.key === "semua" ? undefined : t.key }),
          label: t.label,
          count: counts[t.key],
          active: status === t.key,
        }))}
      />

      <form className="flex flex-wrap items-center gap-2">
        {status !== "semua" ? <input type="hidden" name="status" value={status} /> : null}
        <input
          name="q"
          defaultValue={q}
          placeholder="Cari kode / nomor WA…"
          aria-label="Cari voucher"
          className="h-9 w-56 rounded-lg border border-neutral-200 bg-white px-3 text-sm outline-none placeholder:text-neutral-400 focus:border-shopee"
        />
        <button
          type="submit"
          className="h-9 rounded-lg bg-ink px-4 text-xs font-semibold text-white transition-colors hover:bg-neutral-800"
        >
          Cari
        </button>
        {q || status !== "semua" ? (
          <Link href="/admin/voucher" className="text-xs font-medium text-neutral-400 hover:text-shopee">
            Reset
          </Link>
        ) : null}
      </form>

      {/* Buat voucher */}
      <section className="rounded-xl border border-neutral-200/80 bg-white p-4 sm:p-5">
        <h2 className="mb-3 text-sm font-semibold text-neutral-900">Buat Voucher Baru</h2>
        <form action={createVoucherAction} className="grid gap-3 sm:grid-cols-3 lg:grid-cols-4">
          <div>
            <label className={labelCls} htmlFor="code">Kode *</label>
            <input id="code" name="code" required placeholder="SABLON10" className={`${inputCls} uppercase`} />
          </div>
          <div>
            <label className={labelCls} htmlFor="type">Jenis</label>
            <select id="type" name="type" className={inputCls}>
              <option value="PERCENT">Diskon %</option>
              <option value="FIXED">Potongan Rp</option>
            </select>
          </div>
          <div>
            <label className={labelCls} htmlFor="value">Nilai *</label>
            <input id="value" name="value" type="number" min={1} required className={inputCls} />
          </div>
          <div>
            <label className={labelCls} htmlFor="minPurchase">Min. belanja</label>
            <input id="minPurchase" name="minPurchase" type="number" min={0} placeholder="—" className={inputCls} />
          </div>
          <div>
            <label className={labelCls} htmlFor="maxDiscount">Maks. diskon</label>
            <input id="maxDiscount" name="maxDiscount" type="number" min={0} placeholder="—" className={inputCls} />
          </div>
          <div>
            <label className={labelCls} htmlFor="usageLimit">Batas pakai</label>
            <input id="usageLimit" name="usageLimit" type="number" min={1} placeholder="∞" className={inputCls} />
          </div>
          <div>
            <label className={labelCls} htmlFor="startsAt">Mulai berlaku</label>
            <input id="startsAt" name="startsAt" type="date" className={inputCls} />
          </div>
          <div>
            <label className={labelCls} htmlFor="endsAt">Berlaku s.d.</label>
            <input id="endsAt" name="endsAt" type="date" className={inputCls} />
          </div>
          <div className="sm:col-span-2 lg:col-span-2">
            <label className={labelCls} htmlFor="boundPhone">Terikat nomor WA (voucher personal)</label>
            <input id="boundPhone" name="boundPhone" placeholder="62812xxxx" className={inputCls} />
          </div>
          <div className="flex items-end sm:col-span-3 lg:col-span-2">
            <SubmitButton pendingText="Membuat…">
              <AdminIcon name="plus" className="h-4 w-4" />
              Buat Voucher
            </SubmitButton>
          </div>
        </form>
      </section>

      {dbError ? (
        <AdminBanner tone="warning">Database belum terhubung — daftar voucher belum bisa dimuat.</AdminBanner>
      ) : vouchers.length === 0 ? (
        <div className="rounded-xl border border-neutral-200/80 bg-white p-8 text-center">
          <p className="text-sm text-neutral-500">Belum ada voucher pada filter ini.</p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-neutral-200/80 bg-white">
          <table className="w-full min-w-[880px] text-sm">
            <thead>
              <tr className="border-b border-neutral-100 text-left text-[11px] uppercase tracking-wide text-neutral-400">
                <th className="px-3 py-2.5 font-medium">Kode</th>
                <th className="px-3 py-2.5 font-medium">Nilai</th>
                <th className="px-3 py-2.5 font-medium">Syarat</th>
                <th className="px-3 py-2.5 font-medium">Periode</th>
                <th className="px-3 py-2.5 font-medium">Pakai</th>
                <th className="px-3 py-2.5 font-medium">Status</th>
                <th className="px-3 py-2.5 text-right font-medium">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {vouchers.map((v) => (
                <tr key={v.id} className="border-b border-neutral-50 last:border-0 align-top hover:bg-neutral-50/60">
                  <td className="px-3 py-2.5">
                    <p className="font-mono font-semibold text-neutral-800">{v.code}</p>
                    {v.boundPhone ? (
                      <p className="text-[11px] text-shopee">Personal · +{v.boundPhone}</p>
                    ) : (
                      <p className="text-[11px] text-neutral-400">Umum</p>
                    )}
                  </td>
                  <td className="px-3 py-2.5 font-medium text-shopee">{valueLabel(v)}</td>
                  <td className="px-3 py-2.5 text-xs text-neutral-500">
                    {v.minPurchase !== null ? `Min. ${formatIDR(Number(v.minPurchase))}` : "Tanpa min."}
                    {v.maxDiscount !== null ? ` · maks ${formatIDR(Number(v.maxDiscount))}` : ""}
                  </td>
                  <td className="px-3 py-2.5 text-xs text-neutral-500">
                    {v.startsAt ? v.startsAt.toLocaleDateString("id-ID") : "segera"} →{" "}
                    {v.endsAt ? v.endsAt.toLocaleDateString("id-ID") : "∞"}
                  </td>
                  <td className="px-3 py-2.5 text-neutral-600">
                    {v.usedCount}
                    {v.usageLimit !== null ? ` / ${v.usageLimit}` : ""}
                  </td>
                  <td className="px-3 py-2.5">
                    {v.isActive ? <Badge variant="success">Aktif</Badge> : <Badge variant="muted">Nonaktif</Badge>}
                  </td>
                  <td className="px-3 py-2.5">
                    <div className="flex items-center justify-end gap-1">
                      <details className="group">
                        <summary className="inline-flex h-7 cursor-pointer list-none items-center gap-1 rounded-lg border border-neutral-200 px-2 text-xs font-medium text-neutral-600 transition-colors hover:border-neutral-300 hover:text-neutral-900">
                          <AdminIcon name="edit" className="h-3.5 w-3.5" />
                          Sunting
                        </summary>
                        <form
                          action={updateVoucherAction}
                          className="mt-2 grid w-72 gap-2 rounded-xl bg-neutral-50 p-3 text-left"
                        >
                          <input type="hidden" name="id" value={v.id} />
                          <div>
                            <label className={labelCls}>Nilai</label>
                            <input
                              name="value"
                              type="number"
                              min={1}
                              defaultValue={Number(v.value)}
                              required
                              className={inputCls}
                            />
                          </div>
                          <div>
                            <label className={labelCls}>Jenis</label>
                            <select name="type" defaultValue={v.type} className={inputCls}>
                              <option value="PERCENT">Diskon %</option>
                              <option value="FIXED">Potongan Rp</option>
                            </select>
                          </div>
                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <label className={labelCls}>Min. belanja</label>
                              <input
                                name="minPurchase"
                                type="number"
                                min={0}
                                defaultValue={v.minPurchase !== null ? Number(v.minPurchase) : ""}
                                className={inputCls}
                              />
                            </div>
                            <div>
                              <label className={labelCls}>Maks. diskon</label>
                              <input
                                name="maxDiscount"
                                type="number"
                                min={0}
                                defaultValue={v.maxDiscount !== null ? Number(v.maxDiscount) : ""}
                                className={inputCls}
                              />
                            </div>
                          </div>
                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <label className={labelCls}>Mulai</label>
                              <input name="startsAt" type="date" defaultValue={dateInput(v.startsAt)} className={inputCls} />
                            </div>
                            <div>
                              <label className={labelCls}>S.d.</label>
                              <input name="endsAt" type="date" defaultValue={dateInput(v.endsAt)} className={inputCls} />
                            </div>
                          </div>
                          <div>
                            <label className={labelCls}>Terikat WA</label>
                            <input
                              name="boundPhone"
                              defaultValue={v.boundPhone ?? ""}
                              placeholder="62812xxxx"
                              className={inputCls}
                            />
                          </div>
                          <SubmitButton size="sm" pendingText="…">
                            Simpan voucher
                          </SubmitButton>
                        </form>
                      </details>
                      <form action={toggleVoucherAction}>
                        <input type="hidden" name="id" value={v.id} />
                        <SubmitButton variant="ghost" size="sm" className="h-7 px-2 text-xs" pendingText="…">
                          {v.isActive ? "Nonaktifkan" : "Aktifkan"}
                        </SubmitButton>
                      </form>
                      <form action={deleteVoucherAction}>
                        <input type="hidden" name="id" value={v.id} />
                        <SubmitButton
                          variant="danger"
                          size="sm"
                          className="h-7 px-2 text-xs"
                          confirm={`Hapus voucher ${v.code}?`}
                          pendingText="…"
                        >
                          Hapus
                        </SubmitButton>
                      </form>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
