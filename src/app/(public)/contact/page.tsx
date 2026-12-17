import type { Metadata } from "next";
import { CalendarClock, CheckCircle2, Globe2, Mail, MessageCircle, Phone } from "lucide-react";
import { MotifBackdrop } from "@/components/brand/motif";
import { PlaceholderNotice } from "@/components/brand/placeholder-notice";
import { DiscoveryCallForm } from "@/components/forms/discovery-call-form";
import {
  HERO_BADGE_STYLE,
  HeroBackdrop,
} from "@/components/sections/hero-backdrop";
import { JsonLd } from "@/components/seo/json-ld";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { buildBreadcrumbJsonLd, buildPageMetadata } from "@/lib/seo";
import { CONFIRMED_CONTACT } from "@/lib/site-config";

export const metadata: Metadata = buildPageMetadata({
  title: "Contact",
  description:
    "Request a discovery call with Tolione GS to discuss nonprofit bookkeeping, grant support, or management consulting.",
  path: "/contact",
});

export default function ContactPage() {
  const hasAnyContact =
    Boolean(CONFIRMED_CONTACT.email) ||
    Boolean(CONFIRMED_CONTACT.phone) ||
    Boolean(CONFIRMED_CONTACT.officeLocation);

  return (
    <>
      <JsonLd
        data={buildBreadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Contact", path: "/contact" },
        ])}
      />
      <section className="relative overflow-hidden bg-midnight py-16 text-white sm:py-24">
        <HeroBackdrop
          src="/images/hero-contact.webp"
          motifs={
            <MotifBackdrop
              tone="dark"
              variant="motif-1"
              className="absolute -right-16 -top-16 h-72 w-72"
            />
          }
        />
        <div className="relative z-10 mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <Badge
            variant="dark"
            className="eyebrow-label backdrop-blur-xs"
            style={HERO_BADGE_STYLE}
          >
            Contact
          </Badge>
          <h1 className="mt-5 max-w-3xl font-heading text-4xl font-bold tracking-tight text-white sm:text-5xl">
            Let&apos;s talk about your back office
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-relaxed text-slate-200 sm:text-lg">
            In a free 30-minute call, we will learn how your organisation works,
            where finance and grants are slowing you down, and what support
            would help most. You will receive a custom proposal afterwards,
            with no obligation.
          </p>
        </div>
      </section>

      <section className="bg-mist py-16 sm:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-10 lg:grid-cols-12 lg:items-start">
            <Card className="p-6 sm:p-8 lg:col-span-8">
              <h2 className="font-heading text-2xl font-bold text-navy">
                Prefer to write to us?
              </h2>
              <p className="mt-2 text-sm text-muted-ink">
                Share a brief overview below. Fields marked with{" "}
                <span className="text-blue-strong">*</span> are required.
              </p>
              <div className="mt-6">
                <DiscoveryCallForm />
              </div>
            </Card>

            <aside className="space-y-6 lg:col-span-4">
              <Card>
                <CardHeader>
                  <div className="flex items-center gap-2 text-blue-strong">
                    <CalendarClock className="h-5 w-5" aria-hidden="true" />
                    <CardTitle className="text-lg">
                      What to expect on the call
                    </CardTitle>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3 text-sm text-muted-ink">
                  {[
                    "An honest review of your bookkeeping, grant readiness, and upcoming reporting dates.",
                    "Early identification of eligibility, documentation, or compliance gaps.",
                    "A clear recommendation on whether monthly retainer, project, or hourly support fits best.",
                  ].map((item) => (
                    <div key={item} className="flex items-start gap-2.5 text-ink">
                      <CheckCircle2
                        className="mt-0.5 h-4 w-4 shrink-0 text-blue"
                        aria-hidden="true"
                      />
                      <span>{item}</span>
                    </div>
                  ))}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <div className="flex items-center gap-2 text-blue-strong">
                    <Globe2 className="h-5 w-5" aria-hidden="true" />
                    <CardTitle className="text-lg">Service regions</CardTitle>
                  </div>
                </CardHeader>
                <CardContent className="space-y-2 text-sm text-muted-ink">
                  <p>
                    Remote delivery across the United States, Canada, and Kenya
                    (USD, CAD, and KES contexts).
                  </p>
                  {hasAnyContact ? (
                    <ul className="space-y-2.5 pt-3 text-ink">
                      {CONFIRMED_CONTACT.email && (
                        <li className="flex items-center gap-2.5">
                          <Mail
                            className="h-4 w-4 shrink-0 text-blue-strong"
                            aria-hidden="true"
                          />
                          <a
                            href={`mailto:${CONFIRMED_CONTACT.email}`}
                            className="break-all font-medium text-blue-strong hover:text-navy hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-strong rounded"
                          >
                            {CONFIRMED_CONTACT.email}
                          </a>
                        </li>
                      )}
                      {CONFIRMED_CONTACT.phone && (
                        <li className="flex items-center gap-2.5">
                          <Phone
                            className="h-4 w-4 shrink-0 text-blue-strong"
                            aria-hidden="true"
                          />
                          <a
                            href={`tel:${CONFIRMED_CONTACT.phone.replace(/\s+/g, "")}`}
                            className="font-medium text-blue-strong hover:text-navy hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-strong rounded"
                          >
                            {CONFIRMED_CONTACT.phone}
                          </a>
                        </li>
                      )}
                      {CONFIRMED_CONTACT.whatsappHref && (
                        <li className="flex items-center gap-2.5">
                          <MessageCircle
                            className="h-4 w-4 shrink-0 text-blue-strong"
                            aria-hidden="true"
                          />
                          <a
                            href={CONFIRMED_CONTACT.whatsappHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="font-medium text-blue-strong hover:text-navy hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-strong rounded"
                          >
                            Chat on WhatsApp
                          </a>
                        </li>
                      )}
                      {CONFIRMED_CONTACT.officeLocation && (
                        <li>Office: {CONFIRMED_CONTACT.officeLocation}</li>
                      )}
                    </ul>
                  ) : (
                    <div className="pt-2">
                      <PlaceholderNotice
                        label="[ADD DIRECT CONTACT INFO]"
                        description="Direct email, phone, and office address will appear here once confirmed by the owner."
                      />
                    </div>
                  )}
                  <div className="pt-3">
                    <PlaceholderNotice
                      label="[EMBED BOOKING CALENDAR]"
                      description="Supply a Cal.com or Calendly scheduling link (and allowlist its origin in next.config.ts CSP frame-src) to embed self-service time-zone booking here."
                    />
                  </div>
                </CardContent>
              </Card>
            </aside>
          </div>
        </div>
      </section>
    </>
  );
}
