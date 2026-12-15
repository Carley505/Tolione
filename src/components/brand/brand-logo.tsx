import Image from "next/image";
import { cn } from "@/lib/utils";

interface BrandLogoProps {
  surface?: "light" | "dark";
  variant?: "image" | "vector";
  className?: string;
  priority?: boolean;
}

/**
 * Exact geometric recreation of the Tolione GS circle/semicircle mark and
 * vertical divider bar on a transparent canvas with zero outer padding.
 */
function TolioneVectorMark({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 256 204"
      fill="none"
      className={cn("h-9 w-auto shrink-0 sm:h-10", className)}
    >
      {/* Left column: two stacked circles */}
      <circle cx="50.5" cy="50.5" r="49.5" fill="currentColor" />
      <circle cx="50.5" cy="153.5" r="49.5" fill="currentColor" />

      {/* Right column: top downward semicircle, middle circle, bottom upward semicircle */}
      <path d="M110.5 1 H209.5 A49.5 49.5 0 0 1 110.5 1 Z" fill="currentColor" />
      <circle cx="160" cy="102" r="49.5" fill="currentColor" />
      <path d="M110.5 203 A49.5 49.5 0 0 1 209.5 203 Z" fill="currentColor" />

      {/* Crisp vertical divider bar */}
      <rect x="248" y="1" width="8" height="202" fill="currentColor" />
    </svg>
  );
}

/**
 * Renders the Tolione GS horizontal logo.
 * - `variant="image"` (default): renders the supplied navy-on-white JPEG asset
 *   for the footer, portal, and print views (wrapped in a clean white badge on dark surfaces).
 * - `variant="vector"`: renders a transparent, zero-padding vector mark paired
 *   with crisp live typography for seamless placement on the top navigation bar.
 */
export function BrandLogo({
  surface = "light",
  variant = "image",
  className,
  priority = false,
}: BrandLogoProps) {
  if (variant === "vector") {
    const isDark = surface === "dark";
    return (
      <span
        className={cn(
          "inline-flex shrink-0 items-center gap-2.5 select-none sm:gap-3",
          isDark ? "text-white" : "text-navy",
          className
        )}
      >
        <TolioneVectorMark />
        <span className="flex flex-col justify-center leading-none">
          <span className="font-heading text-[1.18rem] font-extrabold tracking-[-0.015em] sm:text-[1.32rem]">
            TOLIONE GS
          </span>
          {" "}
          <span className="mt-1 flex items-center gap-[5px] font-heading text-[0.515rem] font-medium uppercase tracking-[0.115em] sm:mt-1.5 sm:text-[0.575rem]">
            <span>Innovate</span>
            {" "}
            <span
              aria-hidden="true"
              className="h-[4px] w-[4px] shrink-0 rounded-full bg-blue sm:h-[4.5px] sm:w-[4.5px]"
            />
            {" "}
            <span>Deliver</span>
            {" "}
            <span
              aria-hidden="true"
              className="h-[4px] w-[4px] shrink-0 rounded-full bg-blue sm:h-[4.5px] sm:w-[4.5px]"
            />
            {" "}
            <span>Grow</span>
          </span>
        </span>
      </span>
    );
  }

  return (
    <span
      className={cn(
        "inline-flex items-center shrink-0",
        surface === "dark" && "rounded-lg bg-white px-3 py-1.5 shadow-sm",
        className
      )}
    >
      <Image
        src="/brand/tolione-logo-navy.jpg"
        alt="Tolione GS — Innovate, Deliver, Grow"
        width={180}
        height={60}
        priority={priority}
        className="h-9 w-auto object-contain sm:h-10"
      />
    </span>
  );
}
