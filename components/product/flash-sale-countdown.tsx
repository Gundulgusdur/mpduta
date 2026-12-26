"use client";

import { useEffect, useState } from "react";

function formatRemaining(endsAt: string | null): { h: string; m: string; s: string } {
  const now = new Date();
  let end: Date;
  if (endsAt) {
    const parsed = new Date(endsAt);
    end = Number.isNaN(parsed.getTime()) ? midnight(now) : parsed;
  } else {
    end = midnight(now);
  }
  const total = Math.max(0, Math.floor((end.getTime() - now.getTime()) / 1000));
  const pad = (n: number) => String(n).padStart(2, "0");
  return {
    h: pad(Math.floor(total / 3600)),
    m: pad(Math.floor((total % 3600) / 60)),
    s: pad(total % 60),
  };
}

/** Tengah malam berikutnya (reset harian) — default saat endsAt tidak diisi. */
function midnight(now: Date): Date {
  const end = new Date(now);
  end.setHours(24, 0, 0, 0);
  return end;
}

const BOX =
  "flex h-5 min-w-5 items-center justify-center rounded-xl bg-neutral-800 px-1 text-[11px] font-bold tabular-nums text-white";

interface Props {
  /** Nilai datetime-local ("YYYY-MM-DDTHH:mm"); kosong = hitung mundur tengah malam. */
  endsAt?: string | null;
}

/** Hitung mundur promo — default sampai tengah malam (reset harian). */
export function FlashSaleCountdown({ endsAt }: Props = {}) {
  const [time, setTime] = useState(() => formatRemaining(endsAt ?? null));

  useEffect(() => {
    const id = window.setInterval(() => setTime(formatRemaining(endsAt ?? null)), 1000);
    return () => window.clearInterval(id);
  }, [endsAt]);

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
