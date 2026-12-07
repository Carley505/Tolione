import type { Metadata } from "next";
import Link from "next/link";
import * as React from "react";
import { ArrowRight, Building2, CheckCircle2, ClipboardList, Users } from "lucide-react";
import { PortalPageGuard } from "@/components/portal/portal-page-guard";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDateInTimezone } from "@/lib/formatters";
import { getPortalOverviewMetrics } from "@/lib/portal/phase3-queries";

export const metadata: Metadata = {
  title: "Workspace",
  robots: { index: false, follow: false },
};

export default function PortalHomePage() {
  return (
    <PortalPageGuard
      fallbackTitle="Loading secure portal workspace..."
      render={async (context) => {
        const { profile, supabase } = context;
        const metrics = await getPortalOverviewMetrics(supabase, profile.role, profile.id);
        const canOpenClientPages =
          profile.role === "admin" ||
          profile.role === "staff" ||
          profile.role === "client";

        return (
          <div className="space-y-6">
            <Card className="border-border-soft bg-white shadow-[0_8px_24px_-12px_rgba(0,27,77,0.12)]">
              <CardHeader className="pb-4">
                <h1 className="font-heading text-2xl font-bold tracking-tight text-navy sm:text-3xl">
                  Welcome, {profile.full_name}
                </h1>
                <CardDescription>
                  Workspace overview scoped by your active role permissions and row-level security.
                </CardDescription>
              </CardHeader>
            </Card>

            {profile.role === "admin" && (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <Card className="border-border-soft bg-white">
                  <CardHeader className="pb-2">
                    <CardDescription>New Enquiries</CardDescription>
                    <CardTitle className="text-3xl">{metrics.leadsNewCount}</CardTitle>
                  </CardHeader>
                  <CardContent className="text-xs text-muted-ink">
                    {metrics.leadsOpenCount} open in discovery pipeline
                  </CardContent>
                </Card>
                <Card className="border-border-soft bg-white">
                  <CardHeader className="pb-2">
                    <CardDescription>Client Organisations</CardDescription>
                    <CardTitle className="text-3xl">{metrics.organisationsCount}</CardTitle>
                  </CardHeader>
                  <CardContent className="text-xs text-muted-ink">
                    {metrics.organisationsOnboardingCount} currently onboarding
                  </CardContent>
                </Card>
                <Card className="border-border-soft bg-white">
                  <CardHeader className="pb-2">
                    <CardDescription>Pending Applications</CardDescription>
                    <CardTitle className="text-3xl">
                      {metrics.contractorAppsPendingCount}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="text-xs text-muted-ink">
                    Submitted, reviewing, or interview
                  </CardContent>
                </Card>
                <Card className="border-border-soft bg-white">
                  <CardHeader className="pb-2">
                    <CardDescription>Active Contractors</CardDescription>
                    <CardTitle className="text-3xl">{metrics.contractorsActiveCount}</CardTitle>
                  </CardHeader>
                  <CardContent className="text-xs text-muted-ink">
                    Invited, onboarding, or active
                  </CardContent>
                </Card>
              </div>
            )}

            {profile.role === "staff" && (
              <div className="grid gap-4 sm:grid-cols-3">
                <Card className="border-border-soft bg-white">
                  <CardHeader className="pb-2">
                    <CardDescription>Assigned Organisations</CardDescription>
                    <CardTitle className="text-3xl">{metrics.organisationsCount}</CardTitle>
                  </CardHeader>
                </Card>
                <Card className="border-border-soft bg-white">
                  <CardHeader className="pb-2">
                    <CardDescription>Onboarding Active</CardDescription>
                    <CardTitle className="text-3xl">
                      {metrics.organisationsOnboardingCount}
                    </CardTitle>
                  </CardHeader>
                </Card>
                <Card className="border-border-soft bg-white">
                  <CardHeader className="pb-2">
                    <CardDescription>Accessible Contractors</CardDescription>
                    <CardTitle className="text-3xl">{metrics.contractorsActiveCount}</CardTitle>
                  </CardHeader>
                </Card>
              </div>
            )}

            {profile.role === "contractor" && metrics.ownContractor && (
              <Card className="border-border-soft bg-white">
                <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <CardTitle className="flex items-center gap-2 text-lg">
                      <ClipboardList className="h-5 w-5 text-blue-strong" aria-hidden="true" />
                      Contractor Onboarding &amp; Profile
                    </CardTitle>
                    <CardDescription>
                      Track: {metrics.ownContractor.primary_track} • Status:{" "}
                      {metrics.ownContractor.status}
                    </CardDescription>
                  </div>
                  <Link
                    href="/portal/profile"
                    prefetch={false}
                    className={buttonVariants({ variant: "secondary", size: "sm" })}
                  >
                    Update Skills &amp; Availability
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </CardHeader>
                <CardContent className="flex flex-wrap gap-2 text-xs">
                  <Badge variant="blue">
                    Agreement:{" "}
                    {metrics.ownContractor.agreement_signed ? "Signed" : "Pending"}
                  </Badge>
                  <Badge variant="mist">
                    Confidentiality:{" "}
                    {metrics.ownContractor.confidentiality_signed ? "Signed" : "Pending"}
                  </Badge>
                  <Badge variant="mist">
                    Availability: {metrics.ownContractor.availability || "Not set"}
                  </Badge>
                </CardContent>
              </Card>
            )}

            <div className="grid gap-6 lg:grid-cols-2">
              {profile.role === "admin" && (
                <Card className="border-border-soft bg-white">
                  <CardHeader className="flex flex-row items-center justify-between gap-2">
                    <div>
                      <CardTitle className="flex items-center gap-2 text-lg">
                        <Users className="h-5 w-5 text-blue-strong" aria-hidden="true" />
                        Recent Discovery Leads
                      </CardTitle>
                      <CardDescription>
                        Latest public website enquiries awaiting triage or conversion.
                      </CardDescription>
                    </div>
                    <Link
                      href="/portal/leads"
                      prefetch={false}
                      className={buttonVariants({ variant: "secondary", size: "sm" })}
                    >
                      Open Pipeline
                    </Link>
                  </CardHeader>
                  <CardContent>
                    {metrics.recentLeads.length === 0 ? (
                      <p className="text-sm text-muted-ink">No enquiries recorded yet.</p>
                    ) : (
                      <ul className="divide-y divide-border-soft">
                        {metrics.recentLeads.map((lead) => (
                          <li
                            key={lead.id}
                            className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm"
                          >
                            <div className="min-w-0">
                              <p className="truncate font-semibold text-navy">
                                {lead.organisation_name}
                              </p>
                              <p className="text-xs text-muted-ink">
                                {lead.contact_name} •{" "}
                                {formatDateInTimezone(lead.created_at, profile.timezone)}
                              </p>
                            </div>
                            <Badge variant="mist">{lead.stage}</Badge>
                          </li>
                        ))}
                      </ul>
                    )}
                  </CardContent>
                </Card>
              )}

              <Card
                className={
                  profile.role === "admin"
                    ? "border-border-soft bg-white"
                    : "border-border-soft bg-white lg:col-span-2"
                }
              >
                <CardHeader className="flex flex-row items-center justify-between gap-2">
                  <div>
                    <CardTitle className="flex items-center gap-2 text-lg">
                      <Building2 className="h-5 w-5 text-blue-strong" aria-hidden="true" />
                      {profile.role === "client"
                        ? "Your Client Organisation"
                        : "Accessible Client Organisations"}
                    </CardTitle>
                    <CardDescription>
                      {profile.role === "client"
                        ? "View your onboarding progress and primary points of contact."
                        : "Organisations currently accessible under your assignments or role."}
                    </CardDescription>
                  </div>
                  {canOpenClientPages && (
                    <Link
                      href="/portal/clients"
                      prefetch={false}
                      className={buttonVariants({ variant: "secondary", size: "sm" })}
                    >
                      {profile.role === "client" ? "Open Details" : "All Clients"}
                    </Link>
                  )}
                </CardHeader>
                <CardContent>
                  {metrics.organisations.length === 0 ? (
                    <p className="text-sm text-muted-ink">
                      No organisations assigned to your account yet.
                    </p>
                  ) : (
                    <ul className="divide-y divide-border-soft">
                      {metrics.organisations.map((org) => (
                        <li
                          key={org.id}
                          className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
                        >
                          <div className="min-w-0 space-y-0.5">
                            <p className="truncate font-semibold text-navy">{org.name}</p>
                            <p className="flex items-center gap-1.5 text-xs text-muted-ink">
                              <span>
                                {org.country} ({org.timezone})
                              </span>
                              <span aria-hidden="true">•</span>
                              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                              <span>
                                Checklist {org.checklistDone}/{org.checklistTotal}
                              </span>
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <Badge variant="mist">{org.status}</Badge>
                            {canOpenClientPages && (
                              <Link
                                href={`/portal/clients/${org.id}`}
                                prefetch={false}
                                className={buttonVariants({ variant: "ghost", size: "sm" })}
                              >
                                View
                              </Link>
                            )}
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </CardContent>
              </Card>
            </div>
          </div>
        );
      }}
    />
  );
}
