import type { Metadata } from "next";
import Link from "next/link";
import type * as React from "react";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { BrandLogo } from "@/components/brand/brand-logo";
import { Badge } from "@/components/ui/badge";

export const metadata: Metadata = {
  title: {
    default: "Portal",
    template: "%s | Tolione GS Portal",
  },
  robots: {
    index: false,
    follow: false,
  },
};

export default function PortalLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <div className="flex min-h-full flex-col bg-mist/45 text-ink print:bg-white">
      <header className="border-b border-border-soft bg-white print:hidden">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <Link
              href="/portal"
              prefetch={false}
              className="rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-strong focus-visible:ring-offset-2"
              aria-label="Tolione GS Portal home"
            >
              <BrandLogo surface="light" priority />
            </Link>
            <Badge variant="blue" className="hidden gap-1.5 sm:inline-flex">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Invite-Only Portal
            </Badge>
          </div>

          <Link
            href="/"
            prefetch={false}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-navy transition-colors hover:bg-mist focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-strong focus-visible:ring-offset-2"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Public website
          </Link>
        </div>
      </header>

      <main id="main-content" className="flex-1">
        {children}
      </main>

      <footer className="border-t border-border-soft bg-white print:hidden">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-5 text-xs text-muted-ink sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <p>
            Tolione GS Portal — Private client, contractor, and delivery workspace.
          </p>
          <div className="flex flex-wrap items-center gap-4">
            <Link
              href="/privacy"
              prefetch={false}
              className="inline-flex min-h-9 items-center underline-offset-4 hover:text-navy hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-strong rounded"
            >
              Privacy Policy
            </Link>
            <Link
              href="/terms"
              prefetch={false}
              className="inline-flex min-h-9 items-center underline-offset-4 hover:text-navy hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-strong rounded"
            >
              Terms of Use
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
