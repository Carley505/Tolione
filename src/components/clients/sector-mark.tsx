import {
  Droplets,
  Globe2,
  HeartHandshake,
  Leaf,
  ShoppingBasket,
  Users,
  Utensils,
} from "lucide-react";
import type { SectorIconKey } from "@/lib/clients";
import { cn } from "@/lib/utils";

const SECTOR_ICONS: Record<SectorIconKey, typeof Utensils> = {
  food: Utensils,
  advocacy: HeartHandshake,
  community: Globe2,
  pantry: ShoppingBasket,
  youth: Users,
  water: Droplets,
  climate: Leaf,
};

interface SectorMarkProps {
  iconKey: SectorIconKey;
  label?: string;
  variant?: "strip" | "card";
  className?: string;
}

export function SectorMark({
  iconKey,
  label,
  variant = "card",
  className,
}: SectorMarkProps) {
  const Icon = SECTOR_ICONS[iconKey];

  if (variant === "strip") {
    return (
      <div
        className={cn(
          "flex h-full min-h-[5.25rem] w-full flex-col items-center justify-center gap-2 rounded-lg border border-border-soft bg-mist/60 px-3 py-3 text-center transition-colors group-hover:border-blue/40 group-hover:bg-white group-focus-visible:border-blue/40 group-focus-visible:bg-white",
          className
        )}
      >
        <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-white text-blue-strong shadow-xs ring-1 ring-border-soft transition-colors group-hover:bg-blue/10">
          <Icon className="h-4.5 w-4.5" aria-hidden="true" />
        </span>
        {label && (
          <span className="font-heading text-xs font-semibold leading-tight text-navy sm:text-[13px]">
            {label}
          </span>
        )}
      </div>
    );
  }

  return (
    <div
      className={cn(
        "flex h-12 w-12 items-center justify-center rounded-xl bg-blue/10 text-blue-strong",
        className
      )}
    >
      <Icon className="h-5 w-5" aria-hidden="true" />
    </div>
  );
}
