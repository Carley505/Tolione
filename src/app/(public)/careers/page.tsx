import type { Metadata } from "next";
import { CheckCircle2, GraduationCap, Layers, Users } from "lucide-react";
import { MotifBackdrop } from "@/components/brand/motif";
import { ContractorApplicationForm } from "@/components/forms/contractor-application-form";
import {
  HERO_BADGE_STYLE,
  HeroBackdrop,
} from "@/components/sections/hero-backdrop";
import { SectionHeading } from "@/components/sections/section-heading";
import { JsonLd } from "@/components/seo/json-ld";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { buildBreadcrumbJsonLd, buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  title: "Careers",
  description:
    "Training, mentoring, and contractor opportunities for finance, bookkeeping, and grants professionals at Tolione GS.",
  path: "/careers",
});

const TRAINING_PILLARS = [
  {
    icon: GraduationCap,
    title: "Structured training ground",
    description:
      "We are building a practical training ground for the next generation of African finance and grants professionals—pairing real client exposure with clear standards.",
  },
  {
    icon: Users,
    title: "Mentoring & peer review",
    description:
      "Every grant draft and monthly close moves through peer review and senior guidance so team members learn rigorous habits rather than working in isolation.",
  },
  {
    icon: Layers,
    title: "Clear growth pathways",
    description:
      "Contractors start with defined checklists, shared templates, and honest feedback—building durable skills across North American and East African engagements.",
  },
] as const;

const ROLES_WE_HIRE_FOR = [
  "Bookkeeping Associate",
  "Grant Writing Associate",
  "Finance & Grants Intern",
] as const;

const WHY_WORK_WITH_US = [
  "Remote work with clients in the US, Canada, and Kenya",
  "Hands-on training in QuickBooks Online, nonprofit fund accounting, and grant writing",
  "Mentorship and senior review on every assignment",
  "Work that makes a visible difference in communities",
] as const;

export default function CareersPage() {
  return (
    <>
      <JsonLd
        data={buildBreadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Careers", path: "/careers" },
        ])}
      />
      <section className="relative overflow-hidden bg-midnight py-16 text-white sm:py-24">
        <HeroBackdrop
          src="/images/hero-careers.webp"
          motifs={
            <MotifBackdrop
              tone="dark"
              variant="motif-4"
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
            Careers &amp; Mentoring
          </Badge>
          <h1 className="mt-5 max-w-3xl font-heading text-4xl font-bold tracking-tight text-white sm:text-5xl">
            Do meaningful finance work, from wherever you are
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-relaxed text-slate-200 sm:text-lg">
            Tolione GS is growing, and we are looking for careful, curious
            people who want to use their skills for organisations that feed
            families, support young people, and protect water. We train and
            mentor every team member, and every piece of work is reviewed before
            it reaches a client.
          </p>
        </div>
      </section>

      <section className="bg-white py-16 sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <SectionHeading
            eyebrow="How We Develop Talent"
            title="High standards, real mentorship, and room to grow"
            description="We believe excellence comes from structured onboarding, transparent expectations, and team cover—never guesswork or burnout."
          />

          <div className="mt-12 grid gap-6 lg:grid-cols-3">
            {TRAINING_PILLARS.map((item) => {
              const Icon = item.icon;
              return (
                <Card key={item.title} className="h-full">
                  <CardHeader>
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue/10 text-blue-strong">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <CardTitle className="pt-3 text-xl">{item.title}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm leading-relaxed text-muted-ink">
                      {item.description}
                    </p>
                  </CardContent>
                </Card>
              );
            })}
          </div>
          <div className="mt-10 grid gap-6 lg:grid-cols-12">
            <Card className="border-border-soft bg-mist/60 lg:col-span-7">
              <CardHeader>
                <CardTitle className="text-xl">Why work with us</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-3">
                  {WHY_WORK_WITH_US.map((benefit) => (
                    <li
                      key={benefit}
                      className="flex items-start gap-2.5 text-sm text-ink"
                    >
                      <CheckCircle2
                        className="mt-0.5 h-4 w-4 shrink-0 text-blue"
                        aria-hidden="true"
                      />
                      <span>{benefit}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>

            <Card className="lg:col-span-5">
              <CardHeader>
                <CardTitle className="text-xl">Roles we hire for</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex flex-wrap gap-2">
                  {ROLES_WE_HIRE_FOR.map((role) => (
                    <Badge key={role} variant="blue">
                      {role}
                    </Badge>
                  ))}
                </div>
                <p className="text-sm leading-relaxed text-muted-ink">
                  We have no open roles right now, but we always want to hear
                  from strong bookkeepers and grant writers. Send us your
                  details below and we will be in touch when a role opens.
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      <section id="apply" className="bg-mist py-16 sm:py-24">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <SectionHeading
            eyebrow="Contractor Application"
            title="Apply to join our contractor network"
            description="Tell us about your practice focus in grant development, bookkeeping, or nonprofit operations. Applications are reviewed directly by our leadership team."
          />

          <Card className="mt-10 p-6 sm:p-8">
            <ContractorApplicationForm />
          </Card>
        </div>
      </section>
    </>
  );
}
