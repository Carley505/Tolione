import type { ReactNode } from "react";
import Image from "next/image";
import { cn } from "@/lib/utils";

export const SHOW_HERO_BLUE_OVERLAY = true;
export const SHOW_HERO_MOTIFS = false;

export const HERO_GRADIENT_OVERLAY =
  "linear-gradient(180deg, rgba(2,12,48,0.28) 0%, rgba(0,27,77,0.62) 28%, rgba(0,27,77,0.78) 52%, rgba(2,12,48,0.92) 78%, rgba(2,12,48,0.97) 100%)";

export const HERO_GRADIENT_OVERLAY_MOBILE =
  "linear-gradient(180deg, rgba(2,12,48,0.34) 0%, rgba(0,27,77,0.72) 26%, rgba(0,27,77,0.86) 52%, rgba(2,12,48,0.95) 78%, rgba(2,12,48,0.98) 100%)";

export const HERO_BADGE_STYLE = {
  backgroundColor: "rgba(2, 12, 48, 0.72)",
} as const;

interface HeroBackdropProps {
  src: string;
  imageClassName?: string;
  motifs?: ReactNode;
}

export function HeroBackdrop({
  src,
  imageClassName,
  motifs,
}: HeroBackdropProps) {
  return (
    <>
      <Image
        src={src}
        alt=""
        fill
        preload
        sizes="100vw"
        className={cn(
          "pointer-events-none select-none object-cover object-center",
          imageClassName
        )}
      />
      {SHOW_HERO_BLUE_OVERLAY && (
        <>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 sm:hidden"
            style={{ background: HERO_GRADIENT_OVERLAY_MOBILE }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 hidden sm:block"
            style={{ background: HERO_GRADIENT_OVERLAY }}
          />
        </>
      )}
      {SHOW_HERO_MOTIFS && motifs}
    </>
  );
}
