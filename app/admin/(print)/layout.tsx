import { requireAdmin } from "@/lib/admin/auth";

/** Layout cetak (faktur & label) — tanpa sidebar/topbar admin. */
export default async function AdminPrintLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  return <div className="min-h-screen bg-white">{children}</div>;
}
