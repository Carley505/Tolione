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
 * has been supplied yet). In strip mode logos render crisp high-contrast
 * grayscale and reveal full colour on hover/focus, using tight padding so
 * every mark stays clearly legible inside compact cards.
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
            ? "h-[5.25rem] w-full text-navy group-hover:border-blue/40 group-hover:bg-white group-focus-visible:border-blue/40 group-focus-visible:bg-white"
            : "h-20 w-auto min-w-32 bg-mist text-navy",
          className
        )}
      >
        <span
          className={cn(
            "font-heading font-bold leading-none tracking-tight",
            isStrip ? "text-xl" : "text-lg"
          )}
        >
          {client.shortWordmark?.primary ?? client.name}
        </span>
        {client.shortWordmark?.secondary && (
          <>
            {" "}
            <span className="mt-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-blue-strong">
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
        "flex items-center justify-center gap-2 overflow-hidden rounded-lg transition-all duration-200",
        isStrip ? "h-[5.25rem] w-full px-2 py-1.5" : "h-20 w-fit max-w-full px-2.5 py-2",
        tileBg ? "shadow-xs" : "border border-border-soft/80 bg-white",
        isStrip &&
          "grayscale contrast-[1.12] group-hover:grayscale-0 group-hover:contrast-100 group-focus-visible:grayscale-0 group-focus-visible:contrast-100",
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
          client.logo.iconOnly && (isStrip ? "h-12 w-12 shrink-0" : "h-14 w-14 shrink-0")
        )}
      />
      {client.logo.iconOnly && isStrip && (
        <span className="text-left font-heading text-xs font-semibold leading-tight text-navy sm:text-[13px]">
          {client.name}
        </span>
      )}
    </div>
  );
}
