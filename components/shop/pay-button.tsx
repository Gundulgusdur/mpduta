"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";

interface Props {
  orderNumber: string;
  className?: string;
  buttonClassName?: string;
  label?: string;
}

/** Tombol "Bayar Sekarang" — buat/ambil transaksi Midtrans Snap lalu arahkan ke halaman bayar. */
export function PayButton({ orderNumber, className, buttonClassName, label = "Bayar Sekarang" }: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handlePay() {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/payment/snap", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ number: orderNumber }),
      });
      const json = (await res.json()) as { ok?: boolean; redirectUrl?: string; error?: string };
      if (json.ok && json.redirectUrl) {
        window.location.href = json.redirectUrl;
        return;
      }
      setError(json.error ?? "Gagal membuka halaman pembayaran.");
    } catch {
      setError("Gagal menghubungi server pembayaran.");
    }
    setBusy(false);
  }

  return (
    <div className={className}>
      <button
        type="button"
        onClick={handlePay}
        disabled={busy}
        className={cn(
          "inline-flex h-10 items-center rounded-lg bg-ink px-5 text-sm font-semibold text-white transition-colors hover:bg-neutral-800",
          busy && "opacity-60",
          buttonClassName,
        )}
      >
        {busy ? "Menyiapkan pembayaran…" : `💳 ${label}`}
      </button>
      {error ? (
        <p className="mt-2 rounded-xl bg-amber-50 px-3 py-2 text-[11px] leading-relaxed text-amber-700">
          {error} — sementara ini silakan konfirmasi pembayaran via WhatsApp.
        </p>
      ) : null}
    </div>
  );
}
