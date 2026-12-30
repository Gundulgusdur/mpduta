"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { saveBundleAction } from "@/lib/admin/actions";
import { AdminCard } from "./card";
import { AdminActionBar } from "./action-bar";
import { AdminIcon } from "./icons";
import { SubmitButton } from "./submit-button";
import { fieldInputCls, fieldLabelCls, fieldTextareaCls } from "./form-fields";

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

      <AdminCard>
        <h2 className="mb-3 text-sm font-semibold text-neutral-900">Informasi Paket</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className={fieldLabelCls} htmlFor="name">
              Nama paket *
            </label>
            <input
              id="name"
              name="name"
              required
              defaultValue={bundle.name}
              placeholder="Mis. Paket Usaha Kopi 100 Cup"
              className={fieldInputCls}
            />
          </div>
          <div>
            <label className={fieldLabelCls} htmlFor="price">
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
              className={fieldInputCls}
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
            <label className={fieldLabelCls} htmlFor="description">
              Deskripsi
            </label>
            <textarea
              id="description"
              name="description"
              rows={2}
              defaultValue={bundle.description ?? ""}
              className={fieldTextareaCls}
            />
          </div>
        </div>
        {bundle.id ? (
          <p className="mt-2 text-[11px] text-neutral-400">
            URL paket: /paket/{bundle.id}
          </p>
        ) : null}
      </AdminCard>

      <AdminCard
        header={{
          title: "Isi Paket",
          description: "Pilih produk (dan varian bila perlu) beserta jumlahnya. Minimal 1 item.",
          actions: (
            <button
              type="button"
              onClick={addRow}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-neutral-200 px-2.5 text-xs font-semibold text-neutral-700 transition-colors hover:border-neutral-300"
            >
              <AdminIcon name="plus" className="h-3.5 w-3.5" />
              Tambah item
            </button>
          ),
        }}
      >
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
                    <label className={fieldLabelCls}>Produk</label>
                    <select
                      name="itemProductId"
                      value={row.productId}
                      onChange={(e) => updateRow(row.key, { productId: e.target.value, variantId: "" })}
                      className={fieldInputCls}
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
                    <label className={fieldLabelCls}>Varian (opsional)</label>
                    <select
                      name="itemVariantId"
                      value={row.variantId}
                      onChange={(e) => updateRow(row.key, { variantId: e.target.value })}
                      disabled={variants.length === 0}
                      className={`${fieldInputCls} disabled:bg-neutral-50 disabled:text-neutral-400`}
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
                    <label className={fieldLabelCls}>Jumlah</label>
                    <input
                      name="itemQty"
                      type="number"
                      min={1}
                      value={row.qty}
                      onChange={(e) => updateRow(row.key, { qty: Math.max(1, Number(e.target.value) || 1) })}
                      className={fieldInputCls}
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
      </AdminCard>

      <AdminActionBar>
        <SubmitButton pendingText="Menyimpan…">Simpan Bundle</SubmitButton>
        <Link
          href="/admin/bundle"
          className="text-xs font-medium text-neutral-400 transition-colors hover:text-shopee"
        >
          ← Daftar bundle
        </Link>
      </AdminActionBar>
    </form>
  );
}
