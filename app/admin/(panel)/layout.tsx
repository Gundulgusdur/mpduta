import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin/auth";
import { AdminShell, type AdminBadges } from "@/components/admin/admin-shell";

const STORE_NAME = process.env.NEXT_PUBLIC_STORE_NAME ?? "Duta Sablon Cup";

/** Chrome + gerbang sesi untuk seluruh area /admin (kecuali /admin/login). */
export default async function AdminPanelLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();

  const badges: AdminBadges = { orders: 0, complaints: 0 };
  try {
    const [orders, complaints] = await Promise.all([
      prisma.order.count({ where: { status: { in: ["AWAITING_DESIGN", "IN_PRODUCTION"] } } }),
      prisma.complaint.count({ where: { status: { in: ["OPEN", "INFO_REQUESTED"] } } }),
    ]);
    badges.orders = orders;
    badges.complaints = complaints;
  } catch {
    // DB belum siap — badge 0
  }

  return (
    <AdminShell storeName={STORE_NAME} badges={badges}>
      {children}
    </AdminShell>
  );
}
