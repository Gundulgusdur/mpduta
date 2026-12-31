import { cn } from "@/lib/utils";

interface Props {
  /** Teks di bawah ikon; string kosong = ikon saja (thumbnail kecil). */
  label?: string;
  className?: string;
}

/**
 * Placeholder foto produk bergaya studio — latar netral terang + ikon gelas.
 * Dipakai kartu produk, galeri PDP, keranjang, dan checkout ketika produk
 * belum punya foto asli (foto studio latar putih diunggah via /admin/produk).
 */
export function PhotoPlaceholder({ label = "Foto produk", className }: Props) {
  return (
    <div
      className={cn(
        "flex h-full w-full flex-col items-center justify-center gap-1 bg-neutral-50 text-neutral-300",
        className,
      )}
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.4}
        strokeLinecap="round"
        strokeLinejoin="round"
        className={cn(label ? "h-8 w-8" : "h-5 w-5")}
        aria-hidden="true"
      >
        <path d="M6.5 3.5h11l-1.4 17h-8.2l-1.4-17Z" />
        <path d="M7 8.5h10" />
      </svg>
      {label ? (
        <span className="text-[10px] font-medium uppercase tracking-wide text-neutral-400">
          {label}
        </span>
      ) : null}
    </div>
  );
}
