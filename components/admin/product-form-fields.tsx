"use client";

import { useEffect, useRef, useState } from "react";
import { normalizeImageUrl } from "@/lib/format";
import { AdminIcon } from "./icons";
import { fieldInputCls, fieldLabelCls } from "./form-fields";

/**
 * Bagian form produk yang dipakai bersama oleh form TAMBAH (create) dan
 * form EDIT — varian, tier harga, dan foto. Nama input sengaja identik
 * dengan yang diparsing `createProductAction` & `saveProductAction`.
 * Kelas field bersama diambil dari ./form-fields.
 */

// ─── Tier harga (level produk & level varian) ───────────────────────────────

export interface TierRow {
  minQty: number;
  pricePerUnit: number;
}

/** Preset kuantitas grosir standar toko (PRD: 12/24/50/100 pcs). */
const TIER_PRESET_QTY = [12, 24, 50, 100];

export function TiersEditor({ initial }: { initial: TierRow[] }) {
  const [tiers, setTiers] = useState<TierRow[]>(initial);

  function addTier() {
    setTiers((rows) => [
      ...rows,
      { minQty: (rows[rows.length - 1]?.minQty ?? 0) + 12, pricePerUnit: 0 },
    ]);
  }

  function applyPreset() {
    if (
      tiers.length > 0 &&
      !window.confirm("Ganti semua tier yang ada dengan preset 12/24/50/100?")
    ) {
      return;
    }
    setTiers(TIER_PRESET_QTY.map((q) => ({ minQty: q, pricePerUnit: 0 })));
  }

  return (
    <section className="rounded-xl border border-neutral-200/80 bg-white p-4 sm:p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-neutral-900">Tier Harga Grosir (level produk)</h2>
          <p className="text-[11px] text-neutral-400">
            Berlaku untuk semua varian yang tidak punya tier varian sendiri.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={applyPreset}
            className="inline-flex h-8 shrink-0 items-center rounded-lg border border-dashed border-shopee/50 px-2.5 text-xs font-semibold text-shopee transition-colors hover:bg-shopee-light"
            title="Isi kuantitas 12/24/50/100 sekaligus — lalu isi harganya"
          >
            Preset 12/24/50/100
          </button>
          <button
            type="button"
            onClick={addTier}
            className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border border-neutral-200 px-2.5 text-xs font-semibold text-neutral-700 transition-colors hover:border-neutral-300"
          >
            <AdminIcon name="plus" className="h-3.5 w-3.5" />
            Tambah tier
          </button>
        </div>
      </div>
      {tiers.length === 0 ? (
        <p className="text-xs text-neutral-400">
          Belum ada tier — harga mengikuti harga dasar. Pakai <strong>Preset 12/24/50/100</strong>{" "}
          untuk mengisi kuantitas grosir sekaligus, lalu isi harga per pcs-nya.
        </p>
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
                className={fieldInputCls}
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
                className={fieldInputCls}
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
  );
}

// ─── Varian ─────────────────────────────────────────────────────────────────

export interface VariantRow {
  key: string;
  id: string | null;
  sku: string;
  name: string;
  stock: number | "";
  priceOverride: number | "";
  tiers: TierRow[];
}

export function VariantsEditor({ initial }: { initial: VariantRow[] }) {
  const [variants, setVariants] = useState<VariantRow[]>(initial);
  const keyCounter = useRef(0);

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

  function updateVariant(key: string, patch: Partial<VariantRow>) {
    setVariants((list) => list.map((v) => (v.key === key ? { ...v, ...patch } : v)));
  }

  function updateVariantTiers(key: string, updater: (rows: TierRow[]) => TierRow[]) {
    setVariants((list) =>
      list.map((v) => (v.key === key ? { ...v, tiers: updater(v.tiers) } : v)),
    );
  }

  return (
    <section className="rounded-xl border border-neutral-200/80 bg-white p-4 sm:p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-neutral-900">Varian</h2>
          <p className="text-[11px] text-neutral-400">
            Kosongkan harga khusus = ikut harga produk. Hapus varian hanya dinonaktifkan bila sudah
            dipakai pesanan.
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
                  <label className={fieldLabelCls}>Nama varian</label>
                  <input
                    name="variantName"
                    value={v.name}
                    onChange={(e) => updateVariant(v.key, { name: e.target.value })}
                    placeholder="mis. 240ml Putih"
                    required
                    className={fieldInputCls}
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
                    <label className={fieldLabelCls}>SKU (opsional)</label>
                    <input
                      name="variantSku"
                      value={v.sku}
                      onChange={(e) => updateVariant(v.key, { sku: e.target.value.toUpperCase() })}
                      placeholder="Otomatis"
                      className={`${fieldInputCls} font-mono`}
                    />
                  </div>
                ) : (
                  <div className="hidden sm:block" />
                )}
                <div>
                  <label className={fieldLabelCls}>Stok</label>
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
                    className={fieldInputCls}
                  />
                </div>
                <div>
                  <label className={fieldLabelCls}>Harga khusus (Rp)</label>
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
                    className={fieldInputCls}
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
  );
}

