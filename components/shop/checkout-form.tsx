"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { formatIDR, normalizePhone } from "@/lib/format";
import { cn } from "@/lib/utils";
import { PhotoPlaceholder } from "@/components/product/photo-placeholder";
import {
  cartSubtotal,
  removeFromCart,
  unitPriceForQty,
  useCartItems,
} from "@/lib/cart";
import { createOrderAction } from "@/lib/order/actions";

export interface CheckoutShippingMethod {
  code: string;
  name: string;
  courier: string;
  service: string | null;
  description: string | null;
  flatCost: number;
  etaMinDays: number | null;
  etaMaxDays: number | null;
}

export interface CheckoutVoucher {
  code: string;
  type: "PERCENT" | "FIXED";
  value: number;
  minPurchase: number | null;
  maxDiscount: number | null;
  /** Nomor WA terikat (voucher personal) — null = voucher umum. */
  boundPhone: string | null;
  label: string;
}

interface Props {
  /** True saat Midtrans production aktif — menentukan jalur bayar utama & fee gateway. */
  onlinePayment: boolean;
  handlingFee: number;
  freeShippingMin: number | null;
  shippingNote: string;
  expiryHours: number;
  shippingMethods: CheckoutShippingMethod[];
  vouchers: CheckoutVoucher[];
}

const inputCls =
  "h-9 w-full rounded-xl border border-neutral-300 bg-white px-2.5 text-sm outline-none focus:border-shopee focus:ring-2 focus:ring-shopee/15";
const labelCls = "mb-1 block text-xs font-medium text-neutral-600";

function etaLabel(m: CheckoutShippingMethod): string {
  if (!m.etaMinDays && !m.etaMaxDays) return "estimasi fleksibel";
  if (m.etaMinDays !== null && m.etaMaxDays !== null) return `estimasi ${m.etaMinDays}–${m.etaMaxDays} hari`;
  return `estimasi ${m.etaMinDays ?? m.etaMaxDays} hari`;
}

