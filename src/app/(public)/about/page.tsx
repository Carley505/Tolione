import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Compass, Eye, ShieldCheck, Users } from "lucide-react";
import { MotifBackdrop } from "@/components/brand/motif";
import { PlaceholderNotice } from "@/components/brand/placeholder-notice";
import { CtaBanner } from "@/components/sections/cta-banner";
import {
  HERO_BADGE_STYLE,
  HeroBackdrop,
} from "@/components/sections/hero-backdrop";
import { SectionHeading } from "@/components/sections/section-heading";
import { JsonLd } from "@/components/seo/json-ld";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { buildBreadcrumbJsonLd, buildPageMetadata } from "@/lib/seo";
import {
  ACTIVE_TEAM_ROLES,
  CONFIRMED_TEAM,
  SITE_LEGAL_NAME,
  SITE_TAGLINE,
} from "@/lib/site-config";

export const metadata: Metadata = buildPageMetadata({
  title: "About",
  description:
    "Tolione GS mission, vision, values, and approach to strengthening nonprofits in North America and East Africa.",
  path: "/about",
});

const CORE_VALUES = [
  {
    title: "Accuracy",
    description:
      "Every figure ties back to a source document; every grant claim can be backed up.",
  },
  {
    title: "Honesty",
    description:
      "We flag eligibility risks and compliance gaps early, even when the news is unwelcome.",
  },
  {
    title: "Reliability",
    description:
      "Deadlines are met through planning and team cover, not heroics.",
  },
  {
    title: "Confidentiality",
    description:
      "Client data is protected by role-based access and clear rules.",
  },
  {
    title: "Growth",
    description:
      "Every team member is mentored, trained and given a path forward.",
  },
] as const;

