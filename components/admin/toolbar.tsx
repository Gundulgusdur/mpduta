import { cn } from "@/lib/utils";

/**
 * Toolbar filter list admin — kelas standar bar filter (search + select +
 * tanggal + terapkan + reset) yang selama ini konsisten di bentuk tapi
 * ditulis ulang di tiap halaman.
 */
export const toolbarCls = "flex flex-wrap items-center gap-2";
export const toolbarSubmitCls =
  "h-9 rounded-lg bg-ink px-4 text-xs font-semibold text-white transition-colors hover:bg-neutral-800";
export const toolbarResetCls =
  "text-xs font-medium text-neutral-400 transition-colors hover:text-shopee";
export const toolbarSearchCls =
  "h-9 w-56 rounded-lg border border-neutral-200 bg-white px-3 text-sm outline-none placeholder:text-neutral-400 focus:border-shopee";

interface SearchProps {
  name?: string;
  defaultValue?: string;
  placeholder?: string;
  ariaLabel?: string;
  className?: string;
}

/** Input pencarian standar toolbar (lebar w-56 — standar bersama). */
export function AdminSearchInput({
  name = "q",
  defaultValue,
  placeholder,
  ariaLabel,
  className,
}: SearchProps) {
  return (
    <input
      name={name}
      defaultValue={defaultValue}
      placeholder={placeholder}
      aria-label={ariaLabel ?? "Cari"}
      className={cn(toolbarSearchCls, className)}
    />
  );
}