export function CheckoutForm({
  onlinePayment,
  handlingFee,
  freeShippingMin,
  shippingNote,
  expiryHours,
  shippingMethods,
  vouchers,
}: Props) {
  const router = useRouter();
  const items = useCartItems();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [shippingCode, setShippingCode] = useState<string>(
    shippingMethods[0]?.code ?? "",
  );
  const [voucherInput, setVoucherInput] = useState("");
  const [voucherCode, setVoucherCode] = useState<string | null>(null);
  const [voucherMsg, setVoucherMsg] = useState<string | null>(null);
  const [form, setForm] = useState({
    recipientName: "",
    recipientPhone: "",
    addressLine: "",
    district: "",
    city: "",
    province: "",
    postalCode: "",
    buyerNote: "",
  });

  const subtotal = useMemo(() => cartSubtotal(items), [items]);
  const selectedMethod = shippingMethods.find((m) => m.code === shippingCode) ?? null;
  const isFreeShipping =
    freeShippingMin !== null && subtotal >= freeShippingMin && selectedMethod !== null;
  const shippingCost = selectedMethod ? (isFreeShipping ? 0 : selectedMethod.flatCost) : 0;

  /** Voucher yang valid saat ini (kode dikenali + nomor WA cocok + min. belanja terpenuhi). */
  const appliedVoucher = useMemo(() => {
    if (!voucherCode) return null;
    const v = vouchers.find((x) => x.code === voucherCode);
    if (!v) return null;
    if (v.boundPhone) {
      const bound = normalizePhone(v.boundPhone);
      const phone = normalizePhone(form.recipientPhone ?? "");
      if (!bound || bound !== phone) return null;
    }
    if (v.minPurchase !== null && subtotal < v.minPurchase) return null;
    let disc = v.type === "PERCENT" ? (subtotal * v.value) / 100 : v.value;
    if (v.maxDiscount !== null) disc = Math.min(disc, v.maxDiscount);
    disc = Math.min(disc, subtotal);
    return { ...v, discount: Math.max(0, Math.round(disc)) };
  }, [voucherCode, vouchers, form.recipientPhone, subtotal]);

  const discount = appliedVoucher?.discount ?? 0;
  const grandTotal = subtotal - discount + shippingCost + handlingFee;

  function applyVoucher() {
    const code = voucherInput.trim().toUpperCase();
    if (!code) {
      setVoucherCode(null);
      setVoucherMsg(null);
      return;
    }
    if (!vouchers.some((v) => v.code === code)) {
      setVoucherCode(null);
      setVoucherMsg("Kode voucher tidak ditemukan — periksa lagi.");
      return;
    }
    setVoucherCode(code);
    setVoucherMsg(null);
  }

  function clearVoucher() {
    setVoucherCode(null);
    setVoucherInput("");
    setVoucherMsg(null);
  }

  function set(key: keyof typeof form, value: string) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (items.length === 0 || busy) return;
    setBusy(true);
    setError(null);
    const result = await createOrderAction({
      items: items.map((i) => ({ slug: i.slug, variantId: i.variantId, qty: i.qty })),
      ...form,
      shippingCode: shippingCode || undefined,
      voucherCode: appliedVoucher?.code ?? undefined,
    });
    if (result.ok && result.number) {
      // keranjang dikosongkan setelah pesanan berhasil dibuat
      const { clearCart } = await import("@/lib/cart");
      clearCart();
      router.push(`/pesanan/sukses?no=${encodeURIComponent(result.number)}`);
      return;
    }
    setError(result.error ?? "Gagal membuat pesanan — coba lagi.");
    setBusy(false);
  }

  if (items.length === 0) {
    return (
      <div className="rounded-xl border border-neutral-200/60 bg-white px-6 py-14 text-center">
        <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-shopee-soft text-4xl">
          🧾
        </div>
        <p className="mt-4 font-semibold text-neutral-800">Keranjang masih kosong</p>
        <p className="mt-1 text-sm text-neutral-500">
          Pilih cup sablon atau packaging favoritmu dulu.
        </p>
        <Link
          href="/#produk"
          className="mt-5 inline-flex h-10 items-center rounded-lg bg-ink px-6 text-sm font-semibold text-white transition-colors hover:bg-neutral-800"
        >
          Mulai Belanja
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start">
      {/* Kolom kiri */}
      <div className="space-y-3">
        {/* Produk dipesan */}
        <section className="rounded-xl border border-neutral-200/60 bg-white p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-neutral-900">Produk Dipesan</h2>
            <span className="text-xs text-neutral-400">{items.length} produk</span>
          </div>
          <ul className="mt-3 divide-y divide-neutral-100 border-t border-neutral-100">
            {items.map((item) => {
              const unit = unitPriceForQty(item, item.qty);
              return (
                <li key={`${item.slug}::${item.variantId ?? ""}`} className="flex gap-3 py-3">
                  <span className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-neutral-100 bg-neutral-50 text-[10px] text-neutral-400">
                    {item.image ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={item.image}
                        alt={item.name}
                        loading="lazy"
                        decoding="async"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <PhotoPlaceholder label="" />
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-1 text-sm font-medium text-neutral-800">{item.name}</p>
                    <p className="text-xs text-neutral-500">
                      {item.variantName ? `${item.variantName} · ` : ""}
                      {formatIDR(unit)} × {item.qty} {item.unitLabel}
                    </p>
                  </div>
                  <span className="shrink-0 text-sm font-semibold text-shopee">
                    {formatIDR(unit * item.qty)}
                  </span>
                  <button
                    type="button"
                    onClick={() => removeFromCart(item.slug, item.variantId)}
                    className="shrink-0 self-start text-xs text-neutral-400 hover:text-shopee"
                    aria-label={`Hapus ${item.name}`}
                  >
                    ✕
                  </button>
                </li>
              );
            })}
          </ul>
          <Link href="/#produk" className="mt-2 inline-block text-xs font-medium text-shopee hover:underline">
            + Tambah produk lain
          </Link>
        </section>

        {/* Alamat pengiriman */}
        <section className="rounded-xl border border-neutral-200/70 bg-white p-4 sm:p-5">
          <h2 className="text-sm font-semibold text-neutral-900">Alamat Pengiriman</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <div>
              <label className={labelCls} htmlFor="recipientName">Nama penerima *</label>
              <input id="recipientName" required value={form.recipientName} onChange={(e) => set("recipientName", e.target.value)} className={inputCls} placeholder="Nama penerima" />
            </div>
            <div>
              <label className={labelCls} htmlFor="recipientPhone">Nomor WhatsApp *</label>
              <input id="recipientPhone" required inputMode="tel" value={form.recipientPhone} onChange={(e) => set("recipientPhone", e.target.value)} className={inputCls} placeholder="08xxxxxxxxxx" />
            </div>
            <div className="sm:col-span-2">
              <label className={labelCls} htmlFor="addressLine">Alamat lengkap *</label>
              <textarea id="addressLine" required rows={3} value={form.addressLine} onChange={(e) => set("addressLine", e.target.value)} className="min-h-16 w-full rounded-xl border border-neutral-300 bg-white px-2.5 py-2 text-sm outline-none focus:border-shopee focus:ring-2 focus:ring-shopee/15" placeholder="Jalan, nomor rumah, patokan…" />
            </div>
            <div>
              <label className={labelCls} htmlFor="district">Kecamatan</label>
              <input id="district" value={form.district} onChange={(e) => set("district", e.target.value)} className={inputCls} placeholder="Dasar hitung ongkir" />
            </div>
            <div>
              <label className={labelCls} htmlFor="city">Kabupaten/Kota *</label>
              <input id="city" required value={form.city} onChange={(e) => set("city", e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className={labelCls} htmlFor="province">Provinsi</label>
              <input id="province" value={form.province} onChange={(e) => set("province", e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className={labelCls} htmlFor="postalCode">Kode pos</label>
              <input id="postalCode" inputMode="numeric" value={form.postalCode} onChange={(e) => set("postalCode", e.target.value)} className={inputCls} />
            </div>
            <div className="sm:col-span-2">
              <label className={labelCls} htmlFor="buyerNote">Catatan pesanan (keterangan lainnya)</label>
              <textarea id="buyerNote" rows={2} value={form.buyerNote} onChange={(e) => set("buyerNote", e.target.value)} className="min-h-14 w-full rounded-xl border border-neutral-300 bg-white px-2.5 py-2 text-sm outline-none focus:border-shopee focus:ring-2 focus:ring-shopee/15" placeholder="Contoh: warna logo merah, kirim hari Sabtu…" />
            </div>
          </div>
          <p className="mt-3 rounded-xl bg-shopee-soft px-3 py-2 text-[11px] leading-relaxed text-neutral-500">
            Desain/logo disepakati via WhatsApp setelah pesanan masuk. Batas waktu pembayaran{" "}
            <strong className="text-neutral-700">{expiryHours} jam</strong>.
          </p>
        </section>

        {/* Pengiriman */}
        <section className="rounded-xl border border-neutral-200/70 bg-white p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-neutral-900">Pengiriman</h2>
            {freeShippingMin !== null ? (
              <span
                className={cn(
                  "inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[11px] font-medium",
                  isFreeShipping ? "bg-emerald-50 text-emerald-700" : "bg-neutral-100 text-neutral-500",
                )}
              >
                {isFreeShipping
                  ? "Gratis ongkir aktif 🎉"
                  : `Gratis ongkir min. belanja ${formatIDR(freeShippingMin)}`}
              </span>
            ) : null}
          </div>

          {shippingMethods.length === 0 ? (
            <p className="mt-3 rounded-xl bg-shopee-soft px-3 py-2.5 text-[12px] leading-relaxed text-neutral-500">
              Belum ada layanan kurir aktif — ongkir dikonfirmasi admin via WhatsApp setelah pesanan masuk.
            </p>
          ) : (
            <div role="radiogroup" aria-label="Pilih layanan pengiriman" className="mt-3 space-y-2">
              {shippingMethods.map((m) => {
                const active = m.code === shippingCode;
                const cost = freeShippingMin !== null && subtotal >= freeShippingMin ? 0 : m.flatCost;
                return (
                  <label
                    key={m.code}
                    className={cn(
                      "flex cursor-pointer items-start gap-2.5 rounded-xl border p-3 transition-colors",
                      active
                        ? "border-shopee bg-shopee-light"
                        : "border-neutral-200 hover:border-neutral-300",
                    )}
                  >
                    <input
                      type="radio"
                      name="shippingCode"
                      value={m.code}
                      checked={active}
                      onChange={() => setShippingCode(m.code)}
                      className="mt-0.5 h-4 w-4 shrink-0 accent-[#d9480f]"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[13px] font-semibold text-neutral-900">{m.name}</span>
                        <span className="text-[11px] text-neutral-400">{etaLabel(m)}</span>
                      </span>
                      {m.description ? (
                        <span className="mt-0.5 block text-[11px] leading-snug text-neutral-500">
                          {m.description}
                        </span>
                      ) : null}
                    </span>
                    <span
                      className={cn(
                        "shrink-0 text-[13px] font-bold",
                        cost === 0 ? "text-emerald-600" : "text-neutral-900",
                      )}
                    >
                      {cost === 0 ? "Gratis" : formatIDR(cost)}
                    </span>
                  </label>
                );
              })}
            </div>
          )}

          {shippingNote ? (
            <p className="mt-3 rounded-xl bg-neutral-50 px-3 py-2 text-[11px] leading-relaxed text-neutral-500">
              {shippingNote}
            </p>
          ) : null}
          <p className="mt-2 text-[11px] text-neutral-400">
            Tarif & estimasi berdasarkan kurir yang tersedia — admin mengonfirmasi resi saat paket dikirim.
          </p>
        </section>
      </div>

      {/* Kolom kanan — ringkasan sticky */}
      <aside className="lg:sticky lg:top-28">
        <section className="rounded-xl border border-neutral-200/70 bg-white p-4 sm:p-5">
          <h2 className="text-sm font-semibold text-neutral-900">Ringkasan Belanja</h2>

          {vouchers.length > 0 ? (
            <div className="mt-3">
              <label className={labelCls} htmlFor="voucherCode">
                Kode voucher
              </label>
              <div className="flex gap-1.5">
                <input
                  id="voucherCode"
                  value={voucherInput}
                  onChange={(e) => setVoucherInput(e.target.value.toUpperCase())}
                  placeholder="Mis. SABLON10"
                  className={cn(inputCls, "flex-1")}
                />
                <button
                  type="button"
                  onClick={applyVoucher}
                  className="h-9 shrink-0 rounded-xl border border-neutral-300 px-3 text-xs font-semibold text-neutral-700 transition-colors hover:border-shopee hover:text-shopee"
                >
                  Pakai
                </button>
              </div>
              <div className="mt-1.5 flex flex-wrap gap-1">
                {vouchers.slice(0, 4).map((v) => (
                  <button
                    key={v.code}
                    type="button"
                    onClick={() => {
                      setVoucherInput(v.code);
                      setVoucherCode(v.code);
                      setVoucherMsg(null);
                    }}
                    className="rounded-full border border-dashed border-neutral-300 px-2 py-0.5 text-[10px] font-medium text-neutral-500 transition-colors hover:border-shopee hover:text-shopee"
                  >
                    {v.label}
                  </button>
                ))}
              </div>
              {voucherMsg ? (
                <p className="mt-1.5 text-[11px] text-amber-700">{voucherMsg}</p>
              ) : voucherCode && !appliedVoucher ? (
                <p className="mt-1.5 text-[11px] leading-relaxed text-amber-700">
                  Voucher belum berlaku — periksa nomor WhatsApp & minimum belanja.
                </p>
              ) : appliedVoucher ? (
                <p className="mt-1.5 flex items-center justify-between gap-2 text-[11px] text-emerald-700">
                  <span>
                    ✓ {appliedVoucher.code} — {appliedVoucher.label}
                  </span>
                  <button type="button" onClick={clearVoucher} className="font-medium underline">
                    Hapus
                  </button>
                </p>
              ) : null}
            </div>
          ) : null}

          <div className="mt-3 space-y-2 border-t border-neutral-100 pt-3 text-sm">
            <p className="flex justify-between text-neutral-600">
              <span>Subtotal</span>
              <span className="text-neutral-800">{formatIDR(subtotal)}</span>
            </p>
            <p className="flex items-baseline justify-between gap-2 text-neutral-600">
              <span>
                {onlinePayment ? "Biaya Penanganan (gateway)" : "Biaya Penanganan"}
                {!onlinePayment ? (
                  <span className="block text-[10px] font-normal text-neutral-400">
                    gratis selama gateway menunggu approval
                  </span>
                ) : null}
              </span>
              <span className={cn("shrink-0", handlingFee > 0 ? "text-neutral-800" : "text-emerald-600")}>
                {handlingFee > 0 ? formatIDR(handlingFee) : "Gratis"}
              </span>
            </p>
            <p className="flex justify-between text-neutral-600">
              <span>Ongkir{selectedMethod ? ` · ${selectedMethod.name}` : ""}</span>
              <span className={cn("font-medium", shippingCost === 0 ? "text-emerald-600" : "text-neutral-800")}>
                {shippingCost === 0 ? "Gratis" : formatIDR(shippingCost)}
              </span>
            </p>
            {discount > 0 ? (
              <p className="flex justify-between text-emerald-700">
                <span>Voucher {appliedVoucher?.code}</span>
                <span>−{formatIDR(discount)}</span>
              </p>
            ) : null}
            <div className="flex items-center justify-between border-t border-neutral-100 pt-3">
              <span className="font-medium text-neutral-900">Total</span>
              <span className="text-xl font-bold text-shopee">{formatIDR(grandTotal)}</span>
            </div>
          </div>

          {error ? (
            <p className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-xs text-red-600">{error}</p>
          ) : null}

          <button
            type="submit"
            disabled={busy}
            className={cn(
              "mt-4 h-11 w-full rounded-lg bg-ink text-sm font-semibold text-white transition-colors hover:bg-neutral-800",
              busy && "opacity-60",
            )}
          >
            {busy ? "Membuat pesanan…" : "Buat Pesanan"}
          </button>
          <p className="mt-2 text-center text-[11px] text-neutral-400">
            {onlinePayment ? (
              <>
                Bayar online (QRIS / Virtual Account) — pesanan dibuat dulu, lalu bayar dalam {expiryHours} jam.
              </>
            ) : (
              <>
                Bayar via <strong className="text-neutral-600">transfer bank 0%</strong> — pesanan dibuat dulu,
                lalu bayar dalam {expiryHours} jam. Pembayaran online (QRIS/VA/e-wallet) segera aktif.
              </>
            )}
          </p>

          <ul className="mt-4 space-y-1.5 border-t border-neutral-100 pt-3 text-[11px] text-neutral-500">
            <li>🛡️ Garansi retur 3×24 jam setelah barang tiba</li>
            <li>🎨 Desain disepakati via WhatsApp</li>
          </ul>

          <Link href="/keranjang" className="mt-3 inline-block text-xs font-medium text-shopee hover:underline">
            ← Kembali ke keranjang
          </Link>
        </section>
      </aside>
    </form>
  );
}
