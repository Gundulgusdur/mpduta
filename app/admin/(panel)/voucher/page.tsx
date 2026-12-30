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
import { AdminCard } from "@/components/admin/card";
import { AdminEmptyState } from "@/components/admin/empty-state";
import {
  AdminTableShell,
  AdminTable,
  AdminTableHead,
  AdminTableBody,
  AdminTh,
  AdminTr,
  AdminTd,
} from "@/components/admin/table";
import { AdminSearchInput, toolbarCls, toolbarSubmitCls, toolbarResetCls } from "@/components/admin/toolbar";
import { AdminField, fieldInputCls } from "@/components/admin/form-fields";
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

      <form className={toolbarCls}>
        {status !== "semua" ? <input type="hidden" name="status" value={status} /> : null}
        <AdminSearchInput defaultValue={q} placeholder="Cari kode / nomor WA…" ariaLabel="Cari voucher" />
        <button type="submit" className={toolbarSubmitCls}>
          Cari
        </button>
        {q || status !== "semua" ? (
          <Link href="/admin/voucher" className={toolbarResetCls}>
            Reset
          </Link>
        ) : null}
      </form>

      {/* Buat voucher */}
      <AdminCard header={{ title: "Buat Voucher Baru" }}>
        <form action={createVoucherAction} className="grid gap-3 sm:grid-cols-3 lg:grid-cols-4">
          <AdminField label="Kode" htmlFor="code" required>
            <input id="code" name="code" required placeholder="SABLON10" className={`${fieldInputCls} uppercase`} />
          </AdminField>
          <AdminField label="Jenis" htmlFor="type">
            <select id="type" name="type" className={fieldInputCls}>
              <option value="PERCENT">Diskon %</option>
              <option value="FIXED">Potongan Rp</option>
            </select>
          </AdminField>
          <AdminField label="Nilai" htmlFor="value" required>
            <input id="value" name="value" type="number" min={1} required className={fieldInputCls} />
          </AdminField>
          <AdminField label="Min. belanja" htmlFor="minPurchase">
            <input id="minPurchase" name="minPurchase" type="number" min={0} placeholder="—" className={fieldInputCls} />
          </AdminField>
          <AdminField label="Maks. diskon" htmlFor="maxDiscount">
            <input id="maxDiscount" name="maxDiscount" type="number" min={0} placeholder="—" className={fieldInputCls} />
          </AdminField>
          <AdminField label="Batas pakai" htmlFor="usageLimit">
            <input id="usageLimit" name="usageLimit" type="number" min={1} placeholder="∞" className={fieldInputCls} />
          </AdminField>
          <AdminField label="Mulai berlaku" htmlFor="startsAt">
            <input id="startsAt" name="startsAt" type="date" className={fieldInputCls} />
          </AdminField>
          <AdminField label="Berlaku s.d." htmlFor="endsAt">
            <input id="endsAt" name="endsAt" type="date" className={fieldInputCls} />
          </AdminField>
          <AdminField
            label="Terikat nomor WA (voucher personal)"
            htmlFor="boundPhone"
            className="sm:col-span-2 lg:col-span-2"
          >
            <input id="boundPhone" name="boundPhone" placeholder="62812xxxx" className={fieldInputCls} />
          </AdminField>
          <div className="flex items-end sm:col-span-3 lg:col-span-2">
            <SubmitButton pendingText="Membuat…">
              <AdminIcon name="plus" className="h-4 w-4" />
              Buat Voucher
            </SubmitButton>
          </div>
        </form>
      </AdminCard>

      {dbError ? (
        <AdminBanner tone="warning">Database belum terhubung — daftar voucher belum bisa dimuat.</AdminBanner>
      ) : vouchers.length === 0 ? (
        <AdminEmptyState title="Belum ada voucher pada filter ini." />
      ) : (
        <AdminTableShell>
          <AdminTable minWidth={880}>
            <AdminTableHead>
              <AdminTh>Kode</AdminTh>
              <AdminTh>Nilai</AdminTh>
              <AdminTh>Syarat</AdminTh>
              <AdminTh>Periode</AdminTh>
              <AdminTh>Pakai</AdminTh>
              <AdminTh>Status</AdminTh>
              <AdminTh align="right">Aksi</AdminTh>
            </AdminTableHead>
            <AdminTableBody>
              {vouchers.map((v) => (
                <AdminTr key={v.id} className="align-top">
                  <AdminTd>
                    <p className="font-mono font-semibold text-neutral-800">{v.code}</p>
                    {v.boundPhone ? (
                      <p className="text-[11px] text-shopee">Personal · +{v.boundPhone}</p>
                    ) : (
                      <p className="text-[11px] text-neutral-400">Umum</p>
                    )}
                  </AdminTd>
                  <AdminTd className="font-medium text-shopee">{valueLabel(v)}</AdminTd>
                  <AdminTd className="text-xs text-neutral-500">
                    {v.minPurchase !== null ? `Min. ${formatIDR(Number(v.minPurchase))}` : "Tanpa min."}
                    {v.maxDiscount !== null ? ` · maks ${formatIDR(Number(v.maxDiscount))}` : ""}
                  </AdminTd>
                  <AdminTd className="text-xs text-neutral-500">
                    {v.startsAt ? v.startsAt.toLocaleDateString("id-ID") : "segera"} →{" "}
                    {v.endsAt ? v.endsAt.toLocaleDateString("id-ID") : "∞"}
                  </AdminTd>
                  <AdminTd className="text-neutral-600">
                    {v.usedCount}
                    {v.usageLimit !== null ? ` / ${v.usageLimit}` : ""}
                  </AdminTd>
                  <AdminTd>
                    {v.isActive ? <Badge variant="success">Aktif</Badge> : <Badge variant="muted">Nonaktif</Badge>}
                  </AdminTd>
                  <AdminTd>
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
                          <AdminField label="Nilai">
                            <input
                              name="value"
                              type="number"
                              min={1}
                              defaultValue={Number(v.value)}
                              required
                              className={fieldInputCls}
                            />
                          </AdminField>
                          <AdminField label="Jenis">
                            <select name="type" defaultValue={v.type} className={fieldInputCls}>
                              <option value="PERCENT">Diskon %</option>
                              <option value="FIXED">Potongan Rp</option>
                            </select>
                          </AdminField>
                          <div className="grid grid-cols-2 gap-2">
                            <AdminField label="Min. belanja">
                              <input
                                name="minPurchase"
                                type="number"
                                min={0}
                                defaultValue={v.minPurchase !== null ? Number(v.minPurchase) : ""}
                                className={fieldInputCls}
                              />
                            </AdminField>
                            <AdminField label="Maks. diskon">
                              <input
                                name="maxDiscount"
                                type="number"
                                min={0}
                                defaultValue={v.maxDiscount !== null ? Number(v.maxDiscount) : ""}
                                className={fieldInputCls}
                              />
                            </AdminField>
                          </div>
                          <div className="grid grid-cols-2 gap-2">
                            <AdminField label="Mulai">
                              <input name="startsAt" type="date" defaultValue={dateInput(v.startsAt)} className={fieldInputCls} />
                            </AdminField>
                            <AdminField label="S.d.">
                              <input name="endsAt" type="date" defaultValue={dateInput(v.endsAt)} className={fieldInputCls} />
                            </AdminField>
                          </div>
                          <AdminField label="Terikat WA">
                            <input
                              name="boundPhone"
                              defaultValue={v.boundPhone ?? ""}
                              placeholder="62812xxxx"
                              className={fieldInputCls}
                            />
                          </AdminField>
                          <SubmitButton size="sm" pendingText="…">
                            Simpan voucher
                          </SubmitButton>
                        </form>
                      </details>
                      <form action={toggleVoucherAction}>
                        <input type="hidden" name="id" value={v.id} />
                        <SubmitButton variant="ghost" size="xs" pendingText="…">
                          {v.isActive ? "Nonaktifkan" : "Aktifkan"}
                        </SubmitButton>
                      </form>
                      <form action={deleteVoucherAction}>
                        <input type="hidden" name="id" value={v.id} />
                        <SubmitButton
                          variant="danger"
                          size="xs"
                          confirm={`Hapus voucher ${v.code}?`}
                          pendingText="…"
                        >
                          Hapus
                        </SubmitButton>
                      </form>
                    </div>
                  </AdminTd>
                </AdminTr>
              ))}
            </AdminTableBody>
          </AdminTable>
        </AdminTableShell>
      )}
    </div>
  );
}
