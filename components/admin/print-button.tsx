"use client";

/** Tombol pemicu dialog cetak (faktur / label). */
export function PrintButton({ label = "Cetak" }: { label?: string }) {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="rounded-lg bg-ink px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-neutral-800"
    >
      {label}
    </button>
  );
}
