import type { Metadata } from "next";
import { Compass, Eye, ShieldCheck } from "lucide-react";
import { MotifBackdrop } from "@/components/brand/motif";
import { PlaceholderNotice } from "@/components/brand/placeholder-notice";
import { CtaBanner } from "@/components/sections/cta-banner";
import { SectionHeading } from "@/components/sections/section-heading";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CONFIRMED_TEAM, shouldShowPlaceholders } from "@/lib/site-config";

export const metadata: Metadata = {
  title: "About",
  description:
    "Tolione GS mission, vision, values, and approach to strengthening nonprofits in North America and East Africa.",
};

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
      <section className="relative overflow-hidden bg-midnight py-16 text-white sm:py-24">
        <MotifBackdrop tone="dark" className="absolute -right-24 -top-20 h-72 w-72" />
        <div className="relative mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <Badge variant="dark" className="eyebrow-label">
            About Tolione GS
          </Badge>
          <h1 className="mt-5 max-w-3xl font-heading text-4xl font-bold tracking-tight text-white sm:text-5xl">
            Calm, accurate back-office support built for lasting mission impact
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-relaxed text-slate-300 sm:text-lg">
            Tolione GS brings bookkeeping, grant support, and practical management
            guidance together under one roof—building both client capacity and
            trained talent across North America and East Africa.
          </p>
        </div>
      </section>

      {/* Mission & Vision */}
      <section className="bg-white py-16 sm:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-8 lg:grid-cols-2">
            <Card className="h-full border-border-soft bg-mist/60">
              <CardHeader>
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue/10 text-blue-strong">
                  <Compass className="h-5 w-5" aria-hidden="true" />
                </div>
                <p className="eyebrow-label pt-3 text-blue-strong">Mission</p>
                <CardTitle className="text-2xl">Why we exist</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-base leading-relaxed text-ink">
                  To help mission-driven organisations and growing businesses
                  secure funding and manage their money with confidence, through
                  accurate books, strong grant applications and practical
                  management support.
                </p>
              </CardContent>
            </Card>

            <Card className="h-full border-border-soft bg-mist/60">
              <CardHeader>
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue/10 text-blue-strong">
                  <Eye className="h-5 w-5" aria-hidden="true" />
                </div>
                <p className="eyebrow-label pt-3 text-blue-strong">Vision</p>
                <CardTitle className="text-2xl">Where we are building</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-base leading-relaxed text-ink">
                  To be a trusted back office for small and mid-sized
                  organisations in North America and East Africa, and a training
                  ground for the next generation of African finance and grants
                  professionals.
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* Values */}
      <section className="bg-mist py-16 sm:py-24">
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

      {/* Team Section (hidden in production while unconfirmed) */}
      {(CONFIRMED_TEAM.length > 0 || shouldShowPlaceholders()) && (
        <section className="bg-white py-16 sm:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <SectionHeading
              eyebrow="Leadership & Team"
              title="The people behind your back office"
            />
            {CONFIRMED_TEAM.length > 0 ? (
              <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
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
                  label="[ADD TEAM BIOS & PHOTOS]"
                  description="Team bios and verified portraits will appear here once supplied by the owner. This section stays hidden in production while empty."
                />
              </div>
            )}
          </div>
        </section>
      )}

      <CtaBanner
        title="Looking for an honest partner in grants and finance?"
        description="Start a conversation with Tolione GS or learn how we mentor emerging finance and grants professionals."
        secondaryLabel="Careers & training"
        secondaryHref="/careers"
      />
    </>
  );
}
