import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium",
  {
    variants: {
      variant: {
        default: "border-[#0F5E59]/25 bg-[#EBF4F3] text-[#0F5E59]",
        neutral: "border-[#E4DFD5] bg-[#F3EFE8] text-[#44403C]",
        govt: "border-[#B45309]/25 bg-[#FEF3C7]/60 text-[#92400E]",
        higher: "border-[#4338CA]/20 bg-[#EEF2FF] text-[#3730A3]",
        creative: "border-[#9D174D]/20 bg-[#FDF2F8] text-[#831843]",
      },
    },
    defaultVariants: {
      variant: "neutral",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <div className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}

export { Badge, badgeVariants };
