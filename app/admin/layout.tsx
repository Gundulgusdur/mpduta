import Link from "next/link";

const links = [
  { href: "/admin", label: "Dashboard" },
  { href: "/admin/impor", label: "Impor Katalog" },
  { href: "/admin/pesanan", label: "Pesanan" },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-background">
      <div className="border-b-2 border-shopee bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-sm bg-shopee text-sm font-black text-white">
              A
            </span>
            <div className="leading-tight">
              <h1 className="text-base font-bold tracking-tight text-neutral-900">Admin Toko</h1>
              <p className="text-[10px] uppercase tracking-wider text-neutral-400">
                Panel ringan · impor &amp; ekspor
              </p>
            </div>
          </div>
          <nav className="flex flex-wrap items-center gap-2 text-sm">
            {links.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                className="rounded-sm border border-neutral-200 bg-white px-3 py-1.5 text-xs font-medium text-neutral-700 transition-colors hover:border-shopee hover:text-shopee"
              >
                {l.label}
              </Link>
            ))}
            <a
              href="/api/export/orders"
              className="rounded-sm bg-shopee px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-shopee-dark"
            >
              ⬇ Ekspor Pesanan CSV
            </a>
            <Link
              href="/"
              className="rounded-sm px-2 py-1.5 text-xs font-medium text-neutral-500 hover:text-shopee"
            >
              ← Toko
            </Link>
          </nav>
        </div>
      </div>
      <div className="mx-auto max-w-6xl px-4 py-5">{children}</div>
    </div>
  );
}