export default function AboutPage() {
  return (
    <>
      <JsonLd
        data={buildBreadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "About", path: "/about" },
        ])}
      />
      <section className="relative overflow-hidden bg-midnight py-16 text-white sm:py-24">
        <HeroBackdrop
          src="/images/hero-about.webp"
          imageClassName="object-[70%_center] sm:object-right"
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
            About Tolione GS
          </Badge>
          <h1 className="mt-5 max-w-3xl font-heading text-4xl font-bold tracking-tight text-white sm:text-5xl">
            The back office behind mission-driven organisations
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-relaxed text-slate-200 sm:text-lg">
            Tolione GS brings bookkeeping, grant support, and practical
            management guidance together under one roof—building both client
            capacity and trained talent across North America and East Africa.
          </p>
          <p className="eyebrow-label mt-6 text-cyan">{SITE_TAGLINE}</p>
        </div>
      </section>

      {/* Our Story */}
      <section className="bg-white py-16 sm:py-20">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <SectionHeading
            eyebrow="Our Story"
            title="Built for the teams doing essential work with lean resources"
          />
          <div className="mt-6 space-y-4 text-base leading-relaxed text-ink">
            <p>
              {SITE_LEGAL_NAME} began with a simple observation: the
              organisations doing some of the most important work in their
              communities often have the least support behind them. Food
              pantries, youth programs, and water projects run on a few
              committed people who are also expected to keep the books, chase
              grant deadlines, and report to boards and funders.
            </p>
            <p>
              Tolione GS brings those pieces together under one roof, with
              bookkeeping, grants, and management support from a team that knows
              how nonprofits are funded and held accountable.
            </p>
          </div>
          <div className="mt-8 rounded-xl border border-border-soft bg-mist/70 px-5 py-4 text-sm text-muted-ink">
            <strong className="font-semibold text-navy">The firm:</strong>{" "}
            {SITE_LEGAL_NAME} is a registered company providing grants,
            bookkeeping, and management consultancy services, delivered remotely
            to clients in North America and East Africa.
          </div>
        </div>
      </section>

      {/* Mission & Vision */}
      <section className="bg-mist py-16 sm:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-8 lg:grid-cols-2">
            <Card className="h-full">
              <CardHeader>
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue/10 text-blue-strong">
                  <Compass className="h-5 w-5" aria-hidden="true" />
                </div>
                <p className="eyebrow-label pt-3 text-blue-strong">Mission</p>
                <CardTitle className="text-2xl">Why we exist</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-base leading-relaxed text-ink">
                  To give nonprofits and growing businesses accurate books,
                  stronger funding, and sound systems, so they can focus on the
                  people they serve.
                </p>
              </CardContent>
            </Card>

            <Card className="h-full">
              <CardHeader>
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue/10 text-blue-strong">
                  <Eye className="h-5 w-5" aria-hidden="true" />
                </div>
                <p className="eyebrow-label pt-3 text-blue-strong">Vision</p>
                <CardTitle className="text-2xl">Where we are building</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-base leading-relaxed text-ink">
                  Every community organisation, whatever its size, has the
                  financial and administrative backbone it needs to grow—supported
                  by a training ground for the next generation of African finance
                  and grants professionals.
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* Values */}
      <section className="bg-white py-16 sm:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <SectionHeading
            eyebrow="Our Values"
            title="Principles that shape how we deliver"
            description="Strong governance starts with clear standards—in how numbers are verified, how risks are surfaced, and how team members grow."
          />

          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {CORE_VALUES.map((value) => (
              <Card key={value.title} className="h-full">
                <CardHeader>
                  <div className="flex items-center gap-2 text-blue-strong">
                    <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                    <CardTitle>{value.title}</CardTitle>
                  </div>
                </CardHeader>
                <CardContent>
                  <p className="text-sm leading-relaxed text-muted-ink">
                    {value.description}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Team Section */}
      <section className="bg-mist py-16 sm:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <SectionHeading
            eyebrow="Our Team"
            title="The roles behind your back office"
            description="Every client deliverable moves through senior review standards, with named team bios added as our team grows."
          />

          <div className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {ACTIVE_TEAM_ROLES.map((profile) => (
              <Card key={profile.id} className="h-full">
                <CardHeader>
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue/10 text-blue-strong">
                    <Users className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <CardTitle className="pt-3 text-xl">{profile.role}</CardTitle>
                  {profile.credentials && (
                    <p className="text-xs font-semibold text-blue-strong">
                      {profile.credentials}
                    </p>
                  )}
                </CardHeader>
                <CardContent>
                  <p className="text-sm leading-relaxed text-muted-ink">
                    {profile.focus}
                  </p>
                </CardContent>
              </Card>
            ))}

            <Card className="flex h-full flex-col justify-between border-dashed border-blue/40 bg-white/80">
              <CardHeader>
                <CardTitle className="text-xl">Bookkeeping Associates</CardTitle>
                <p className="text-xs font-semibold text-blue-strong">
                  Growing roster
                </p>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-sm leading-relaxed text-muted-ink">
                  We expand our bookkeeping bench carefully with trained
                  professionals handling day-to-day coding and reconciliations
                  under senior review.
                </p>
                <Link
                  href="/careers"
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-strong hover:text-navy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-strong rounded"
                >
                  Explore careers &amp; training
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </CardContent>
            </Card>
          </div>

          {CONFIRMED_TEAM.length > 0 ? (
            <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {CONFIRMED_TEAM.map((member) => (
                <Card key={member.id}>
                  <CardHeader>
                    <CardTitle>{member.name}</CardTitle>
                    {member.role && (
                      <p className="text-sm font-medium text-blue-strong">
                        {member.role}
                      </p>
                    )}
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm leading-relaxed text-muted-ink">
                      {member.bio}
                    </p>
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : (
            <div className="mt-8">
              <PlaceholderNotice
                label="[ADD NAMED TEAM BIOS & PHOTOS]"
                description="Individual names, biographies, and verified portraits can be added to CONFIRMED_TEAM as the team grows. This notice stays hidden in production."
              />
            </div>
          )}
        </div>
      </section>

      <CtaBanner
        title="Looking for an honest partner in grants and finance?"
        description="Start a conversation with Tolione GS or learn how we mentor emerging finance and grants professionals."
        secondaryLabel="Careers & training"
        secondaryHref="/careers"
      />
    </>
  );
}
