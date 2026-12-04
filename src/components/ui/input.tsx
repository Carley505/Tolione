import * as React from "react";
import { cn } from "@/lib/utils";

export type InputProps = React.InputHTMLAttributes<HTMLInputElement>;

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type = "text", ...props }, ref) => (
    <input
      ref={ref}
      type={type}
      className={cn(
        "flex h-11 w-full rounded-lg border border-border-soft bg-white px-3.5 py-2 text-sm text-ink placeholder:text-slate-400 transition-colors focus-visible:border-blue-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-strong/25 disabled:cursor-not-allowed disabled:opacity-50 aria-[invalid=true]:border-red-600 aria-[invalid=true]:focus-visible:ring-red-600/20",
        className
      )}
      {...props}
    />
  )
);
Input.displayName = "Input";
