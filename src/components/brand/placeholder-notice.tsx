import { shouldShowPlaceholders } from "@/lib/site-config";
import { cn } from "@/lib/utils";

interface PlaceholderNoticeProps {
  label: string;
  description: string;
  className?: string;
}

/**
 * Displays visibly marked placeholders in development/preview and hides empty
 * unconfirmed sections in production (Brief §0).
 */
export function PlaceholderNotice({
  label,
  description,
  className,
}: PlaceholderNoticeProps) {
  if (!shouldShowPlaceholders()) {
    return null;
  }

  return (
    <div
      data-placeholder-notice="true"
      className={cn(
        "rounded-xl border border-dashed border-blue/40 bg-mist px-5 py-4 text-sm text-ink",
        className
      )}
    >
      <p className="font-heading font-semibold text-navy">{label}</p>
      <p className="mt-1 text-muted-ink">{description}</p>
    </div>
  );
}
