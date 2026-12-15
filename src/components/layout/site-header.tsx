"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import { BrandLogo } from "@/components/brand/brand-logo";
import { buttonVariants } from "@/components/ui/button";
import { NAV_LINKS } from "@/lib/site-config";
import { cn } from "@/lib/utils";

function isRouteActive(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function SiteHeader() {
  const pathname = usePathname();
  const [openForPath, setOpenForPath] = React.useState<string | null>(null);
  const mobileOpen = openForPath === pathname;

  const closeMenu = React.useCallback(() => setOpenForPath(null), []);
  const toggleMenu = React.useCallback(
    () => setOpenForPath((prev) => (prev === pathname ? null : pathname)),
    [pathname]
  );

  React.useEffect(() => {
    if (!mobileOpen) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpenForPath(null);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileOpen]);

  return (
    <header className="sticky top-0 z-40 border-b border-border-soft bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/90">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
        <Link
          href="/"
          className="rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-strong focus-visible:ring-offset-2"
        >
          <BrandLogo surface="light" variant="vector" priority />
          <span className="sr-only"> home</span>
        </Link>

        <nav
          aria-label="Primary navigation"
          className="hidden items-center gap-0.5 lg:flex xl:gap-1"
        >
          {NAV_LINKS.map((item) => {
            const active = isRouteActive(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "whitespace-nowrap rounded-lg px-2.5 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-strong focus-visible:ring-offset-2 xl:px-3",
                  active
                    ? "bg-mist font-semibold text-blue-strong"
                    : "text-ink hover:bg-mist hover:text-navy"
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex shrink-0 items-center gap-2">
          <Link
            href="/contact"
            className={cn(
              buttonVariants({ variant: "primary", size: "sm" }),
              "hidden whitespace-nowrap sm:inline-flex"
            )}
          >
            Book a discovery call
          </Link>

          <button
            type="button"
            aria-expanded={mobileOpen}
            aria-controls="mobile-nav-drawer"
            aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
            onClick={toggleMenu}
            className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-border-soft text-navy hover:bg-mist focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-strong lg:hidden"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div
          id="mobile-nav-drawer"
          className="border-t border-border-soft bg-white px-4 pb-5 pt-3 shadow-lg lg:hidden"
        >
          <nav aria-label="Mobile navigation" className="flex flex-col gap-1">
            {NAV_LINKS.map((item) => {
              const active = isRouteActive(pathname, item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  onClick={closeMenu}
                  className={cn(
                    "flex min-h-11 items-center rounded-lg px-3.5 py-2 text-base font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-strong",
                    active
                      ? "bg-mist font-semibold text-blue-strong"
                      : "text-ink hover:bg-mist hover:text-navy"
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
            <Link
              href="/contact"
              onClick={closeMenu}
              className={cn(
                buttonVariants({ variant: "primary", size: "default" }),
                "mt-3 w-full"
              )}
            >
              Book a discovery call
            </Link>
          </nav>
        </div>
      )}
    </header>
  );
}
