"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

interface AnimatedCounterProps {
  /** Formatted final display value, e.g. "7", "100+", "1,000+". */
  value: string;
  className?: string;
}

function parseMetricValue(value: string): {
  prefix: string;
  target: number;
  suffix: string;
  hasCommas: boolean;
} | null {
  const match = value.match(/^([^0-9]*)([0-9][0-9,]*)(.*)$/);
  if (!match) return null;

  const [, prefix, numericPart, suffix] = match;
  const target = Number(numericPart.replaceAll(",", ""));
  if (!Number.isFinite(target) || target <= 0) return null;

  return {
    prefix,
    target,
    suffix,
    hasCommas: numericPart.includes(","),
  };
}

function formatMetricNumber(num: number, hasCommas: boolean): string {
  return hasCommas ? num.toLocaleString("en-US") : String(num);
}

/**
 * Calm, magnitude-aware duration (under ~1.15s) so small figures stay snappy
 * and larger figures still feel smooth without delaying readability.
 */
function getDurationMs(target: number): number {
  if (target <= 5) return 520;
  if (target <= 15) return 720;
  if (target <= 150) return 960;
  return 1150;
}

/**
 * Zero-dependency scroll-triggered count-up number.
 * - Renders the real final value during SSR so LCP, SEO, and no-JS stay intact.
 * - Uses an invisible sizing spacer so width/height never shift during animation.
 * - Respects `prefers-reduced-motion: reduce` and exposes only the final text
 *   to screen readers.
 */
export function AnimatedCounter({ value, className }: AnimatedCounterProps) {
  const parsed = React.useMemo(() => parseMetricValue(value), [value]);
  const containerRef = React.useRef<HTMLSpanElement | null>(null);
  const hasAnimatedRef = React.useRef(false);
  const [displayValue, setDisplayValue] = React.useState(value);

  React.useEffect(() => {
    if (!parsed || hasAnimatedRef.current) return;
    const node = containerRef.current;
    if (!node) return;

    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReducedMotion || typeof IntersectionObserver === "undefined") {
      return;
    }

    let frameId: number | null = null;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        observer.disconnect();
        if (hasAnimatedRef.current) return;
        hasAnimatedRef.current = true;

        const duration = getDurationMs(parsed.target);
        const start = performance.now();

        const tick = (now: number) => {
          const progress = Math.min((now - start) / duration, 1);
          const eased = 1 - Math.pow(1 - progress, 3);
          const current = Math.round(eased * parsed.target);
          setDisplayValue(
            `${parsed.prefix}${formatMetricNumber(current, parsed.hasCommas)}${parsed.suffix}`
          );

          if (progress < 1) {
            frameId = window.requestAnimationFrame(tick);
          } else {
            setDisplayValue(value);
          }
        };

        frameId = window.requestAnimationFrame(tick);
      },
      { threshold: 0.25, rootMargin: "0px 0px -20% 0px" }
    );

    observer.observe(node);

    return () => {
      observer.disconnect();
      if (frameId !== null) {
        window.cancelAnimationFrame(frameId);
      }
    };
  }, [parsed, value]);

  if (!parsed) {
    return <span className={className}>{value}</span>;
  }

  return (
    <span ref={containerRef} className={cn("inline-grid tabular-nums", className)}>
      <span className="sr-only">{value}</span>
      <span aria-hidden="true" className="invisible col-start-1 row-start-1">
        {value}
      </span>
      <span aria-hidden="true" className="col-start-1 row-start-1">
        {displayValue}
      </span>
    </span>
  );
}
