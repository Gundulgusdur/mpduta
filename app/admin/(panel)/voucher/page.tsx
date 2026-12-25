import { prisma } from "@/lib/prisma";
import { formatIDR } from "@/lib/format";
import {
  createVoucherAction,
  deleteVoucherAction,
  toggleVoucherAction,
} from "@/lib/admin/actions";
import { Badge } from "@/components/ui/badge";

// Daftar voucher membaca DB — blocking render.
export const instant = false;

const inputCls =
  "h-9 w-full rounded-xl border border-neutral-300 bg-white px-2.5 text-sm outline-none focus:border-shopee focus:ring-2 focus:ring-shopee/15";
const labelCls = "mb-1 block text-xs font-medium text-neutral-600";

export default async function AdminVoucherPage() {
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
    endsAt: Date | null;
  }[] = [];
  let dbError = false;

  try {
    vouchers = await prisma.voucher.findMany({ orderBy: { createdAt: "desc" }, take: 100 });
  } catch {
    dbError = true;
  }

  function valueLabel(v: (typeof vouchers)[number]): string {
    return v.type === "PERCENT" ? `${Number(v.value)}%` : formatIDR(Number(v.value));
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-base font-bold text-neutral-900">Voucher Toko</h1>
        <p className="text-xs text-neutral-400">
          Voucher umum untuk promo; voucher personal (terikat nomor WA) dipakai program pelanggan loyal.
        </p>
      </div>

      {/* Form buat voucher */}
      <form
        action={createVoucherAction}
        className="grid gap-3 rounded-xl border border-neutral-200 bg-white p-4 sm:grid-cols-3 lg:grid-cols-7"
      >
        <div className="sm:col-span-1">
          <label className={labelCls} htmlFor="code">Kode</label>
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
          <label className={labelCls} htmlFor="value">Nilai</label>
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
          <label className={labelCls} htmlFor="endsAt">Berlaku s.d.</label>
          <input id="endsAt" name="endsAt" type="date" className={inputCls} />
        </div>
        <div className="sm:col-span-2">
          <label className={labelCls} htmlFor="boundPhone">Khusus nomor WA (opsional)</label>
          <input id="boundPhone" name="boundPhone" placeholder="62812xxxx (voucher personal)" className={inputCls} />
        </div>
        <div className="flex items-end sm:col-span-2 lg:col-span-2">
          <button
            type="submit"
            className="h-9 rounded-xl bg-shopee px-5 text-xs font-semibold text-white transition-colors hover:bg-shopee-dark"
          >
            + Buat Voucher
          </button>
        </div>
      </form>

      {dbError ? (
        <div className="rounded-xl border border-dashed border-neutral-300 bg-white p-5 text-sm text-neutral-500">
          Database belum terhubung.
        </div>
      ) : vouchers.length === 0 ? (
        <div className="rounded-xl border border-neutral-200/60 bg-white p-6 text-center text-sm text-neutral-500">
          Belum ada voucher.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-neutral-200 bg-white">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-neutral-100 text-left text-xs uppercase tracking-wide text-neutral-400">
                <th className="px-3 py-2.5 font-medium">Kode</th>
                <th className="px-3 py-2.5 font-medium">Nilai</th>
                <th className="px-3 py-2.5 font-medium">Syarat</th>
                <th className="px-3 py-2.5 font-medium">Pakai</th>
                <th className="px-3 py-2.5 font-medium">Berlaku s.d.</th>
                <th className="px-3 py-2.5 font-medium">Status</th>
                <th className="px-3 py-2.5 font-medium">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {vouchers.map((v) => (
                <tr key={v.id} className="border-b border-neutral-50 last:border-0 hover:bg-neutral-50/60">
                  <td className="px-3 py-2">
                    <p className="font-mono font-semibold text-neutral-800">{v.code}</p>
                    {v.boundPhone ? (
                      <p className="text-[11px] text-shopee">Personal · +{v.boundPhone}</p>
                    ) : (
                      <p className="text-[11px] text-neutral-400">Umum</p>
                    )}
                  </td>
                  <td className="px-3 py-2 font-medium text-shopee">{valueLabel(v)}</td>
                  <td className="px-3 py-2 text-xs text-neutral-500">
                    {v.minPurchase !== null ? `Min. ${formatIDR(Number(v.minPurchase))}` : "—"}
                    {v.maxDiscount !== null ? ` · maks ${formatIDR(Number(v.maxDiscount))}` : ""}
                  </td>
                  <td className="px-3 py-2 text-neutral-600">
                    {v.usedCount}
                    {v.usageLimit !== null ? ` / ${v.usageLimit}` : ""}
                  </td>
                  <td className="px-3 py-2 text-xs text-neutral-500">
                    {v.endsAt ? v.endsAt.toLocaleDateString("id-ID") : "∞"}
                  </td>
                  <td className="px-3 py-2">
                    {v.isActive ? <Badge variant="success">Aktif</Badge> : <Badge variant="muted">Nonaktif</Badge>}
                  </td>
                  <td className="px-3 py-2">
                    <div className="flex items-center gap-1.5">
                      <form action={toggleVoucherAction}>
                        <input type="hidden" name="id" value={v.id} />
                        <button
                          type="submit"
                          className="rounded-xl px-2 py-1 text-xs font-medium text-neutral-400 transition-colors hover:bg-shopee-light hover:text-shopee"
                        >
                          {v.isActive ? "Nonaktifkan" : "Aktifkan"}
                        </button>
                      </form>
                      <form action={deleteVoucherAction}>
                        <input type="hidden" name="id" value={v.id} />
                        <button
                          type="submit"
                          className="rounded-xl px-2 py-1 text-xs font-medium text-neutral-400 transition-colors hover:bg-red-50 hover:text-red-500"
                        >
                          Hapus
                        </button>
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
