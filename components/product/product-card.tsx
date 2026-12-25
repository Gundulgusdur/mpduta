import Link from "next/link";
import { formatIDR } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { CartItem } from "@/lib/cart";
import { AddToCartButton } from "@/components/cart/add-to-cart-button";

export interface ProductCardData {
  slug: string;
  name: string;
  imageUrl: string | null;
  unitLabel: string;
  isPreOrder: boolean;
  leadTimeDays: number | null;
  stock: number;
  basePrice: number;
  minPrice: number;
  discountPct: number;
  /** Item siap-masuk-keranjang untuk varian default (stok tersedia pertama). */
  cartItem: Omit<CartItem, "qty">;
}

interface Props {
  product: ProductCardData;
  className?: string;
}

/** Kartu produk gaya Shopee: foto persegi, harga oranye, badge diskon, tombol keranjang. */
export function ProductCard({ product: p, className }: Props) {
  const href = `/produk/${p.slug}`;

  return (
    <div
      className={cn(
        "group relative flex flex-col overflow-hidden rounded-sm border border-neutral-200/70 bg-white transition-all duration-200 hover:-translate-y-0.5 hover:border-shopee hover:shadow-[0_2px_12px_rgba(0,0,0,0.10)]",
        className,
      )}
    >
      {/* Foto + overlay */}
      <div className="relative aspect-square overflow-hidden bg-neutral-50">
        {p.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={p.imageUrl}
            alt={p.name}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-shopee-light to-neutral-100 text-xs text-neutral-400">
            Foto produk
          </div>
        )}

        {p.isPreOrder && p.leadTimeDays ? (
          <span className="absolute left-0 top-0 z-[2] rounded-br-sm bg-shopee px-1.5 py-1 text-[10px] font-semibold leading-none text-white">
            PO ±{p.leadTimeDays} hari
          </span>
        ) : null}

        {p.discountPct > 0 ? (
          <span className="absolute right-0 top-0 z-[2] bg-shopee-yellow px-1.5 py-1 text-[10px] font-bold leading-none text-shopee">
            -{p.discountPct}%
          </span>
        ) : null}

        <Link href={href} className="absolute inset-0 z-[1]" aria-label={`Lihat ${p.name}`} />

        {/* Overlay hover (desktop) */}
        <span className="pointer-events-none absolute inset-x-0 bottom-0 z-[2] hidden justify-center bg-gradient-to-t from-black/45 to-transparent px-2 pb-2 pt-10 opacity-0 transition-opacity duration-200 group-hover:opacity-100 md:flex">
          <span className="w-full rounded-sm bg-shopee py-1.5 text-center text-xs font-semibold text-white shadow">
            Beli Sekarang
          </span>
        </span>

        <AddToCartButton
          item={p.cartItem}
          className="absolute bottom-2 right-2 z-10 h-8 w-8 rounded-full shadow-md ring-1 ring-black/5"
        />
      </div>

      {/* Info produk */}
      <Link href={href} className="flex flex-1 flex-col gap-1.5 p-2.5">
        <p className="line-clamp-2 min-h-[2.5em] text-[13px] leading-tight text-neutral-800 transition-colors group-hover:text-shopee">
          {p.name}
        </p>

        <div className="flex flex-wrap items-baseline gap-x-1">
          <span className="text-base font-bold leading-none text-shopee">
            {formatIDR(p.minPrice)}
          </span>
          {p.discountPct > 0 ? (
            <span className="text-[11px] text-neutral-400 line-through">
              {formatIDR(p.basePrice)}
            </span>
          ) : null}
          <span className="text-[11px] text-neutral-500">/{p.unitLabel}</span>
        </div>

        <div className="mt-auto flex items-center justify-between gap-1 pt-0.5 text-[10px] text-neutral-400">
          <span className="truncate">{p.isPreOrder ? "Pre-Order" : "Siap Kirim"}</span>
          <span className={cn("shrink-0", p.stock <= 0 && "text-red-500")}>
            {p.stock > 0 ? `Stok ${p.stock}` : "Stok habis"}
          </span>
        </div>
      </Link>
    </div>
  );
}
