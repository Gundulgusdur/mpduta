import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium leading-none",
  {
    variants: {
      variant: {
        default: "bg-shopee text-white",
        coral: "bg-red-600 text-white",
        muted: "bg-neutral-100 text-neutral-500",
        warning: "bg-amber-100 text-amber-800",
        danger: "bg-red-100 text-red-700",
        success: "bg-emerald-50 text-emerald-700",
        info: "bg-sky-50 text-sky-700",
        outline: "border border-neutral-300 text-neutral-600",
      },
    },
    defaultVariants: { variant: "default" },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
