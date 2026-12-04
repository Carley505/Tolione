import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold tracking-wide",
  {
    variants: {
      variant: {
        mist: "bg-mist text-navy border border-border-soft",
        blue: "bg-blue/10 text-blue-strong",
        dark: "bg-white/10 text-cyan border border-cyan/30",
        draft: "bg-amber-50 text-amber-900 border border-amber-300",
      },
    },
    defaultVariants: {
      variant: "mist",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}
