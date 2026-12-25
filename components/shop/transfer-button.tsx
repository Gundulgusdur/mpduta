"use client";

import { useState, useTransition } from "react";
import { requestTransferAction } from "@/lib/order/actions";
import { cn } from "@/lib/utils";

interface Props {
  orderNumber: string;
  className?: string;
  /** Tampilkan kartu instruksi transfer di sekitar tombol. */
  showInstructions?: boolean;
  bankName?: string;
  bankAccount?: string;
  amount?: string;
}

/**
 * Bayar via transfer bank manual (0% fee): catat pembayaran, lalu admin
 * mengonfirmasi mutasi rekening dari panel.
 */
export function TransferButton({
  orderNumber,
  className,
  showInstructions = false,
  bankName = "BCA",
  bankAccount = "",
  amount,
}: Props) {
  const [pending, startTransition] = useTransition();
  const [done, setDone] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function handle() {
    if (pending || done) return;
    setError(null);
    startTransition(async () => {
      const res = await requestTransferAction(orderNumber);
      if (res.ok) setDone(res.message ?? "Transfer dicatat.");
      else setError(res.error ?? "Gagal mencatat transfer.");
    });
  }

  return (
    <div className={cn("space-y-2", className)}>
      {showInstructions ? (
        <div className="rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 py-3 text-xs leading-relaxed text-neutral-600">
          <p className="font-semibold text-neutral-800">Transfer Bank — tanpa biaya admin</p>
          <p className="mt-1">
            {bankName} <span className="font-mono font-semibold text-neutral-900">{bankAccount || "…"}</span>{" "}
            a.n. Duta Sablon Cup
          </p>
          {amount ? (
            <p className="mt-0.5">
              Transfer tepat <strong className="text-neutral-900">{amount}</strong> lalu klik tombol di bawah
              (sertakan nomor pesanan saat konfirmasi WA bila perlu).
            </p>
          ) : (
            <p className="mt-0.5">Transfer sesuai total pesanan lalu klik tombol di bawah.</p>
          )}
        </div>
      ) : null}

      {done ? (
        <p className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-700">
          ✓ {done}
        </p>
      ) : (
        <button
          type="button"
          onClick={handle}
          disabled={pending}
          className={cn(
            "inline-flex h-10 items-center rounded-xl border border-neutral-300 bg-white px-5 text-sm font-semibold text-neutral-700 transition-colors hover:border-neutral-400 hover:text-neutral-900",
            pending && "opacity-60",
          )}
        >
          {pending ? "Mencatat transfer…" : "🏦 Saya Sudah Transfer"}
        </button>
      )}

      {error ? (
        <p className="rounded-xl bg-amber-50 px-3 py-2 text-[11px] leading-relaxed text-amber-700">{error}</p>
      ) : null}
    </div>
  );
}