// ─── Foto produk ────────────────────────────────────────────────────────────

interface PhotosEditorProps {
  initialUrls: string[];
}

export function PhotosEditor({ initialUrls }: PhotosEditorProps) {
  const [images, setImages] = useState<string[]>(initialUrls);
  const [newImageUrl, setNewImageUrl] = useState("");
  const [picked, setPicked] = useState<{ name: string; preview: string }[]>([]);

  // Bersihkan object URL preview saat pilihan berubah / komponen dilepas.
  useEffect(() => {
    return () => {
      for (const p of picked) URL.revokeObjectURL(p.preview);
    };
  }, [picked]);

  function onPickFiles(list: FileList | null) {
    if (!list || list.length === 0) {
      setPicked([]);
      return;
    }
    setPicked(
      Array.from(list)
        .slice(0, 6)
        .map((f) => ({ name: f.name, preview: URL.createObjectURL(f) })),
    );
  }

  function addImageUrl() {
    const url = normalizeImageUrl(newImageUrl);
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

  return (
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
                <img src={url} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" />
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
          <label className={fieldLabelCls} htmlFor="newImageUrl">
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
              className={fieldInputCls}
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
          <p className="mt-1 text-[11px] leading-relaxed text-neutral-400">
            Pakai URL <strong>Raw</strong> GitHub atau path folder{" "}
            <code className="rounded bg-neutral-100 px-1">public/</code> (mis.{" "}
            <code className="rounded bg-neutral-100 px-1">/images/products/foto.png</code>).
            Address-bar <code className="rounded bg-neutral-100 px-1">/blob/</code> tidak dirender —
            otomatis dikonversi saat menekan Tambah.
          </p>
        </div>
        <div>
          <label className={fieldLabelCls} htmlFor="imageFiles">
            Upload foto (maks. 6 file, @5 MB)
          </label>
          <input
            id="imageFiles"
            name="imageFiles"
            type="file"
            accept="image/*"
            multiple
            onChange={(e) => onPickFiles(e.target.files)}
            className="block w-full text-xs text-neutral-500 file:mr-2.5 file:rounded-lg file:border-0 file:bg-ink file:px-3 file:py-2 file:text-xs file:font-semibold file:text-white hover:file:bg-neutral-800"
          />
          <p className="mt-1 text-[11px] text-neutral-400">
            Foto dikompres otomatis & disimpan saat tombol simpan ditekan. Maks. 6 file
            sekaligus, @5 MB (JPG/PNG/WebP).
          </p>
          {picked.length > 0 ? (
            <div className="mt-2">
              <p className="mb-1 text-[11px] font-medium text-neutral-500">
                Siap diunggah ({picked.length} file) — belum tersimpan sebelum klik Simpan.
              </p>
              <ul className="flex flex-wrap gap-2">
                {picked.map((p) => (
                  <li key={p.preview} className="relative h-14 w-14 overflow-hidden rounded-lg border border-neutral-200">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={p.preview} alt={p.name} className="h-full w-full object-cover" />
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}
