import { cn } from "@/lib/utils";

interface MotifBackdropProps {
  className?: string;
  tone?: "dark" | "light";
}

/**
 * Subtle geometric circles and half-circles echoing the Tolione GS brand mark.
 * Used sparingly as decorative backdrops (`aria-hidden`).
 */
export function MotifBackdrop({
  className,
  tone = "dark",
}: MotifBackdropProps) {
  const primaryFill = tone === "dark" ? "#00B4FF" : "#007BEA";
  const secondaryFill = tone === "dark" ? "#007BEA" : "#001B4D";

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 360 360"
      fill="none"
      className={cn("pointer-events-none select-none", className)}
    >
      <circle
        cx="96"
        cy="96"
        r="64"
        fill={primaryFill}
        fillOpacity={tone === "dark" ? 0.14 : 0.08}
      />
      <circle
        cx="96"
        cy="236"
        r="64"
        fill={secondaryFill}
        fillOpacity={tone === "dark" ? 0.22 : 0.06}
      />
      <path
        d="M180 32 A64 64 0 0 0 308 32 Z"
        fill={primaryFill}
        fillOpacity={tone === "dark" ? 0.16 : 0.07}
      />
      <circle
        cx="244"
        cy="166"
        r="64"
        fill={primaryFill}
        fillOpacity={tone === "dark" ? 0.1 : 0.05}
      />
      <path
        d="M180 300 A64 64 0 0 1 308 300 Z"
        fill={secondaryFill}
        fillOpacity={tone === "dark" ? 0.2 : 0.06}
      />
    </svg>
  );
}

export function TaglineDots({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn("inline-flex items-center gap-2", className)}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-blue" />
    </span>
  );
}
