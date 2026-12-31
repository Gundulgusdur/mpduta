"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { logoutAction } from "@/lib/admin/actions";
import { cn } from "@/lib/utils";
import { AdminIcon, type AdminIconName } from "./icons";

interface NavItem {
  href: string;
  label: string;
  icon: AdminIconName;
  exact?: boolean;
  badge?: "orders" | "complaints";
  /** Hanya tampil untuk admin dengan role OWNER. */
  ownerOnly?: boolean;
}

interface NavGroup {
  label: string | null;
  items: NavItem[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: null,
    items: [{ href: "/admin", label: "Ringkasan", icon: "dashboard", exact: true }],
  },
  {
    label: "Penjualan",
    items: [
      { href: "/admin/pesanan", label: "Pesanan", icon: "orders", badge: "orders" },
      { href: "/admin/klaim", label: "Klaim & Komplain", icon: "complaints", badge: "complaints" },
      { href: "/admin/ulasan", label: "Ulasan", icon: "star" },
      { href: "/admin/pelanggan", label: "Pelanggan", icon: "users" },
    ],
  },
  {
    label: "Katalog",
    items: [
      { href: "/admin/produk", label: "Produk", icon: "box" },
      { href: "/admin/kategori", label: "Kategori", icon: "category" },
      { href: "/admin/bundle", label: "Paket & Bundle", icon: "bundle" },
      { href: "/admin/impor", label: "Impor & Ekspor", icon: "import" },
    ],
  },
  {
    label: "Promosi",
    items: [{ href: "/admin/voucher", label: "Voucher", icon: "voucher" }],
  },
  {
    label: "Toko",
    items: [
      { href: "/admin/toko", label: "Profil Toko", icon: "store" },
      { href: "/admin/pengiriman", label: "Pengiriman", icon: "truck" },
      { href: "/admin/beranda", label: "Tampilan Beranda", icon: "home" },
      { href: "/admin/tampilan", label: "Tampilan Website", icon: "layout" },
    ],
  },
  {
    label: "Analitik",
    items: [{ href: "/admin/laporan", label: "Laporan", icon: "report" }],
  },
  {
    label: "Sistem",
    items: [
      { href: "/admin/akun", label: "Akun Admin", icon: "users", ownerOnly: true },
      { href: "/admin/pengaturan", label: "Pengaturan", icon: "settings" },
    ],
  },
];

function visibleGroups(role: "OWNER" | "ADMIN"): NavGroup[] {
  return NAV_GROUPS.map((g) => ({
    ...g,
    items: g.items.filter((item) => !item.ownerOnly || role === "OWNER"),
  })).filter((g) => g.items.length > 0);
}

export interface AdminBadges {
  orders?: number;
  complaints?: number;
}

interface Props {
  storeName: string;
  badges: AdminBadges;
  role: "OWNER" | "ADMIN";
  children: ReactNode;
}

function isItemActive(item: NavItem, pathname: string): boolean {
  if (item.exact) return pathname === item.href;
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

function SidebarContent({
  storeName,
  badges,
  role,
  pathname,
  onNavigate,
}: {
  storeName: string;
  badges: AdminBadges;
  role: "OWNER" | "ADMIN";
  pathname: string;
  onNavigate?: () => void;
}) {
  const groups = visibleGroups(role);
  return (
    <>
      <div className="flex h-14 shrink-0 items-center gap-2.5 border-b border-neutral-200 px-4">
        <Link href="/admin" onClick={onNavigate} className="flex min-w-0 items-center gap-2.5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/logo.png"
            alt=""
            className="h-8 w-8 shrink-0 rounded-lg border border-neutral-200 bg-ink object-cover"
          />
          <span className="min-w-0 leading-tight">
            <span className="block truncate text-sm font-bold tracking-tight text-neutral-900">
              {storeName}
            </span>
            <span className="block text-[10px] font-medium uppercase tracking-wider text-neutral-400">
              Panel Admin
            </span>
          </span>
        </Link>
      </div>

      <nav aria-label="Navigasi admin" className="no-scrollbar flex-1 space-y-0.5 overflow-y-auto px-2.5 py-3">
        {groups.map((group, gi) => (
          <div key={group.label ?? `group-${gi}`}>
            {group.label ? (
              <p className="px-2.5 pb-1 pt-3.5 text-[10px] font-semibold uppercase tracking-wider text-neutral-400">
                {group.label}
              </p>
            ) : null}
            {group.items.map((item) => {
              const active = isItemActive(item, pathname);
              const count = item.badge ? badges[item.badge] ?? 0 : 0;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={onNavigate}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "relative flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium transition-colors",
                    active
                      ? "bg-shopee-light text-shopee"
                      : "text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900",
                  )}
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      "absolute left-0 top-1/2 h-4 w-0.5 -translate-y-1/2 rounded-full bg-shopee transition-opacity",
                      active ? "opacity-100" : "opacity-0",
                    )}
                  />
                  <AdminIcon name={item.icon} className="h-[18px] w-[18px] shrink-0" />
                  <span className="truncate">{item.label}</span>
                  {count > 0 ? (
                    <span className="ml-auto min-w-5 rounded-full bg-shopee px-1.5 py-0.5 text-center text-[10px] font-bold leading-none text-white">
                      {count > 99 ? "99+" : count}
                    </span>
                  ) : null}
                </Link>
              );
            })}
          </div>
        ))}
      </nav>

      <div className="shrink-0 border-t border-neutral-200 p-3">
        <Link
          href="/"
          target="_blank"
          onClick={onNavigate}
          className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-neutral-500 transition-colors hover:bg-neutral-100 hover:text-neutral-900"
        >
          <AdminIcon name="store" className="h-4 w-4" />
          Lihat toko
          <AdminIcon name="external" className="ml-auto h-3.5 w-3.5" />
        </Link>
      </div>
    </>
  );
}

