"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { saveBundleAction } from "@/lib/admin/actions";
import { AdminIcon } from "./icons";
import { SubmitButton } from "./submit-button";

export interface BundleProductOption {
  id: string;
  name: string;
  sku: string;
  variants: { id: string; name: string }[];
}

export interface BundleEditData {
  id: string | null;
  name: string;
  description: string | null;
  price: number;
  isActive: boolean;
  items: { productId: string; variantId: string | null; qty: number }[];
}

interface ItemRow {
  key: number;
  productId: string;
  variantId: string;
  qty: number;
}

interface Props {
  bundle: BundleEditData;
  products: BundleProductOption[];
  saved?: boolean;
}

const inputCls =
  "h-9 w-full rounded-lg border border-neutral-300 bg-white px-2.5 text-sm text-neutral-900 outline-none focus:border-shopee focus:ring-2 focus:ring-shopee/15";
const labelCls = "mb-1 block text-xs font-medium text-neutral-600";

export function BundleForm({ bundle, products, saved }: Props) {
  const counter = useRef(bundle.items.length);
  const [items, setItems] = useState<ItemRow[]>(
    bundle.items.length > 0
      ? bundle.items.map((it, i) => ({
          key: i,
          productId: it.productId,
          variantId: it.variantId ?? "",
          qty: it.qty,
        }))
      : [{ key: 0, productId: "", variantId: "", qty: 1 }],
  );

  function addRow() {
    counter.current += 1;
    setItems((rows) => [
      ...rows,
      { key: counter.current, productId: "", variantId: "", qty: 1 },
    ]);
  }

  function updateRow(key: number, patch: Partial<ItemRow>) {
    setItems((rows) => rows.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  }

  return (
    <form action={saveBundleAction} className="space-y-4">
      {bundle.id ? <input type="hidden" name="id" value={bundle.id} /> : null}

      {saved ? (
        <p className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-800">
          <AdminIcon name="check" className="h-4 w-4" />
          Bundle tersimpan.
        </p>
      ) : null}

      <section className="rounded-xl border border-neutral-200/80 bg-white p-4 sm:p-5">
        <h2 className="mb-3 text-sm font-semibold text-neutral-900">Informasi Paket</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className={labelCls} htmlFor="name">
              Nama paket *
            </label>
            <input
              id="name"
              name="name"
              required
              defaultValue={bundle.name}
              placeholder="Mis. Paket Usaha Kopi 100 Cup"
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls} htmlFor="price">
              Harga paket (Rp) *
            </label>
            <input
              id="price"
              name="price"
              type="number"
              min={0}
              step={1}
              required
              defaultValue={bundle.price}
              className={inputCls}
            />
          </div>
          <div className="flex items-end pb-2">
            <label className="flex items-center gap-2 text-sm text-neutral-700">
              <input
                type="checkbox"
                name="isActive"
                defaultChecked={bundle.isActive}
                className="h-4 w-4 accent-[#d9480f]"
              />
              Tampilkan paket di beranda toko
            </label>
          </div>
          <div className="sm:col-span-2">
            <label className={labelCls} htmlFor="description">
              Deskripsi
            </label>
            <textarea
              id="description"
              name="description"
              rows={2}
              defaultValue={bundle.description ?? ""}
              className="min-h-16 w-full rounded-lg border border-neutral-300 bg-white px-2.5 py-2 text-sm outline-none focus:border-shopee focus:ring-2 focus:ring-shopee/15"
            />
          </div>
        </div>
        {bundle.id ? (
          <p className="mt-2 text-[11px] text-neutral-400">
            URL paket: /paket/{bundle.id}
          </p>
        ) : null}
      </section>

      <section className="rounded-xl border border-neutral-200/80 bg-white p-4 sm:p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-neutral-900">Isi Paket</h2>
            <p className="text-[11px] text-neutral-400">
              Pilih produk (dan varian bila perlu) beserta jumlahnya. Minimal 1 item.
            </p>
          </div>
          <button
            type="button"
            onClick={addRow}
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-neutral-200 px-2.5 text-xs font-semibold text-neutral-700 transition-colors hover:border-neutral-300"
          >
            <AdminIcon name="plus" className="h-3.5 w-3.5" />
            Tambah item
          </button>
        </div>

        {items.length === 0 ? (
          <p className="rounded-lg bg-neutral-50 px-3 py-2.5 text-xs text-neutral-400">
            Belum ada item — klik Tambah item.
          </p>
        ) : (
          <div className="space-y-2">
            {items.map((row) => {
              const product = products.find((p) => p.id === row.productId);
              const variants = product?.variants ?? [];
              return (
                <div
                  key={row.key}
                  className="grid items-end gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,0.8fr)_90px_36px]"
                >
                  <div>
                    <label className={labelCls}>Produk</label>
                    <select
                      name="itemProductId"
                      value={row.productId}
                      onChange={(e) => updateRow(row.key, { productId: e.target.value, variantId: "" })}
                      className={inputCls}
                    >
                      <option value="">— Pilih produk —</option>
                      {products.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} ({p.sku})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className={labelCls}>Varian (opsional)</label>
                    <select
                      name="itemVariantId"
                      value={row.variantId}
                      onChange={(e) => updateRow(row.key, { variantId: e.target.value })}
                      disabled={variants.length === 0}
                      className={`${inputCls} disabled:bg-neutral-50 disabled:text-neutral-400`}
                    >
                      <option value="">{variants.length === 0 ? "Tanpa varian" : "— Tanpa varian —"}</option>
                      {variants.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className={labelCls}>Jumlah</label>
                    <input
                      name="itemQty"
                      type="number"
                      min={1}
                      value={row.qty}
                      onChange={(e) => updateRow(row.key, { qty: Math.max(1, Number(e.target.value) || 1) })}
                      className={inputCls}
                    />
                  </div>
                  <button
                    type="button"
                    aria-label="Hapus item"
                    onClick={() => setItems((rows) => rows.filter((r) => r.key !== row.key))}
                    className="flex h-9 items-center justify-center rounded-lg text-neutral-400 transition-colors hover:bg-red-50 hover:text-red-500"
                  >
                    <AdminIcon name="trash" className="h-4 w-4" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <div className="flex flex-wrap items-center gap-2">
        <SubmitButton pendingText="Menyimpan…">Simpan Bundle</SubmitButton>
        <Link
          href="/admin/bundle"
          className="text-xs font-medium text-neutral-400 transition-colors hover:text-shopee"
        >
          ← Daftar bundle
        </Link>
      </div>
    </form>
  );
}
