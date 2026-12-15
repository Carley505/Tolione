import Link from "next/link";
import { BrandLogo } from "@/components/brand/brand-logo";
import { PlaceholderNotice } from "@/components/brand/placeholder-notice";
import { FooterYear } from "@/components/layout/footer-year";
import {
  CONFIRMED_CONTACT,
  LEGAL_LINKS,
  NAV_LINKS,
  SITE_LEGAL_NAME,
  SITE_NAME,
  SITE_TAGLINE,
} from "@/lib/site-config";

export function SiteFooter() {
  const hasAnyContact =
    Boolean(CONFIRMED_CONTACT.email) ||
    Boolean(CONFIRMED_CONTACT.phone) ||
    Boolean(CONFIRMED_CONTACT.officeLocation);

  return (
    <footer className="bg-midnight text-white">
      <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-4 lg:col-span-2">
            <Link
              href="/"
              className="inline-block rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan"
            >
              <BrandLogo surface="dark" />
            </Link>
            <p className="max-w-md text-sm leading-relaxed text-slate-300">
              {SITE_LEGAL_NAME} provides bookkeeping, grants, and management
              support to nonprofits and growing businesses, delivered remotely
              across North America and East Africa.
            </p>
            <p className="eyebrow-label text-cyan">{SITE_TAGLINE}</p>
          </div>

          <div>
            <h2 className="font-heading text-sm font-semibold uppercase tracking-wider text-white">
              Explore
            </h2>
            <ul className="mt-4 space-y-2.5 text-sm text-slate-300">
              {NAV_LINKS.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="inline-flex min-h-8 items-center transition-colors hover:text-cyan focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan rounded"
                  >
                    {item.footerLabel}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h2 className="font-heading text-sm font-semibold uppercase tracking-wider text-white">
              Connect &amp; Legal
            </h2>
            <ul className="mt-4 space-y-2.5 text-sm text-slate-300">
              <li>
                <Link
                  href="/contact"
                  className="inline-flex min-h-8 items-center font-medium text-cyan hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan rounded"
                >
                  Request a discovery call
                </Link>
              </li>
              <li>
                <Link
                  href="/portal/login"
                  prefetch={false}
                  className="inline-flex min-h-8 items-center transition-colors hover:text-cyan focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan rounded"
                >
                  Portal sign in
                </Link>
              </li>
              {CONFIRMED_CONTACT.email && (
                <li>
                  <a
                    href={`mailto:${CONFIRMED_CONTACT.email}`}
                    className="inline-flex min-h-8 items-center break-all transition-colors hover:text-cyan focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan rounded"
                  >
                    {CONFIRMED_CONTACT.email}
                  </a>
                </li>
              )}
              {CONFIRMED_CONTACT.phone && (
                <li className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <a
                    href={`tel:${CONFIRMED_CONTACT.phone.replace(/\s+/g, "")}`}
                    className="inline-flex min-h-8 items-center transition-colors hover:text-cyan focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan rounded"
                  >
                    {CONFIRMED_CONTACT.phone}
                  </a>
                  {CONFIRMED_CONTACT.whatsappHref && (
                    <>
                      <span aria-hidden="true" className="text-slate-500">
                        &middot;
                      </span>
                      <a
                        href={CONFIRMED_CONTACT.whatsappHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-8 items-center text-cyan hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan rounded"
                      >
                        WhatsApp
                      </a>
                    </>
                  )}
                </li>
              )}
              {CONFIRMED_CONTACT.officeLocation && (
                <li>Location: {CONFIRMED_CONTACT.officeLocation}</li>
              )}
              {LEGAL_LINKS.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="inline-flex min-h-8 items-center transition-colors hover:text-cyan focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan rounded"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
            {!hasAnyContact && (
              <div className="mt-4">
                <PlaceholderNotice
                  label="[ADD CONTACT DETAILS]"
                  description="Confirm email, phone, and office/mailing address before production launch."
                  className="border-cyan/35 bg-white/5 text-slate-200 [&>p:first-child]:text-cyan [&>p:last-child]:text-slate-300"
                />
              </div>
            )}
          </div>
        </div>

        <div className="mt-12 flex flex-col gap-3 border-t border-white/15 pt-8 text-xs text-slate-400 sm:flex-row sm:items-center sm:justify-between">
          <p>
            &copy; <FooterYear /> {SITE_LEGAL_NAME} ({SITE_NAME}). All rights
            reserved.
          </p>
          <p>
            Remote service delivery across North America and East Africa.
          </p>
        </div>
      </div>
    </footer>
  );
}