export function AdminShell({ storeName, badges, role, children }: Props) {
  const pathname = usePathname() ?? "";
  const flatItems = visibleGroups(role).flatMap((g) => g.items);
  const [open, setOpen] = useState(false);
  const [lastPath, setLastPath] = useState(pathname);

  // Tutup drawer saat rute berubah (adjust state saat render, bukan effect).
  if (lastPath !== pathname) {
    setLastPath(pathname);
    if (open) setOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open]);

  const currentItem =
    flatItems.find((i) => isItemActive(i, pathname)) ??
    (pathname.startsWith("/admin/cari") ? { label: "Pencarian" } : null);

  return (
    <div className="min-h-screen bg-background">
      {/* Sidebar desktop */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-60 flex-col border-r border-neutral-200 bg-white lg:flex xl:w-64">
        <SidebarContent storeName={storeName} badges={badges} role={role} pathname={pathname} />
      </aside>

      {/* Drawer mobile */}
      {open ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="absolute inset-0 bg-black/40 backdrop-blur-[2px]"
            onClick={() => setOpen(false)}
            aria-hidden="true"
          />
          <aside
            role="dialog"
            aria-modal="true"
            aria-label="Menu admin"
            className="absolute inset-y-0 left-0 flex w-[272px] max-w-[86%] flex-col bg-white shadow-2xl"
          >
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Tutup menu"
              className="absolute right-2 top-3 flex h-8 w-8 items-center justify-center rounded-lg text-neutral-500 hover:bg-neutral-100"
            >
              <AdminIcon name="close" className="h-5 w-5" />
            </button>
            <SidebarContent
              storeName={storeName}
              badges={badges}
              role={role}
              pathname={pathname}
              onNavigate={() => setOpen(false)}
            />
          </aside>
        </div>
      ) : null}

      <div className="lg:pl-60 xl:pl-64">
        {/* Topbar */}
        <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-neutral-200 bg-white/90 px-3 backdrop-blur sm:px-4 lg:px-6">
          <button
            type="button"
            onClick={() => setOpen(true)}
            aria-label="Buka menu admin"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-neutral-600 transition-colors hover:bg-neutral-100 lg:hidden"
          >
            <AdminIcon name="menu" className="h-5 w-5" />
          </button>

          <p className="min-w-0 truncate text-sm font-semibold text-neutral-800">
            <span className="hidden text-neutral-400 sm:inline">Admin / </span>
            {currentItem?.label ?? "Panel Admin"}
          </p>

          <form
            action="/admin/cari"
            method="get"
            role="search"
            className="ml-auto hidden w-full max-w-xs items-center gap-1.5 rounded-lg border border-neutral-200 bg-neutral-50 px-2.5 transition-colors focus-within:border-neutral-300 focus-within:bg-white md:flex"
          >
            <AdminIcon name="search" className="h-4 w-4 shrink-0 text-neutral-400" />
            <input
              name="q"
              placeholder="Cari pesanan, produk, pelanggan…"
              aria-label="Cari di admin"
              className="h-9 w-full min-w-0 bg-transparent text-sm text-neutral-900 outline-none placeholder:text-neutral-400"
            />
          </form>

          <div className="ml-auto flex shrink-0 items-center gap-1.5 md:ml-2">
            <Link
              href="/admin/cari"
              aria-label="Cari"
              className="flex h-9 w-9 items-center justify-center rounded-lg text-neutral-500 hover:bg-neutral-100 md:hidden"
            >
              <AdminIcon name="search" className="h-[18px] w-[18px]" />
            </Link>
            <Link
              href="/"
              target="_blank"
              className="hidden h-9 items-center gap-1.5 rounded-lg border border-neutral-200 px-3 text-xs font-medium text-neutral-600 transition-colors hover:border-neutral-300 hover:text-neutral-900 sm:inline-flex"
            >
              Lihat Toko
              <AdminIcon name="external" className="h-3.5 w-3.5" />
            </Link>
            <form action={logoutAction}>
              <button
                type="submit"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-neutral-500 transition-colors hover:bg-red-50 hover:text-red-600"
              >
                <AdminIcon name="logout" className="h-4 w-4" />
                <span className="hidden sm:inline">Keluar</span>
              </button>
            </form>
          </div>
        </header>

        <main className="mx-auto max-w-7xl px-4 py-5 lg:px-6 lg:py-6">{children}</main>
      </div>
    </div>
  );
}
