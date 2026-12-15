import Image from "next/image";
import type { ClientProfile } from "@/lib/clients";
import { cn } from "@/lib/utils";

interface ClientLogoProps {
  client: ClientProfile;
  variant?: "strip" | "card";
  className?: string;
}

/**
 * Renders each client's supplied logo (or clean text wordmark when no logo
 * has been supplied yet). In strip mode logos appear muted grayscale and
 * smoothly reveal full colour on parent hover/focus.
 */
export function ClientLogo({
  client,
  variant = "card",
  className,
}: ClientLogoProps) {
  const isStrip = variant === "strip";
  const tileBg = client.logo?.tileBackground;

  if (!client.logo) {
    return (
      <div
        className={cn(
          "flex flex-col items-center justify-center rounded-lg border border-border-soft bg-mist/70 px-3 text-center transition-colors",
          isStrip
            ? "h-16 w-full text-muted-ink group-hover:border-blue/40 group-hover:bg-white group-hover:text-navy group-focus-visible:border-blue/40 group-focus-visible:bg-white group-focus-visible:text-navy"
            : "h-16 w-auto min-w-28 bg-mist text-navy",
          className
        )}
      >
        <span className="font-heading text-base font-bold leading-none tracking-tight">
          {client.shortWordmark?.primary ?? client.name}
        </span>
        {client.shortWordmark?.secondary && (
          <>
            {" "}
            <span className="mt-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-blue-strong">
              {client.shortWordmark.secondary}
            </span>
          </>
        )}
      </div>
    );
  }

  return (
    <div
      className={cn(
        "flex items-center justify-center gap-2.5 overflow-hidden rounded-lg transition-all duration-200",
        isStrip ? "h-16 w-full px-3 py-2" : "h-16 w-fit max-w-full px-3 py-2",
        tileBg ? "shadow-xs" : "border border-border-soft/80 bg-white",
        isStrip &&
          "grayscale opacity-80 group-hover:grayscale-0 group-hover:opacity-100 group-focus-visible:grayscale-0 group-focus-visible:opacity-100",
        className
      )}
      style={tileBg ? { backgroundColor: tileBg } : undefined}
    >
      <Image
        src={client.logo.src}
        alt={client.logo.alt}
        width={client.logo.width}
        height={client.logo.height}
        className={cn(
          "h-full w-auto max-w-full object-contain",
          client.logo.circular && "rounded-full",
          client.logo.iconOnly && "h-11 w-11 shrink-0"
        )}
      />
      {client.logo.iconOnly && isStrip && (
        <span className="text-left font-heading text-xs font-semibold leading-tight text-navy">
          {client.name}
        </span>
      )}
    </div>
  );
}
