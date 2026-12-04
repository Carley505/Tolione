import Image from "next/image";
import { cn } from "@/lib/utils";

interface BrandLogoProps {
  surface?: "light" | "dark";
  className?: string;
  priority?: boolean;
}

/**
 * Renders the supplied Tolione GS horizontal logo at its natural 3:1 aspect ratio.
 * Until a white-on-dark SVG/PNG is supplied by the owner, dark surfaces wrap the
 * navy logo in a clean white badge rather than recolouring or altering the mark.
 */
export function BrandLogo({
  surface = "light",
  className,
  priority = false,
}: BrandLogoProps) {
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
