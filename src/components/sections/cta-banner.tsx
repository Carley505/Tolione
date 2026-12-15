import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { MotifBackdrop, type MotifVariant } from "@/components/brand/motif";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface CtaBannerProps {
  eyebrow?: string;
  title: string;
  description: string;
  primaryLabel?: string;
  primaryHref?: string;
  secondaryLabel?: string;
  secondaryHref?: string;
  motifVariant?: MotifVariant;
}

export function CtaBanner({
  eyebrow = "Ready to simplify your back office",
  title,
  description,
  primaryLabel = "Book a discovery call",
  primaryHref = "/contact",
  secondaryLabel = "Explore services",
  secondaryHref = "/services",
  motifVariant = "motif-4",
}: CtaBannerProps) {
  return (
    <section className="relative overflow-hidden bg-midnight py-16 text-white sm:py-20">
      <MotifBackdrop
        tone="dark"
        variant={motifVariant}
        className="absolute -right-12 -top-12 h-72 w-72 opacity-85"
      />
      <div className="relative mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-8 lg:flex-row lg:items-center">
          <div className="max-w-2xl">
            <p className="eyebrow-label text-cyan">{eyebrow}</p>
            <h2 className="mt-3 font-heading text-3xl font-bold tracking-tight text-white sm:text-4xl">
              {title}
            </h2>
            <p className="mt-4 text-base leading-relaxed text-slate-300 sm:text-lg">
              {description}
            </p>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <Link
              href={primaryHref}
              className={cn(
                buttonVariants({ variant: "primary-on-dark", size: "lg" })
              )}
            >
              {primaryLabel}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link
              href={secondaryHref}
              className={cn(
                buttonVariants({ variant: "secondary-on-dark", size: "lg" })
              )}
            >
              {secondaryLabel}
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
