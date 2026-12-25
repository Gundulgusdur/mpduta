import Link from "next/link";
import { logoutAction } from "@/lib/admin/actions";
import { requireAdmin } from "@/lib/admin/auth";

const NAV = [
  { href: "/admin", label: "Dashboard" },
  { href: "/admin/produk", label: "Produk" },
  { href: "/admin/pesanan", label: "Pesanan" },
  { href: "/admin/voucher", label: "Voucher" },
  { href: "/admin/pengaturan", label: "Pengaturan" },
  { href: "/admin/impor", label: "Impor & Ekspor" },
];

/** Chrome + gerbang sesi untuk seluruh area /admin (kecuali /admin/login). */
export default async function AdminPanelLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-40 border-b-2 border-shopee bg-white shadow-sm">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2.5">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-sm bg-shopee text-sm font-black text-white">
              D
            </span>
            <div className="leading-tight">
              <p className="text-sm font-bold tracking-tight text-neutral-900">Admin Toko</p>
              <p className="text-[10px] uppercase tracking-wider text-neutral-400">
                Duta Sablon Cup
              </p>
            </div>
          </div>

          <nav className="no-scrollbar flex flex-1 items-center gap-0.5 overflow-x-auto text-sm">
            {NAV.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                className="whitespace-nowrap rounded-sm px-2.5 py-1.5 text-[13px] font-medium text-neutral-600 transition-colors hover:bg-shopee-light hover:text-shopee"
              >
                {l.label}
              </Link>
            ))}
          </nav>

          <div className="ml-auto flex items-center gap-2">
            <Link
              href="/"
              target="_blank"
              className="rounded-sm border border-neutral-200 px-2.5 py-1.5 text-xs font-medium text-neutral-600 transition-colors hover:border-shopee hover:text-shopee"
            >
              Lihat Toko ↗
            </Link>
            <form action={logoutAction}>
              <button
                type="submit"
                className="rounded-sm bg-neutral-100 px-2.5 py-1.5 text-xs font-medium text-neutral-600 transition-colors hover:bg-red-50 hover:text-red-600"
              >
                Keluar
              </button>
            </form>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-5">{children}</main>
    </div>
  );
}
