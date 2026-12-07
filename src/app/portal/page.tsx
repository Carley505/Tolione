import type { Metadata } from "next";
import Link from "next/link";
import * as React from "react";
import {
  ArrowRight,
  Building2,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  FileUp,
  FolderKanban,
  Users,
} from "lucide-react";
import { PortalPageGuard } from "@/components/portal/portal-page-guard";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDateInTimezone } from "@/lib/formatters";
import { getPortalOverviewMetrics } from "@/lib/portal/phase3-queries";
import { getPortalPhase4OverviewExtras } from "@/lib/portal/phase4-queries";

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
        const [metrics, extras] = await Promise.all([
          getPortalOverviewMetrics(supabase, profile.role, profile.id),
          getPortalPhase4OverviewExtras(supabase),
        ]);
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

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {profile.role === "admin" && (
                <>
                  <Card className="border-border-soft bg-white">
                    <CardHeader className="pb-2">
                      <CardDescription>New Enquiries</CardDescription>
                      <CardTitle className="text-3xl">{metrics.leadsNewCount}</CardTitle>
                    </CardHeader>
                    <CardContent className="text-xs text-muted-ink">
                      {metrics.leadsOpenCount} open in pipeline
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
                </>
              )}

              <Card className="border-border-soft bg-white">
                <CardHeader className="pb-2">
                  <CardDescription>Active Engagements</CardDescription>
                  <CardTitle className="flex items-center gap-2 text-3xl">
                    <FolderKanban className="h-6 w-6 text-blue-strong" aria-hidden="true" />
                    {extras.activeEngagementsCount}
                  </CardTitle>
                </CardHeader>
                <CardContent className="text-xs text-muted-ink">
                  {profile.role === "contractor"
                    ? "Assigned client engagements"
                    : "Books, grants & management"}
                </CardContent>
              </Card>

              <Card className="border-border-soft bg-white">
                <CardHeader className="pb-2">
                  <CardDescription>Deadlines &amp; Overdue</CardDescription>
                  <CardTitle className="flex items-center gap-2 text-3xl">
                    <CalendarClock className="h-6 w-6 text-blue-strong" aria-hidden="true" />
                    {extras.upcomingDeadlines.length}
                  </CardTitle>
                </CardHeader>
                <CardContent className="text-xs text-muted-ink">
                  {extras.overdueTasksCount} overdue • {extras.openDocRequestsCount} doc request(s)
                </CardContent>
              </Card>
            </div>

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
              <Card className="border-border-soft bg-white">
                <CardHeader className="flex flex-row items-center justify-between gap-2">
                  <div>
                    <CardTitle className="flex items-center gap-2 text-lg">
                      <CalendarClock className="h-5 w-5 text-blue-strong" aria-hidden="true" />
                      Overdue &amp; Upcoming 7-Day Deadlines
                    </CardTitle>
                    <CardDescription>
                      Time-sensitive tasks and milestones due within 7 days.
                    </CardDescription>
                  </div>
                  <Link
                    href={profile.role === "client" ? "/portal/documents" : "/portal/tasks"}
                    prefetch={false}
                    className={buttonVariants({ variant: "secondary", size: "sm" })}
                  >
                    {profile.role === "client" ? (
                      <>
                        <FileUp className="h-4 w-4" aria-hidden="true" />
                        Requests
                      </>
                    ) : (
                      "Open Tasks"
                    )}
                  </Link>
                </CardHeader>
                <CardContent>
                  {extras.upcomingDeadlines.length === 0 ? (
                    <p className="text-sm text-muted-ink">
                      No upcoming deadlines in the next 7 days.
                    </p>
                  ) : (
                    <ul className="divide-y divide-border-soft">
                      {extras.upcomingDeadlines.map((item) => (
                        <li
                          key={item.id}
                          className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-navy">{item.title}</p>
                            <p className="text-xs text-muted-ink">
                              {item.organisation_name} • Due{" "}
                              {formatDateInTimezone(item.due_at, profile.timezone)}
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5">
                            {item.isOverdue && (
                              <Badge className="border-rose-300 bg-rose-50 text-rose-900">
                                Overdue
                              </Badge>
                            )}
                            <Badge variant="mist">{item.status}</Badge>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </CardContent>
              </Card>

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
                    ? "border-border-soft bg-white lg:col-span-2"
                    : "border-border-soft bg-white"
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
