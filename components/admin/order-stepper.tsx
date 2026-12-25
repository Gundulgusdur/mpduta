import { cn } from "@/lib/utils";
import { AdminIcon } from "./icons";

const STEPS = [
  { key: "PENDING_PAYMENT", label: "Dibuat" },
  { key: "AWAITING_DESIGN", label: "Bayar & Desain" },
  { key: "IN_PRODUCTION", label: "Produksi" },
  { key: "SHIPPED", label: "Dikirim" },
  { key: "DELIVERED", label: "Diterima" },
  { key: "COMPLETED", label: "Selesai" },
] as const;

const FLOW: readonly string[] = STEPS.map((s) => s.key);

/** Stepper alur pesanan. Status di luar alur (batal/refund) menampilkan banner terpisah. */
export function OrderStepper({ status }: { status: string }) {
  const cancelled = status === "CANCELLED" || status === "REFUNDED";
  const idx = FLOW.indexOf(status);
  const current = idx === -1 ? 0 : idx;

  return (
    <div>
      <ol className="flex items-start">
        {STEPS.map((s, i) => {
          const done = idx > -1 && i < current;
          const active = i === current && !cancelled;
          return (
            <li key={s.key} className="flex min-w-0 flex-1 items-start">
              <div className="flex min-w-0 flex-col items-center gap-1.5 text-center">
                <span
                  className={cn(
                    "flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 text-[11px] font-bold",
                    done
                      ? "border-emerald-500 bg-emerald-500 text-white"
                      : active
                        ? "border-shopee bg-shopee text-white"
                        : "border-neutral-200 bg-white text-neutral-400",
                  )}
                >
                  {done ? <AdminIcon name="check" className="h-3.5 w-3.5" /> : i + 1}
                </span>
                <span
                  className={cn(
                    "text-[10px] font-medium leading-tight sm:text-[11px]",
                    active ? "text-shopee" : done ? "text-neutral-600" : "text-neutral-400",
                  )}
                >
                  {s.label}
                </span>
              </div>
              {i < STEPS.length - 1 ? (
                <span
                  aria-hidden="true"
                  className={cn(
                    "mt-3.5 h-0.5 min-w-2 flex-1 rounded-full",
                    idx > -1 && i < current ? "bg-emerald-400" : "bg-neutral-200",
                  )}
                />
              ) : null}
            </li>
          );
        })}
      </ol>
      {cancelled ? (
        <p className="mt-3 rounded-lg bg-neutral-100 px-3 py-2 text-xs font-medium text-neutral-600">
          Pesanan {status === "CANCELLED" ? "dibatalkan" : "dikembalikan dananya (refund)"}.
        </p>
      ) : null}
    </div>
  );
}
