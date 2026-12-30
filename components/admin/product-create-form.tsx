"use client";

import Link from "next/link";
import { createProductAction } from "@/lib/admin/actions";
import { SubmitButton } from "./submit-button";
import { AdminActionBar } from "./action-bar";
import {
  fieldInputCls as inputCls,
  fieldLabelCls as labelCls,
  fieldTextareaCls,
} from "./form-fields";
import { PhotosEditor, TiersEditor, VariantsEditor } from "./product-form-fields";

interface Props {
  categories: { id: string; name: string }[];
  uploadEnabled: boolean;
}

/**
 * Form tambah produk satu tempat: informasi dasar, harga/stok, varian,
 * tier harga (dengan preset 12/24/50/100), dan foto (file/URL) — semua
 * tersimpan dalam satu langkah, lalu diarahkan ke halaman edit.
 */
export function ProductCreateForm({ categories, uploadEnabled }: Props) {
  return (
    <form action={createProductAction} className="space-y-4">
      {/* Informasi dasar */}
      <section className="rounded-xl border border-neutral-200/80 bg-white p-4 sm:p-5">
        <h2 className="mb-3 text-sm font-semibold text-neutral-900">Informasi Dasar</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className={labelCls} htmlFor="name">
              Nama produk *
            </label>
            <input
              id="name"
              name="name"
              required
              placeholder="Mis. Cup Plastik Sablon 16oz"
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls} htmlFor="categoryId">
              Kategori
            </label>
            <select id="categoryId" name="categoryId" defaultValue="" className={inputCls}>
              <option value="">— Tanpa kategori —</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls} htmlFor="sku">
              SKU (opsional)
            </label>
            <input
              id="sku"
              name="sku"
              placeholder="Kosongkan = otomatis DS-MNL-001"
              className={`${inputCls} font-mono uppercase`}
            />
          </div>
          <div className="sm:col-span-2">
            <label className={labelCls} htmlFor="description">
              Deskripsi
            </label>
            <textarea
              id="description"
              name="description"
              rows={3}
              className={fieldTextareaCls}
              placeholder="Bahan, ukuran, catatan sablon…"
            />
          </div>
        </div>
      </section>

      {/* Harga & stok */}
      <section className="rounded-xl border border-neutral-200/80 bg-white p-4 sm:p-5">
        <h2 className="mb-3 text-sm font-semibold text-neutral-900">Harga, Stok & Tampilan</h2>
        <div className="grid gap-3 sm:grid-cols-4">
          <div>
            <label className={labelCls} htmlFor="basePrice">
              Harga dasar (Rp) *
            </label>
            <input
              id="basePrice"
              name="basePrice"
              type="number"
              min={0}
              step={1}
              required
              defaultValue={0}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls} htmlFor="unitLabel">
              Satuan
            </label>
            <input id="unitLabel" name="unitLabel" defaultValue="pcs" className={inputCls} />
          </div>
          <div>
            <label className={labelCls} htmlFor="stock">
              Stok
            </label>
            <input id="stock" name="stock" type="number" min={0} defaultValue={0} className={inputCls} />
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
              placeholder="—"
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls} htmlFor="sortOrder">
              Prioritas di beranda
            </label>
            <input id="sortOrder" name="sortOrder" type="number" min={0} defaultValue={0} className={inputCls} />
            <p className="mt-1 text-[11px] text-neutral-400">
              Angka lebih besar tampil lebih dulu. 0 = default (paling belakang).
            </p>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap gap-4">
          <label className="flex items-center gap-2 text-sm text-neutral-700">
            <input type="checkbox" name="isPreOrder" className="h-4 w-4 accent-[#d9480f]" />
            Pre-order (pakai lead time di atas)
          </label>
          <label className="flex items-center gap-2 text-sm text-neutral-700">
            <input type="checkbox" name="isActive" defaultChecked className="h-4 w-4 accent-[#d9480f]" />
            Langsung tampilkan di toko
          </label>
          <label className="flex items-center gap-2 text-sm text-neutral-700">
            <input type="checkbox" name="showInHome" defaultChecked className="h-4 w-4 accent-[#d9480f]" />
            Tampilkan di beranda
          </label>
        </div>
        <p className="mt-2 text-[11px] text-neutral-400">
          Harga jual di toko: tier tertinggi yang memenuhi jumlah — bila tanpa tier, pakai harga dasar.
        </p>
      </section>

      {/* Varian, tier & foto — editor bersama dengan form edit */}
      <VariantsEditor initial={[]} />
      <TiersEditor initial={[]} />
      <PhotosEditor initialUrls={[]} uploadEnabled={uploadEnabled} />

      {/* Aksi */}
      <AdminActionBar>
        <SubmitButton pendingText="Menyimpan…">Simpan &amp; Lanjut Edit</SubmitButton>
        <Link
          href="/admin/produk"
          className="inline-flex h-9 items-center rounded-lg px-3 text-sm font-medium text-neutral-500 transition-colors hover:bg-neutral-100 hover:text-neutral-800"
        >
          Batal
        </Link>
      </AdminActionBar>
    </form>
  );
}
