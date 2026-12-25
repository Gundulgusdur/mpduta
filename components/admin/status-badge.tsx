import { Badge } from "@/components/ui/badge";
import { ORDER_STATUS_LABEL } from "@/lib/format";

type Variant = "default" | "muted" | "warning" | "danger" | "success" | "outline" | "info";

const VARIANT: Record<string, Variant> = {
  PENDING_PAYMENT: "warning",
  AWAITING_DESIGN: "info",
  IN_PRODUCTION: "default",
  SHIPPED: "outline",
  DELIVERED: "outline",
  COMPLETED: "success",
  CANCELLED: "muted",
  REFUNDED: "danger",
};

export function OrderStatusBadge({ status }: { status: string }) {
  return (
    <Badge variant={VARIANT[status] ?? "muted"}>{ORDER_STATUS_LABEL[status] ?? status}</Badge>
  );
}
