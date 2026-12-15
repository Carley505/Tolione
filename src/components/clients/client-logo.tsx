import Image from "next/image";
import type { ClientProfile } from "@/lib/clients";
import { cn } from "@/lib/utils";

interface ClientLogoProps {
  client: ClientProfile;
  variant?: "strip" | "card";
  className?: string;
}

/**
 * Renders each client's supplied logo in full brand colour (or a crisp
 * typographic wordmark when no logo file has been supplied yet).
 * In strip mode the artwork sits in a full-width card header band so light
 * and dark-background logos feel equally balanced on both mobile and desktop.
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
          "flex flex-col items-center justify-center text-center transition-colors",
          isStrip
            ? "h-24 w-full bg-gradient-to-br from-midnight via-navy to-[#082567] px-4 text-white"
            : "h-16 w-auto min-w-28 rounded-lg border border-border-soft bg-mist px-3 text-navy",
          className
        )}
      >
        <span
          className={cn(
            "font-heading font-bold leading-none tracking-tight",
            isStrip ? "text-2xl text-white" : "text-base text-navy"
          )}
        >
          {client.shortWordmark?.primary ?? client.name}
        </span>
        {client.shortWordmark?.secondary && (
          <>
            {" "}
            <span
              className={cn(
                "mt-1.5 text-[10px] font-semibold uppercase tracking-[0.2em]",
                isStrip ? "text-cyan" : "text-blue-strong"
              )}
            >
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
        "flex items-center justify-center overflow-hidden",
        isStrip
          ? "h-24 w-full px-4 py-3"
          : "h-16 w-fit max-w-full rounded-lg px-3 py-2",
        tileBg ? (isStrip ? "" : "shadow-xs") : isStrip ? "bg-white" : "border border-border-soft/80 bg-white",
        className
      )}
      style={tileBg ? { backgroundColor: tileBg } : undefined}
    >
      <Image
        src={client.logo.src}
        alt={isStrip ? "" : client.logo.alt}
        width={client.logo.width}
        height={client.logo.height}
        className={cn(
          "h-full w-auto max-w-full object-contain transition-transform duration-200",
          isStrip && "group-hover:scale-[1.04] group-focus-visible:scale-[1.04]",
          client.logo.circular && "rounded-full",
          client.logo.iconOnly && (isStrip ? "h-16 w-16" : "h-11 w-11 shrink-0")
        )}
      />
    </div>
  );
}
