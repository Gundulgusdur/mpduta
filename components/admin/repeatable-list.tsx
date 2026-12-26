"use client";

import { useState } from "react";

export interface RepeatField {
  key: string;
  label: string;
  placeholder?: string;
  type?: "text" | "textarea" | "select";
  /** Wajib untuk type "select". */
  options?: { value: string; label: string }[];
}

interface Props {
  /** Nama hidden input yang menampung JSON baris. */
  name: string;
  items: Record<string, string>[];
  fields: RepeatField[];
  max?: number;
  inputCls?: string;
  labelCls?: string;
  addLabel?: string;
  hint?: string;
}

/**
 * List baris yang bisa ditambah / dihapus — nilainya dikirim sebagai JSON pada
 * hidden input `name`. Dipakai untuk trust point, strip keunggulan, cara pesan,
 * dan testimoni di halaman Tampilan Beranda.
 */
export function RepeatableList({
  name,
  items,
  fields,
  max = 6,
  inputCls = "h-9 w-full rounded-lg border border-neutral-300 bg-white px-2.5 text-sm text-neutral-900 outline-none focus:border-shopee focus:ring-2 focus:ring-shopee/15",
  labelCls = "mb-1 block text-xs font-medium text-neutral-600",
  addLabel = "+ Tambah baris",
  hint,
}: Props) {
  const [rows, setRows] = useState<Record<string, string>[]>(
    items.map((i) => ({ ...i })),
  );

  function update(i: number, key: string, value: string) {
    setRows((cur) => cur.map((r, k) => (k === i ? { ...r, [key]: value } : r)));
  }

  function add() {
    setRows((cur) =>
      cur.length >= max ? cur : [...cur, Object.fromEntries(fields.map((f) => [f.key, ""]))],
    );
  }

  function remove(i: number) {
    setRows((cur) => cur.filter((_, k) => k !== i));
  }

  return (
    <div className="space-y-3">
      {rows.map((row, i) => (
        <div
          key={i}
          className="relative rounded-lg border border-neutral-200 bg-neutral-50/60 p-3"
        >
          <button
            type="button"
            onClick={() => remove(i)}
            aria-label={`Hapus baris ${i + 1}`}
            className="absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-md text-[13px] text-neutral-400 transition-colors hover:bg-neutral-200 hover:text-neutral-700"
          >
            ✕
          </button>
          <div
            className={
              fields.some((f) => f.type === "textarea")
                ? "grid gap-2.5 sm:grid-cols-2"
                : "grid gap-2.5 sm:grid-cols-3"
            }
          >
            {fields.map((f) => (
              <div key={f.key} className={f.type === "textarea" ? "sm:col-span-2" : undefined}>
                <label className={labelCls} htmlFor={`${name}-${i}-${f.key}`}>
                  {f.label}
                </label>
                {f.type === "textarea" ? (
                  <textarea
                    id={`${name}-${i}-${f.key}`}
                    rows={2}
                    value={row[f.key] ?? ""}
                    placeholder={f.placeholder}
                    onChange={(e) => update(i, f.key, e.target.value)}
                    className="w-full rounded-lg border border-neutral-300 bg-white px-2.5 py-2 text-sm outline-none focus:border-shopee focus:ring-2 focus:ring-shopee/15"
                  />
                ) : f.type === "select" ? (
                  <select
                    id={`${name}-${i}-${f.key}`}
                    value={row[f.key] ?? ""}
                    onChange={(e) => update(i, f.key, e.target.value)}
                    className={inputCls}
                  >
                    {(f.options ?? []).map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    id={`${name}-${i}-${f.key}`}
                    value={row[f.key] ?? ""}
                    placeholder={f.placeholder}
                    onChange={(e) => update(i, f.key, e.target.value)}
                    className={inputCls}
                  />
                )}
              </div>
            ))}
          </div>
        </div>
      ))}

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={add}
          disabled={rows.length >= max}
          className="rounded-lg border border-dashed border-neutral-300 px-3 py-1.5 text-xs font-medium text-neutral-600 transition-colors hover:border-shopee hover:text-shopee disabled:opacity-40"
        >
          {addLabel}
        </button>
        {hint ? <span className="text-[11px] text-neutral-400">{hint}</span> : null}
      </div>

      <input type="hidden" name={name} value={JSON.stringify(rows)} />
    </div>
  );
}
