"use client";

import { useEffect, useState } from "react";

function formatRemaining(): { h: string; m: string; s: string } {
  const now = new Date();
  const end = new Date(now);
  end.setHours(24, 0, 0, 0);
  const total = Math.max(0, Math.floor((end.getTime() - now.getTime()) / 1000));
  const pad = (n: number) => String(n).padStart(2, "0");
  return {
    h: pad(Math.floor(total / 3600)),
    m: pad(Math.floor((total % 3600) / 60)),
    s: pad(total % 60),
  };
}

const BOX =
  "flex h-5 min-w-5 items-center justify-center rounded-sm bg-neutral-800 px-1 text-[11px] font-bold tabular-nums text-white";

/** Hitung mundur sampai tengah malam (reset harian) — hanya tampilan promo. */
export function FlashSaleCountdown() {
  const [time, setTime] = useState(formatRemaining);

  useEffect(() => {
    const id = window.setInterval(() => setTime(formatRemaining()), 1000);
    return () => window.clearInterval(id);
  }, []);

  return (
    <span className="inline-flex items-center gap-1" suppressHydrationWarning>
      <span className={BOX}>{time.h}</span>
      <span className="text-xs font-bold text-neutral-800">:</span>
      <span className={BOX}>{time.m}</span>
      <span className="text-xs font-bold text-neutral-800">:</span>
      <span className={BOX}>{time.s}</span>
    </span>
  );
}
