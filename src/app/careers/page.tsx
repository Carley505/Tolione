import type { Metadata } from "next";
import { GraduationCap, Layers, Users } from "lucide-react";
import { MotifBackdrop } from "@/components/brand/motif";
import { ContractorApplicationForm } from "@/components/forms/contractor-application-form";
import { SectionHeading } from "@/components/sections/section-heading";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Careers",
  description:
    "Training, mentoring, and contractor opportunities for finance, bookkeeping, and grants professionals at Tolione GS.",
};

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

export default function CareersPage() {
  return (
    <>
      <section className="relative overflow-hidden bg-midnight py-16 text-white sm:py-24">
        <MotifBackdrop tone="dark" className="absolute -right-24 -top-20 h-72 w-72" />
        <div className="relative mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <Badge variant="dark" className="eyebrow-label">
            Careers &amp; Mentoring
          </Badge>
          <h1 className="mt-5 max-w-3xl font-heading text-4xl font-bold tracking-tight text-white sm:text-5xl">
            Grow your career in nonprofit finance and grants
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-relaxed text-slate-300 sm:text-lg">
            Every Tolione GS team member is mentored, trained, and given a path
            forward—combining disciplined client work with supportive review.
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
