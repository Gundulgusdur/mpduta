import Link from "next/link";

const links = [
  { href: "/admin", label: "Dashboard" },
  { href: "/admin/impor", label: "Impor Katalog" },
  { href: "/admin/pesanan", label: "Pesanan" },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-neutral-50">
      <div className="mx-auto max-w-6xl px-4 py-6">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-xl font-bold tracking-tight text-neutral-900">Admin Toko</h1>
          <nav className="flex flex-wrap items-center gap-2 text-sm">
            {links.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                className="rounded-md border border-neutral-300 bg-white px-3 py-1.5 text-neutral-700 hover:border-teal-400 hover:text-teal-700"
              >
                {l.label}
              </Link>
            ))}
            <a
              href="/api/export/orders"
              className="rounded-md bg-teal-700 px-3 py-1.5 font-medium text-white hover:bg-teal-800"
            >
              ⬇ Ekspor Pesanan CSV
            </a>
          </nav>
        </div>
        {children}
      </div>
    </div>
  );
}
