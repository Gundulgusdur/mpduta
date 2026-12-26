"use client";

import { useState } from "react";
import { bulkProductAction } from "@/lib/admin/actions";
import { SubmitButton } from "./submit-button";

interface Props {
  categories: { id: string; name: string }[];
  /** URL daftar saat ini (untuk kembali ke filter yang sama). */
  back: string;
}

/** Bilah aksi massal untuk daftar produk (checkbox di tabel memakai atribut form="bulk-form"). */
export function ProductBulkBar({ categories, back }: Props) {
  const [aksi, setAksi] = useState("aktifkan");
  const selectCls =
    "h-8 rounded-lg border border-neutral-200 bg-white px-2 text-xs text-neutral-700 outline-none focus:border-shopee";

  return (
    <form
      action={bulkProductAction}
      id="bulk-form"
      className="flex flex-wrap items-center gap-2 rounded-xl border border-neutral-200/80 bg-white px-3 py-2.5"
    >
      <input type="hidden" name="back" value={back} />
      <label className="flex cursor-pointer items-center gap-1.5 pr-1 text-xs font-medium text-neutral-500">
        <input
          type="checkbox"
          className="h-4 w-4 accent-[#d9480f]"
          onChange={(e) => {
            document
              .querySelectorAll<HTMLInputElement>('input[name="ids"][form="bulk-form"]')
              .forEach((cb) => {
                cb.checked = e.target.checked;
              });
          }}
        />
        Pilih semua
      </label>
      <span className="hidden text-neutral-200 sm:inline">|</span>
      <select
        name="aksi"
        value={aksi}
        onChange={(e) => setAksi(e.target.value)}
        aria-label="Aksi massal"
        className={selectCls}
      >
        <option value="aktifkan">Tampilkan di toko</option>
        <option value="nonaktifkan">Sembunyikan dari toko</option>
        <option value="home-on">Tampilkan di beranda</option>
        <option value="home-off">Sembunyikan dari beranda</option>
        <option value="kategori">Pindah kategori…</option>
        <option value="harga">Sesuaikan harga dasar (%)</option>
      </select>
      {aksi === "kategori" ? (
        <select
          name="bulkCategoryId"
          aria-label="Kategori tujuan"
          className={selectCls}
          defaultValue=""
        >
          <option value="">— Tanpa kategori —</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      ) : null}
      {aksi === "harga" ? (
        <>
          <input
            name="bulkPercent"
            type="number"
            step="1"
            placeholder="mis. 10 / -5"
            aria-label="Persentase penyesuaian harga"
            className="h-8 w-28 rounded-lg border border-neutral-200 bg-white px-2 text-xs outline-none focus:border-shopee"
          />
          <span className="text-[11px] text-neutral-400">Hanya harga dasar; tier tidak berubah.</span>
        </>
      ) : null}
      <SubmitButton size="sm" variant="outline" pendingText="Menerapkan…">
        Terapkan ke terpilih
      </SubmitButton>
    </form>
  );
}
