"use client";

import { useState } from "react";
import Link from "next/link";
import { saveProductAction } from "@/lib/admin/actions";

export interface EditVariant {
  id: string;
  sku: string;
  name: string;
  stock: number;
  priceOverride: number | null;
}

export interface EditTier {
  minQty: number;
  pricePerUnit: number;
}

export interface EditImage {
  id: string;
  url: string;
}

export interface EditCategory {
  id: string;
  name: string;
}

export interface EditProduct {
  id: string;
  sku: string;
  slug: string;
  name: string;
  description: string | null;
  basePrice: number;
  unitLabel: string;
  isPreOrder: boolean;
  leadTimeDays: number | null;
  stock: number;
  isActive: boolean;
  categoryId: string | null;
  variants: EditVariant[];
  tiers: EditTier[];
  images: EditImage[];
}

interface Props {
  product: EditProduct;
  categories: EditCategory[];
  saved?: boolean;
}

const inputCls =
  "h-9 w-full rounded-sm border border-neutral-300 bg-white px-2.5 text-sm outline-none focus:border-shopee focus:ring-2 focus:ring-shopee/15";
const labelCls = "mb-1 block text-xs font-medium text-neutral-600";

export function ProductEditForm({ product, categories, saved }: Props) {
  const [tiers, setTiers] = useState<EditTier[]>(
    product.tiers.length > 0 ? product.tiers : [],
  );
  const [images] = useState<EditImage[]>(product.images);
  const [newImageUrl, setNewImageUrl] = useState("");

  return (
    <form action={saveProductAction} className="space-y-4">
      <input type="hidden" name="id" value={product.id} />

      {saved ? (
        <p className="rounded-sm bg-[#e8f7f5] px-3 py-2 text-xs font-medium text-success">
          ✓ Perubahan tersimpan.
        </p>
      ) : null}

      {/* Informasi dasar */}
      <section className="rounded-sm border border-neutral-200 bg-white p-4">
        <h2 className="mb-3 text-sm font-semibold text-neutral-900">Informasi Dasar</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className={labelCls} htmlFor="name">Nama produk</label>
            <input id="name" name="name" defaultValue={product.name} className={inputCls} required />
          </div>
          <div>
            <label className={labelCls} htmlFor="categoryId">Kategori</label>
            <select id="categoryId" name="categoryId" defaultValue={product.categoryId ?? ""} className={inputCls}>
              <option value="">— Tanpa kategori —</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls}>SKU (identik ERP)</label>
            <p className="flex h-9 items-center rounded-sm bg-neutral-50 px-2.5 font-mono text-xs text-neutral-500">
              {product.sku}
            </p>
          </div>
          <div className="sm:col-span-2">
            <label className={labelCls} htmlFor="description">Deskripsi</label>
            <textarea
              id="description"
              name="description"
              defaultValue={product.description ?? ""}
              rows={3}
              className="min-h-16 w-full rounded-sm border border-neutral-300 bg-white px-2.5 py-2 text-sm outline-none focus:border-shopee focus:ring-2 focus:ring-shopee/15"
            />
          </div>
        </div>
        <p className="mt-2 text-[11px] text-neutral-400">
          URL produk: /produk/{product.slug} (slug tetap agar tautan WA/IG tidak rusak)
        </p>
      </section>

      {/* Harga & stok */}
      <section className="rounded-sm border border-neutral-200 bg-white p-4">
        <h2 className="mb-3 text-sm font-semibold text-neutral-900">Harga, Stok & Pre-Order</h2>
        <div className="grid gap-3 sm:grid-cols-4">
          <div>
            <label className={labelCls} htmlFor="basePrice">Harga dasar (Rp)</label>
            <input id="basePrice" name="basePrice" type="number" min={0} step={1} defaultValue={product.basePrice} className={inputCls} />
          </div>
          <div>
            <label className={labelCls} htmlFor="unitLabel">Satuan</label>
            <input id="unitLabel" name="unitLabel" defaultValue={product.unitLabel} className={inputCls} />
          </div>
          <div>
            <label className={labelCls} htmlFor="stock">Stok (pcs)</label>
            <input id="stock" name="stock" type="number" defaultValue={product.stock} className={inputCls} />
          </div>
          <div>
            <label className={labelCls} htmlFor="leadTimeDays">Lead time (hari)</label>
            <input id="leadTimeDays" name="leadTimeDays" type="number" min={0} defaultValue={product.leadTimeDays ?? ""} className={inputCls} />
          </div>
        </div>
        <div className="mt-3 flex flex-wrap gap-4">
          <label className="flex items-center gap-2 text-sm text-neutral-700">
            <input type="checkbox" name="isPreOrder" defaultChecked={product.isPreOrder} className="h-4 w-4 accent-[#ee4d2d]" />
            Pre-order (pakai lead time di atas)
          </label>
          <label className="flex items-center gap-2 text-sm text-neutral-700">
            <input type="checkbox" name="isActive" defaultChecked={product.isActive} className="h-4 w-4 accent-[#ee4d2d]" />
            Tampilkan di toko
          </label>
        </div>
        <p className="mt-2 text-[11px] text-neutral-400">
          Harga jual di toko: harga tier tertinggi yang memenuhi jumlah — bila tanpa tier, pakai harga dasar.
        </p>
      </section>

      {/* Varian */}
      {product.variants.length > 0 ? (
        <section className="rounded-sm border border-neutral-200 bg-white p-4">
          <h2 className="mb-3 text-sm font-semibold text-neutral-900">Varian</h2>
          <div className="space-y-2">
            {product.variants.map((v) => (
              <div key={v.id} className="grid items-end gap-2 sm:grid-cols-[minmax(0,1fr)_120px_140px]">
                <input type="hidden" name="variantId" value={v.id} />
                <div>
                  <p className="text-[13px] font-medium text-neutral-800">{v.name}</p>
                  <p className="font-mono text-[11px] text-neutral-400">{v.sku}</p>
                </div>
                <div>
                  <label className={labelCls}>Stok</label>
                  <input name="variantStock" type="number" defaultValue={v.stock} className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>Harga khusus (kosong = ikut produk)</label>
                  <input
                    name="variantPrice"
                    type="number"
                    min={0}
                    defaultValue={v.priceOverride ?? ""}
                    placeholder="—"
                    className={inputCls}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {/* Tier harga */}
      <section className="rounded-sm border border-neutral-200 bg-white p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-neutral-900">Tier Harga Grosir (level produk)</h2>
          <button
            type="button"
            onClick={() => setTiers((t) => [...t, { minQty: (t[t.length - 1]?.minQty ?? 0) + 12, pricePerUnit: 0 }])}
            className="rounded-sm border border-shopee px-2.5 py-1 text-xs font-semibold text-shopee transition-colors hover:bg-shopee-light"
          >
            + Tambah tier
          </button>
        </div>
        {tiers.length === 0 ? (
          <p className="text-xs text-neutral-400">Belum ada tier — harga mengikuti harga dasar.</p>
        ) : (
          <div className="space-y-2">
            <div className="grid grid-cols-[1fr_1fr_36px] gap-2 text-xs font-medium text-neutral-500">
              <span>Min. kuantitas</span>
              <span>Harga / pcs (Rp)</span>
              <span />
            </div>
            {tiers.map((t, idx) => (
              <div key={idx} className="grid grid-cols-[1fr_1fr_36px] items-center gap-2">
                <input
                  name="tierMinQty"
                  type="number"
                  min={1}
                  value={t.minQty}
                  onChange={(e) =>
                    setTiers((rows) => rows.map((r, i) => (i === idx ? { ...r, minQty: Number(e.target.value) } : r)))
                  }
                  className={inputCls}
                />
                <input
                  name="tierPrice"
                  type="number"
                  min={0}
                  value={t.pricePerUnit === 0 ? "" : t.pricePerUnit}
                  placeholder="0"
                  onChange={(e) =>
                    setTiers((rows) => rows.map((r, i) => (i === idx ? { ...r, pricePerUnit: Number(e.target.value) } : r)))
                  }
                  className={inputCls}
                />
                <button
                  type="button"
                  aria-label="Hapus tier"
                  onClick={() => setTiers((rows) => rows.filter((_, i) => i !== idx))}
                  className="flex h-9 items-center justify-center rounded-sm text-neutral-400 transition-colors hover:bg-red-50 hover:text-red-500"
                >
                  ✕
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Gambar */}
      <section className="rounded-sm border border-neutral-200 bg-white p-4">
        <h2 className="mb-3 text-sm font-semibold text-neutral-900">Foto Produk (URL)</h2>
        {images.length === 0 ? (
          <p className="text-xs text-neutral-400">Belum ada foto — kartu produk menampilkan placeholder.</p>
        ) : (
          <div className="space-y-2">
            {images.map((img) => (
              <label key={img.id} className="flex items-center gap-2.5 text-sm">
                <input type="checkbox" name="imageKeep" value={img.id} defaultChecked className="h-4 w-4 accent-[#ee4d2d]" />
                <span className="line-clamp-1 flex-1 text-neutral-600">{img.url}</span>
              </label>
            ))}
            <p className="text-[11px] text-neutral-400">Hapus centang = hapus foto saat menyimpan.</p>
          </div>
        )}
        <div className="mt-3">
          <label className={labelCls} htmlFor="newImageUrl">Tambah foto (URL baru)</label>
          <input
            id="newImageUrl"
            name="newImageUrl"
            type="url"
            value={newImageUrl}
            onChange={(e) => setNewImageUrl(e.target.value)}
            placeholder="https://…/foto.jpg"
            className={inputCls}
          />
        </div>
      </section>

      {/* Aksi */}
      <div className="flex items-center gap-2">
        <button
          type="submit"
          className="h-10 rounded-sm bg-shopee px-6 text-sm font-semibold text-white transition-colors hover:bg-shopee-dark"
        >
          Simpan Perubahan
        </button>
        <Link
          href={`/produk/${product.slug}`}
          target="_blank"
          className="rounded-sm border border-neutral-200 px-4 py-2.5 text-sm font-medium text-neutral-600 transition-colors hover:border-shopee hover:text-shopee"
        >
          Lihat di toko ↗
        </Link>
        <Link href="/admin/produk" className="ml-auto text-xs text-neutral-400 hover:text-shopee">
          ← Daftar produk
        </Link>
      </div>
    </form>
  );
}
