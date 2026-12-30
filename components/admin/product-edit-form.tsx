"use client";

import Link from "next/link";
import { saveProductAction } from "@/lib/admin/actions";
import { AdminIcon } from "./icons";
import { SubmitButton } from "./submit-button";
import { AdminActionBar } from "./action-bar";
import {
  fieldInputCls as inputCls,
  fieldLabelCls as labelCls,
  fieldTextareaCls,
} from "./form-fields";
import {
  PhotosEditor,
  TiersEditor,
  VariantsEditor,
  type VariantRow,
} from "./product-form-fields";

export interface EditVariant {
  id: string;
  sku: string;
  name: string;
  stock: number;
  priceOverride: number | null;
  tiers: EditTier[];
}

export interface EditTier {
  minQty: number;
  pricePerUnit: number;
}

export interface EditImage {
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
  /** Tampil di grid beranda (katalog utama). */
  showInHome: boolean;
  /** Urutan tampil di beranda — kecil = lebih dulu. */
  sortOrder: number;
  categoryId: string | null;
  variants: EditVariant[];
  tiers: EditTier[];
  images: EditImage[];
}

interface Props {
  product: EditProduct;
  categories: EditCategory[];
  saved?: boolean;
  uploadEnabled?: boolean;
}

function toVariantRow(v: EditVariant): VariantRow {
  return {
    key: v.id,
    id: v.id,
    sku: v.sku,
    name: v.name,
    stock: v.stock,
    priceOverride: v.priceOverride ?? "",
    tiers: v.tiers,
  };
}

export function ProductEditForm({ product, categories, saved, uploadEnabled }: Props) {
  return (
    <form action={saveProductAction} className="space-y-4">
      <input type="hidden" name="id" value={product.id} />

      {saved ? (
        <p className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-800">
          <AdminIcon name="check" className="h-4 w-4" />
          Perubahan tersimpan.
        </p>
      ) : null}

      {/* Informasi dasar */}
      <section className="rounded-xl border border-neutral-200/80 bg-white p-4 sm:p-5">
        <h2 className="mb-3 text-sm font-semibold text-neutral-900">Informasi Dasar</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className={labelCls} htmlFor="name">
              Nama produk
            </label>
            <input id="name" name="name" defaultValue={product.name} className={inputCls} required />
          </div>
          <div>
            <label className={labelCls} htmlFor="categoryId">
              Kategori
            </label>
            <select id="categoryId" name="categoryId" defaultValue={product.categoryId ?? ""} className={inputCls}>
              <option value="">— Tanpa kategori —</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls}>SKU (identik ERP)</label>
            <p className="flex h-9 items-center rounded-lg bg-neutral-50 px-2.5 font-mono text-xs text-neutral-500">
              {product.sku}
            </p>
          </div>
          <div className="sm:col-span-2">
            <label className={labelCls} htmlFor="description">
              Deskripsi
            </label>
            <textarea
              id="description"
              name="description"
              defaultValue={product.description ?? ""}
              rows={3}
              className={fieldTextareaCls}
            />
          </div>
        </div>
        <p className="mt-2 text-[11px] text-neutral-400">
          URL produk: /produk/{product.slug} (slug tetap agar tautan WA/IG tidak rusak)
        </p>
      </section>

      {/* Harga & stok */}
      <section className="rounded-xl border border-neutral-200/80 bg-white p-4 sm:p-5">
        <h2 className="mb-3 text-sm font-semibold text-neutral-900">Harga, Stok & Pre-Order</h2>
        <div className="grid gap-3 sm:grid-cols-4">
          <div>
            <label className={labelCls} htmlFor="basePrice">
              Harga dasar (Rp)
            </label>
            <input
              id="basePrice"
              name="basePrice"
              type="number"
              min={0}
              step={1}
              defaultValue={product.basePrice}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls} htmlFor="unitLabel">
              Satuan
            </label>
            <input id="unitLabel" name="unitLabel" defaultValue={product.unitLabel} className={inputCls} />
          </div>
          <div>
            <label className={labelCls} htmlFor="stock">
              Stok (pcs)
            </label>
            <input id="stock" name="stock" type="number" min={0} defaultValue={product.stock} className={inputCls} />
          </div>
          <div>
            <label className={labelCls} htmlFor="leadTimeDays">
              Lead time (hari)
            </label>
            <input
              id="leadTimeDays"
              name="leadTimeDays"
              type="number"
              min={0}
              defaultValue={product.leadTimeDays ?? ""}
              placeholder="—"
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls} htmlFor="sortOrder">
              Prioritas di beranda
            </label>
            <input
              id="sortOrder"
              name="sortOrder"
              type="number"
              min={0}
              defaultValue={product.sortOrder}
              className={inputCls}
            />
            <p className="mt-1 text-[11px] text-neutral-400">
              Angka lebih besar tampil lebih dulu. 0 = default (paling belakang).
            </p>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap gap-4">
          <label className="flex items-center gap-2 text-sm text-neutral-700">
            <input type="checkbox" name="isPreOrder" defaultChecked={product.isPreOrder} className="h-4 w-4 accent-[#d9480f]" />
            Pre-order (pakai lead time di atas)
          </label>
          <label className="flex items-center gap-2 text-sm text-neutral-700">
            <input type="checkbox" name="isActive" defaultChecked={product.isActive} className="h-4 w-4 accent-[#d9480f]" />
            Tampilkan di toko
          </label>
          <label className="flex items-center gap-2 text-sm text-neutral-700">
            <input type="checkbox" name="showInHome" defaultChecked={product.showInHome} className="h-4 w-4 accent-[#d9480f]" />
            Tampilkan di beranda
          </label>
        </div>
        <p className="mt-2 text-[11px] text-neutral-400">
          Harga jual di toko: tier tertinggi yang memenuhi jumlah — bila tanpa tier, pakai harga dasar.
        </p>
      </section>

      {/* Varian, tier & foto — editor bersama dengan form tambah produk */}
      <VariantsEditor initial={product.variants.map(toVariantRow)} />
      <TiersEditor initial={product.tiers} />
      <PhotosEditor initialUrls={product.images.map((i) => i.url)} uploadEnabled={Boolean(uploadEnabled)} />

      {/* Aksi */}
      <AdminActionBar>
        <SubmitButton pendingText="Menyimpan…">Simpan Perubahan</SubmitButton>
        {product.isActive ? (
          <Link
            href={`/produk/${product.slug}`}
            target="_blank"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-neutral-200 bg-white px-4 text-sm font-medium text-neutral-600 transition-colors hover:border-neutral-300 hover:text-neutral-900"
          >
            Lihat di toko
            <AdminIcon name="external" className="h-3.5 w-3.5" />
          </Link>
        ) : null}
        <Link
          href="/admin/produk"
          className="ml-auto text-xs font-medium text-neutral-400 transition-colors hover:text-shopee"
        >
          ← Daftar produk
        </Link>
      </AdminActionBar>
    </form>
  );
}
