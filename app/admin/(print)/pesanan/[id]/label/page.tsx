import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getStoreProfile } from "@/lib/admin/settings";
import { PrintButton } from "@/components/admin/print-button";

// Label membaca DB — blocking render.
export const instant = false;

interface Props {
  params: Promise<{ id: string }>;
}

export default async function AdminCetakLabelPage({ params }: Props) {
  const { id } = await params;

  let order: Awaited<ReturnType<typeof loadOrder>> | null = null;
  const profile = await getStoreProfile();

  async function loadOrder() {
    return prisma.order.findUnique({
      where: { id },
      include: { items: true, shippingMethod: true },
    });
  }

  try {
    order = await loadOrder();
  } catch {
    order = null;
  }
  if (!order) notFound();

  const courier =
    order.shippingMethod?.name ??
    ([order.courierCode?.toUpperCase(), order.courierService].filter(Boolean).join(" — ") ||
      "Kurir");
  const addr = [
    order.addressLine,
    [order.district, order.city, order.province, order.postalCode].filter(Boolean).join(", "),
  ]
    .filter(Boolean)
    .join("\n");

  return (
    <div className="mx-auto max-w-[820px] p-6 sm:p-10">
      <style>{`
        @media print {
          .no-print { display: none !important; }
          @page { margin: 8mm; }
        }
      `}</style>

      <div className="no-print mb-6 flex flex-wrap items-center justify-between gap-2">
        <PrintButton label="Cetak Label" />
        <a href={`/admin/pesanan/${order.id}`} className="text-xs font-medium text-neutral-500 hover:text-shopee">
          ← Kembali ke detail pesanan
        </a>
      </div>

      {/* Label pengiriman (±100 × 150 mm) */}
      <div
        className="mx-auto w-[380mm] max-w-full border-2 border-neutral-900 p-6"
        style={{ minHeight: "260px" }}
      >
        <div className="flex items-start justify-between gap-4 border-b-2 border-neutral-900 pb-3">
          <div>
            <p className="text-sm font-black uppercase tracking-wide text-neutral-900">{courier}</p>
            {order.shippingMethod?.description ? (
              <p className="text-[11px] text-neutral-500">{order.shippingMethod.description}</p>
            ) : null}
          </div>
          <div className="text-right">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-neutral-500">Resi</p>
            <p className="font-mono text-2xl font-bold tracking-tight text-neutral-900">
              {order.trackingNumber ?? "—"}
            </p>
            <p className="mt-0.5 font-mono text-[11px] text-neutral-500">{order.number}</p>
          </div>
        </div>

        <div className="mt-4 grid gap-6 sm:grid-cols-2">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-500">Kepada</p>
            <p className="mt-1 text-xl font-bold leading-tight text-neutral-900">
              {order.recipientName}
            </p>
            <p className="mt-1 whitespace-pre-line text-sm leading-snug text-neutral-700">{addr}</p>
            <p className="mt-1 text-sm font-medium text-neutral-700">Telp: {order.recipientPhone}</p>
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-500">Dari</p>
            <p className="mt-1 text-sm font-bold leading-tight text-neutral-900">{profile.name}</p>
            <p className="mt-1 whitespace-pre-line text-[12px] leading-snug text-neutral-600">
              {[
                profile.address.line1,
                profile.address.district,
                [profile.address.city, profile.address.province, profile.address.postalCode]
                  .filter(Boolean)
                  .join(", "),
              ]
                .filter(Boolean)
                .join("\n") || "Alamat toko belum diisi (lihat Toko → Profil Toko)."}
            </p>
            {profile.address.pic || profile.address.phone ? (
              <p className="mt-1 text-[12px] text-neutral-600">
                {[profile.address.pic, profile.address.phone].filter(Boolean).join(" · ")}
              </p>
            ) : null}
          </div>
        </div>

        <div className="mt-4 border-t border-dashed border-neutral-300 pt-3">
          <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-500">Isi paket</p>
          <p className="mt-1 text-[12px] leading-snug text-neutral-700">
            {order.items.map((i) => `${i.qty}× ${i.productName}${i.variantName ? ` (${i.variantName})` : ""}`).join(", ")}
          </p>
          <p className="mt-1 text-[11px] text-neutral-500">
            Total {order.items.reduce((s, i) => s + i.qty, 0)} pcs · {order.items.length} jenis item
          </p>
        </div>

        <div className="mt-4 border-t border-dashed border-neutral-300 pt-2 text-[10px] text-neutral-400">
          <p>
            Duta Sablon Cup — garansi retur 3×24 jam. Simpan resi sebagai bukti pelacakan.
          </p>
        </div>
      </div>
    </div>
  );
}
