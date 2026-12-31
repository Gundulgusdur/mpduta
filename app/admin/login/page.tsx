import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/admin/login-form";
import { isAdmin } from "@/lib/admin/auth";

export const metadata: Metadata = {
  title: "Login Admin",
  robots: { index: false, follow: false },
};

// Membaca cookie sesi — blocking render, bukan instant/PPR.
export const instant = false;

export default async function AdminLoginPage() {
  // Sudah login? langsung ke dashboard.
  if (await isAdmin()) redirect("/admin");

  return (
    <div className="flex min-h-screen items-center justify-center bg-neutral-100 px-4">
      <div className="w-full max-w-sm rounded-xl border border-neutral-200 bg-white p-6 shadow-sm">
        <div className="mb-4 flex items-center gap-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/logo.png"
            alt="Logo Duta Sablon Cup"
            className="h-9 w-9 shrink-0 rounded-xl border border-neutral-200 bg-ink object-cover"
          />
          <div className="leading-tight">
            <h1 className="text-base font-bold text-neutral-900">Admin Toko</h1>
            <p className="text-[11px] uppercase tracking-wider text-neutral-400">
              Duta Sablon Cup
            </p>
          </div>
        </div>
        <LoginForm />
        <p className="mt-4 border-t border-neutral-100 pt-3 text-center text-[11px] text-neutral-400">
          Khusus pengelola toko. Sesi berlaku 24 jam sejak aktivitas terakhir.
        </p>
      </div>
    </div>
  );
}
