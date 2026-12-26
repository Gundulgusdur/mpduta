"use client";

import { useState } from "react";
import { SECTION_LABELS, type HomeSection } from "@/lib/home-sections";

interface Props {
  items: HomeSection[];
  hint?: string;
}

const btnCls =
  "flex h-7 w-7 items-center justify-center rounded-lg border border-neutral-200 bg-white text-[11px] text-neutral-500 transition-colors hover:border-neutral-300 hover:text-neutral-800 disabled:opacity-35 disabled:hover:border-neutral-200";

/**
 * Daftar bagian beranda: centang tampil/sembunyi + urut naik/turun.
 * Hasilnya dikirim sebagai JSON pada hidden input `sections`.
 */
export function SectionList({ items, hint }: Props) {
  const [rows, setRows] = useState<HomeSection[]>(items);

  function move(i: number, dir: -1 | 1) {
    setRows((cur) => {
      const j = i + dir;
      if (j < 0 || j >= cur.length) return cur;
      const next = [...cur];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });
  }

  function toggle(i: number) {
    setRows((cur) => cur.map((r, k) => (k === i ? { ...r, enabled: !r.enabled } : r)));
  }

  return (
    <div className="space-y-2">
      {rows.map((row, i) => (
        <div
          key={row.key}
          className="flex items-center gap-2 rounded-lg border border-neutral-200 bg-white px-3 py-2"
        >
          <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 text-sm">
            <input
              type="checkbox"
              checked={row.enabled}
              onChange={() => toggle(i)}
              className="h-4 w-4 shrink-0 accent-[#d9480f]"
            />
            <span className={row.enabled ? "text-neutral-700" : "text-neutral-400 line-through"}>
              {SECTION_LABELS[row.key]}
            </span>
          </label>
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={() => move(i, -1)}
              disabled={i === 0}
              aria-label={`Naikkan ${SECTION_LABELS[row.key]}`}
              className={btnCls}
            >
              ▲
            </button>
            <button
              type="button"
              onClick={() => move(i, 1)}
              disabled={i === rows.length - 1}
              aria-label={`Turunkan ${SECTION_LABELS[row.key]}`}
              className={btnCls}
            >
              ▼
            </button>
          </div>
        </div>
      ))}
      <input type="hidden" name="sections" value={JSON.stringify(rows)} />
      {hint ? <p className="text-[11px] leading-relaxed text-neutral-400">{hint}</p> : null}
    </div>
  );
}
