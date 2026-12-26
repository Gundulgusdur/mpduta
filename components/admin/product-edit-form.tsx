"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { saveProductAction } from "@/lib/admin/actions";
import { AdminIcon } from "./icons";
import { SubmitButton } from "./submit-button";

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

interface VariantState {
  key: string;
  id: string | null;
  sku: string;
  name: string;
  stock: number | "";
  priceOverride: number | "";
  tiers: EditTier[];
}

interface Props {
  product: EditProduct;
  categories: EditCategory[];
  saved?: boolean;
  uploadEnabled?: boolean;
}

const inputCls =
  "h-9 w-full rounded-lg border border-neutral-300 bg-white px-2.5 text-sm text-neutral-900 outline-none focus:border-shopee focus:ring-2 focus:ring-shopee/15";
const labelCls = "mb-1 block text-xs font-medium text-neutral-600";

function toState(v: EditVariant): VariantState {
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
  const [tiers, setTiers] = useState<EditTier[]>(product.tiers);
  const [variants, setVariants] = useState<VariantState[]>(product.variants.map(toState));
  const [images, setImages] = useState<string[]>(product.images.map((i) => i.url));
  const [newImageUrl, setNewImageUrl] = useState("");
  const keyCounter = useRef(0);

  function addImageUrl() {
    const url = newImageUrl.trim();
    if (!url || images.includes(url)) return;
    setImages((list) => [...list, url]);
    setNewImageUrl("");
  }

  function moveImage(idx: number, dir: -1 | 1) {
    setImages((list) => {
      const target = idx + dir;
      if (target < 0 || target >= list.length) return list;
      const next = [...list];
      [next[idx], next[target]] = [next[target], next[idx]];
      return next;
    });
  }

  function addVariant() {
    keyCounter.current += 1;
    setVariants((list) => [
      ...list,
      {
        key: `baru-${Date.now().toString(36)}-${keyCounter.current}`,
        id: null,
        sku: "",
        name: "",
        stock: 0,
        priceOverride: "",
        tiers: [],
      },
    ]);
  }

  function updateVariant(key: string, patch: Partial<VariantState>) {
    setVariants((list) => list.map((v) => (v.key === key ? { ...v, ...patch } : v)));
  }

  function updateVariantTiers(key: string, updater: (rows: EditTier[]) => EditTier[]) {
    setVariants((list) =>
      list.map((v) => (v.key === key ? { ...v, tiers: updater(v.tiers) } : v)),
    );
  }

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
              className="min-h-20 w-full rounded-lg border border-neutral-300 bg-white px-2.5 py-2 text-sm outline-none focus:border-shopee focus:ring-2 focus:ring-shopee/15"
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

      {/* Varian */}
      <section className="rounded-xl border border-neutral-200/80 bg-white p-4 sm:p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-neutral-900">Varian</h2>
            <p className="text-[11px] text-neutral-400">
              Kosongkan harga khusus = ikut harga produk. Hapus varian hanya dinonaktifkan bila sudah dipakai pesanan.
            </p>
          </div>
          <button
            type="button"
            onClick={addVariant}
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-neutral-200 px-2.5 text-xs font-semibold text-neutral-700 transition-colors hover:border-neutral-300"
          >
            <AdminIcon name="plus" className="h-3.5 w-3.5" />
            Tambah varian
          </button>
        </div>

        {variants.length === 0 ? (
          <p className="rounded-lg bg-neutral-50 px-3 py-2.5 text-xs text-neutral-400">
            Belum ada varian — produk dijual tanpa pilihan varian.
          </p>
        ) : (
          <div className="space-y-3">
            {variants.map((v) => (
              <div key={v.key} className="rounded-xl border border-neutral-200/80 p-3">
                <input type="hidden" name="variantKey" value={v.key} />
                <input type="hidden" name="variantId" value={v.id ?? ""} />
                <div className="grid items-end gap-2 sm:grid-cols-[minmax(0,1fr)_140px_140px_140px_36px]">
                  <div>
                    <label className={labelCls}>Nama varian</label>
                    <input
                      name="variantName"
                      value={v.name}
                      onChange={(e) => updateVariant(v.key, { name: e.target.value })}
                      placeholder="mis. 240ml Putih"
                      required
                      className={inputCls}
                    />
                    {v.id ? (
                      <>
                        <input type="hidden" name="variantSku" value={v.sku} />
                        <p className="mt-1 font-mono text-[10px] text-neutral-400">{v.sku}</p>
                      </>
                    ) : null}
                  </div>
                  {!v.id ? (
                    <div>
                      <label className={labelCls}>SKU (opsional)</label>
                      <input
                        name="variantSku"
                        value={v.sku}
                        onChange={(e) => updateVariant(v.key, { sku: e.target.value.toUpperCase() })}
                        placeholder="Otomatis"
                        className={`${inputCls} font-mono`}
                      />
                    </div>
                  ) : (
                    <div className="hidden sm:block" />
                  )}
                  <div>
                    <label className={labelCls}>Stok</label>
                    <input
                      name="variantStock"
                      type="number"
                      min={0}
                      value={v.stock}
                      onChange={(e) =>
                        updateVariant(v.key, {
                          stock: e.target.value === "" ? "" : Number(e.target.value),
                        })
                      }
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Harga khusus (Rp)</label>
                    <input
                      name="variantPrice"
                      type="number"
                      min={0}
                      value={v.priceOverride}
                      placeholder="—"
                      onChange={(e) =>
                        updateVariant(v.key, {
                          priceOverride: e.target.value === "" ? "" : Number(e.target.value),
                        })
                      }
                      className={inputCls}
                    />
                  </div>
                  <button
                    type="button"
                    aria-label={`Hapus varian ${v.name || "baru"}`}
                    title="Hapus varian"
                    onClick={() => setVariants((list) => list.filter((x) => x.key !== v.key))}
                    className="flex h-9 items-center justify-center rounded-lg text-neutral-400 transition-colors hover:bg-red-50 hover:text-red-500"
                  >
                    <AdminIcon name="trash" className="h-4 w-4" />
                  </button>
                </div>

                {/* Tier harga khusus varian */}
                <div className="mt-3 border-t border-neutral-100 pt-2.5">
                  <div className="mb-1.5 flex items-center justify-between">
                    <p className="text-[11px] font-medium text-neutral-500">
                      Tier grosir varian (kosong = pakai tier produk)
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        updateVariantTiers(v.key, (rows) => [
                          ...rows,
                          {
                            minQty: (rows[rows.length - 1]?.minQty ?? 0) + 12,
                            pricePerUnit: 0,
                          },
                        ])
                      }
                      className="text-[11px] font-semibold text-shopee hover:underline"
                    >
                      + Tier varian
                    </button>
                  </div>
                  {v.tiers.length === 0 ? null : (
                    <div className="space-y-1.5">
                      {v.tiers.map((t, ti) => (
                        <div key={ti} className="grid grid-cols-[1fr_1fr_32px] items-center gap-2">
                          <input
                            name={`vtierMin_${v.key}`}
                            type="number"
                            min={1}
                            value={t.minQty}
                            aria-label="Min. kuantitas tier varian"
                            onChange={(e) =>
                              updateVariantTiers(v.key, (rows) =>
                                rows.map((r, i) =>
                                  i === ti ? { ...r, minQty: Number(e.target.value) } : r,
                                ),
                              )
                            }
                            className="h-8 rounded-lg border border-neutral-200 bg-white px-2 text-xs outline-none focus:border-shopee"
                          />
                          <input
                            name={`vtierPrice_${v.key}`}
                            type="number"
                            min={0}
                            value={t.pricePerUnit === 0 ? "" : t.pricePerUnit}
                            placeholder="Harga / pcs"
                            aria-label="Harga per unit tier varian"
                            onChange={(e) =>
                              updateVariantTiers(v.key, (rows) =>
                                rows.map((r, i) =>
                                  i === ti ? { ...r, pricePerUnit: Number(e.target.value) } : r,
                                ),
                              )
                            }
                            className="h-8 rounded-lg border border-neutral-200 bg-white px-2 text-xs outline-none focus:border-shopee"
                          />
                          <button
                            type="button"
                            aria-label="Hapus tier varian"
                            onClick={() =>
                              updateVariantTiers(v.key, (rows) => rows.filter((_, i) => i !== ti))
                            }
                            className="flex h-8 items-center justify-center rounded-lg text-neutral-400 hover:bg-red-50 hover:text-red-500"
                          >
                            ✕
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Tier harga produk */}
      <section className="rounded-xl border border-neutral-200/80 bg-white p-4 sm:p-5">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-neutral-900">Tier Harga Grosir (level produk)</h2>
            <p className="text-[11px] text-neutral-400">
              Berlaku untuk semua varian yang tidak punya tier varian sendiri.
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              setTiers((t) => [...t, { minQty: (t[t.length - 1]?.minQty ?? 0) + 12, pricePerUnit: 0 }])
            }
            className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border border-neutral-200 px-2.5 text-xs font-semibold text-neutral-700 transition-colors hover:border-neutral-300"
          >
            <AdminIcon name="plus" className="h-3.5 w-3.5" />
            Tambah tier
          </button>
        </div>
        {tiers.length === 0 ? (
          <p className="text-xs text-neutral-400">Belum ada tier — harga mengikuti harga dasar.</p>
        ) : (
          <div className="space-y-2">
            <div className="grid grid-cols-[1fr_1fr_36px] gap-2 text-[11px] font-medium text-neutral-500">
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
                  aria-label="Min. kuantitas tier"
                  onChange={(e) =>
                    setTiers((rows) =>
                      rows.map((r, i) => (i === idx ? { ...r, minQty: Number(e.target.value) } : r)),
                    )
                  }
                  className={inputCls}
                />
                <input
                  name="tierPrice"
                  type="number"
                  min={0}
                  value={t.pricePerUnit === 0 ? "" : t.pricePerUnit}
                  placeholder="0"
                  aria-label="Harga per unit tier"
                  onChange={(e) =>
                    setTiers((rows) =>
                      rows.map((r, i) =>
                        i === idx ? { ...r, pricePerUnit: Number(e.target.value) } : r,
                      ),
                    )
                  }
                  className={inputCls}
                />
                <button
                  type="button"
                  aria-label="Hapus tier"
                  onClick={() => setTiers((rows) => rows.filter((_, i) => i !== idx))}
                  className="flex h-9 items-center justify-center rounded-lg text-neutral-400 transition-colors hover:bg-red-50 hover:text-red-500"
                >
                  <AdminIcon name="trash" className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Foto */}
      <section className="rounded-xl border border-neutral-200/80 bg-white p-4 sm:p-5">
        <h2 className="mb-1 text-sm font-semibold text-neutral-900">Foto Produk</h2>
        <p className="mb-3 text-[11px] text-neutral-400">
          Urutan pertama menjadi foto utama (thumbnail). Maksimal 12 foto.
        </p>

        {images.length === 0 ? (
          <p className="rounded-lg bg-neutral-50 px-3 py-2.5 text-xs text-neutral-400">
            Belum ada foto — kartu produk menampilkan placeholder.
          </p>
        ) : (
          <ul className="space-y-2">
            {images.map((url, idx) => (
              <li key={url} className="flex items-center gap-2.5 rounded-xl border border-neutral-200/80 p-2">
                <input type="hidden" name="imageUrl" value={url} />
                <span className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-neutral-100 bg-neutral-50">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={url} alt="" className="h-full w-full object-cover" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-1 text-xs text-neutral-600">{url}</p>
                  {idx === 0 ? (
                    <span className="mt-0.5 inline-block rounded-full bg-shopee-light px-1.5 py-0.5 text-[10px] font-semibold text-shopee">
                      Foto utama
                    </span>
                  ) : null}
                </div>
                <button
                  type="button"
                  aria-label="Naikkan urutan foto"
                  disabled={idx === 0}
                  onClick={() => moveImage(idx, -1)}
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-neutral-500 transition-colors hover:bg-neutral-100 disabled:opacity-30"
                >
                  ↑
                </button>
                <button
                  type="button"
                  aria-label="Turunkan urutan foto"
                  disabled={idx === images.length - 1}
                  onClick={() => moveImage(idx, 1)}
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-neutral-500 transition-colors hover:bg-neutral-100 disabled:opacity-30"
                >
                  ↓
                </button>
                <button
                  type="button"
                  aria-label="Hapus foto"
                  onClick={() => setImages((list) => list.filter((_, i) => i !== idx))}
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-neutral-400 transition-colors hover:bg-red-50 hover:text-red-500"
                >
                  <AdminIcon name="trash" className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        )}

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div>
            <label className={labelCls} htmlFor="newImageUrl">
              Tambah foto dari URL
            </label>
            <div className="flex gap-2">
              <input
                id="newImageUrl"
                type="url"
                value={newImageUrl}
                onChange={(e) => setNewImageUrl(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addImageUrl();
                  }
                }}
                placeholder="https://…/foto.jpg"
                className={inputCls}
              />
              <button
                type="button"
                onClick={addImageUrl}
                disabled={!newImageUrl.trim()}
                className="inline-flex h-9 shrink-0 items-center gap-1 rounded-lg border border-neutral-200 px-3 text-xs font-semibold text-neutral-700 transition-colors hover:border-neutral-300 disabled:opacity-40"
              >
                <AdminIcon name="plus" className="h-3.5 w-3.5" />
                Tambah
              </button>
            </div>
          </div>
          <div>
            <label className={labelCls} htmlFor="imageFiles">
              Upload foto (maks. 6 file, @5 MB)
            </label>
            <input
              id="imageFiles"
              name="imageFiles"
              type="file"
              accept="image/*"
              multiple
              disabled={!uploadEnabled}
              className="block w-full text-xs text-neutral-500 file:mr-2.5 file:rounded-lg file:border-0 file:bg-ink file:px-3 file:py-2 file:text-xs file:font-semibold file:text-white hover:file:bg-neutral-800 disabled:cursor-not-allowed disabled:opacity-50"
            />
            {!uploadEnabled ? (
              <p className="mt-1 text-[11px] text-amber-600">
                Upload file belum aktif (BLOB_READ_WRITE_TOKEN belum diisi) — gunakan URL.
              </p>
            ) : (
              <p className="mt-1 text-[11px] text-neutral-400">
                File diunggah ke Vercel Blob saat tombol simpan ditekan.
              </p>
            )}
          </div>
        </div>
      </section>

      {/* Aksi */}
      <div className="flex flex-wrap items-center gap-2">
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
      </div>
    </form>
  );
}
