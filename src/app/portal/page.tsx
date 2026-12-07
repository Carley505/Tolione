import type { Metadata } from "next";
import Link from "next/link";
import * as React from "react";
import {
  ArrowRight,
  Award,
  Building2,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  Clock,
  FileUp,
  FolderKanban,
  Receipt,
  Users,
} from "lucide-react";
import { PortalPageGuard } from "@/components/portal/portal-page-guard";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  SUPPORTED_CURRENCIES,
  formatDateInTimezone,
  formatMoneyMinor,
} from "@/lib/formatters";
import { getPortalOverviewMetrics } from "@/lib/portal/phase3-queries";
import { getPortalPhase4OverviewExtras } from "@/lib/portal/phase4-queries";
import { getPortalPhase5DashboardExtras } from "@/lib/portal/phase5-queries";
import { formatMinutesAsHours } from "@/lib/validations/portal-phase5";

export const metadata: Metadata = {
  title: "Workspace",
  robots: { index: false, follow: false },
};

function formatCurrencyBreakdown(totals: Record<"USD" | "CAD" | "KES", number>): string {
  const parts = SUPPORTED_CURRENCIES.filter((c) => totals[c] > 0).map((c) =>
    formatMoneyMinor(totals[c], c)
  );
  return parts.length > 0 ? parts.join(" • ") : "No open monetary balances";
}

export default function PortalHomePage() {
  return (
    <PortalPageGuard
      fallbackTitle="Loading secure portal workspace..."
      render={async (context) => {
        const { profile, supabase } = context;
        const [metrics, extras, p5] = await Promise.all([
          getPortalOverviewMetrics(supabase, profile.role, profile.id),
          getPortalPhase4OverviewExtras(supabase),
          getPortalPhase5DashboardExtras(supabase, profile.role, profile.id),
        ]);
        const canOpenClientPages =
          profile.role === "admin" ||
          profile.role === "staff" ||
          profile.role === "client";
        const canReviewTime = profile.role === "admin" || profile.role === "staff";
        const canSeeInvoices = profile.role === "admin" || profile.role === "client";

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

              <Card className="border-border-soft bg-white">
                <CardHeader className="pb-2">
                  <CardDescription>Grant Pipeline</CardDescription>
                  <CardTitle className="flex items-center gap-2 text-3xl">
                    <Award className="h-6 w-6 text-blue-strong" aria-hidden="true" />
                    {p5.grantOpenCount}
                  </CardTitle>
                </CardHeader>
                <CardContent className="text-xs text-muted-ink">
                  {p5.grantAwardedCount} awarded • {formatCurrencyBreakdown(p5.grantPipelineByCurrency)}
                </CardContent>
              </Card>

              {canReviewTime && (
                <Card className="border-border-soft bg-white">
                  <CardHeader className="pb-2">
                    <CardDescription>Pending Time Approvals</CardDescription>
                    <CardTitle className="flex items-center gap-2 text-3xl">
                      <Clock className="h-6 w-6 text-blue-strong" aria-hidden="true" />
                      {p5.pendingTimeApprovalsCount}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="text-xs text-muted-ink">
                    Submitted contractor entries awaiting review
                  </CardContent>
                </Card>
              )}

              {profile.role === "contractor" && (
                <Card className="border-border-soft bg-white">
                  <CardHeader className="pb-2">
                    <CardDescription>This Month&apos;s Time &amp; Payouts</CardDescription>
                    <CardTitle className="flex items-center gap-2 text-3xl">
                      <Clock className="h-6 w-6 text-blue-strong" aria-hidden="true" />
                      {formatMinutesAsHours(p5.ownMonthlyMinutes)}h
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="text-xs text-muted-ink">
                    {p5.ownPayoutPendingCount} pending/approved payout(s)
                  </CardContent>
                </Card>
              )}

              {canSeeInvoices && (
                <Card className="border-border-soft bg-white">
                  <CardHeader className="pb-2">
                    <CardDescription>Unpaid Invoices</CardDescription>
                    <CardTitle className="flex items-center gap-2 text-3xl">
                      <Receipt className="h-6 w-6 text-blue-strong" aria-hidden="true" />
                      {p5.unpaidInvoicesCount}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="text-xs text-muted-ink">
                    {p5.overdueInvoicesCount} overdue • {formatCurrencyBreakdown(p5.unpaidInvoicesByCurrency)}
                  </CardContent>
                </Card>
              )}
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

              <Card className="border-border-soft bg-white">
                <CardHeader className="flex flex-row items-center justify-between gap-2">
                  <div>
                    <CardTitle className="flex items-center gap-2 text-lg">
                      <Award className="h-5 w-5 text-blue-strong" aria-hidden="true" />
                      Grant Pipeline &amp; Report Dates
                    </CardTitle>
                    <CardDescription>
                      Upcoming grant submission deadlines and post-award reports.
                    </CardDescription>
                  </div>
                  <Link
                    href="/portal/grants"
                    prefetch={false}
                    className={buttonVariants({ variant: "secondary", size: "sm" })}
                  >
                    Open Grants
                  </Link>
                </CardHeader>
                <CardContent>
                  {p5.upcomingGrantMilestones.length === 0 ? (
                    <p className="text-sm text-muted-ink">
                      No upcoming grant deadlines or reporting dates scheduled.
                    </p>
                  ) : (
                    <ul className="divide-y divide-border-soft">
                      {p5.upcomingGrantMilestones.map((item) => (
                        <li
                          key={item.id}
                          className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-navy">
                              {item.opportunity_title}
                            </p>
                            <p className="text-xs text-muted-ink">
                              {item.organisation_name} •{" "}
                              {item.kind === "report" ? "Report due " : "Deadline "}
                              {formatDateInTimezone(item.due_at, profile.timezone)}
                            </p>
                          </div>
                          <Badge variant="mist">{item.stage}</Badge>
                        </li>
                      ))}
                    </ul>
                  )}
                </CardContent>
              </Card>

              {canReviewTime && (
                <Card className="border-border-soft bg-white">
                  <CardHeader className="flex flex-row items-center justify-between gap-2">
                    <div>
                      <CardTitle className="flex items-center gap-2 text-lg">
                        <Clock className="h-5 w-5 text-blue-strong" aria-hidden="true" />
                        Contractor Workload &amp; Approvals
                      </CardTitle>
                      <CardDescription>
                        Active tasks, monthly logged hours, and submitted entries awaiting review.
                      </CardDescription>
                    </div>
                    <Link
                      href="/portal/time"
                      prefetch={false}
                      className={buttonVariants({ variant: "secondary", size: "sm" })}
                    >
                      Review Time
                    </Link>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {p5.pendingTimeQueue.length > 0 && (
                      <div className="space-y-2">
                        <p className="text-xs font-semibold uppercase tracking-wide text-navy">
                          Pending Approvals ({p5.pendingTimeApprovalsCount})
                        </p>
                        <ul className="divide-y divide-border-soft rounded-lg border border-border-soft bg-mist/40 px-3">
                          {p5.pendingTimeQueue.map((entry) => (
                            <li
                              key={entry.id}
                              className="flex flex-wrap items-center justify-between gap-2 py-2 text-xs"
                            >
                              <span className="font-medium text-navy">
                                {entry.contractor_name} • {entry.organisation_name}
                              </span>
                              <span className="text-muted-ink">
                                {entry.work_date} • {formatMinutesAsHours(entry.duration_minutes)} hrs
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {p5.contractorWorkload.length === 0 ? (
                      <p className="text-sm text-muted-ink">
                        No contractor assignments or hours logged this month.
                      </p>
                    ) : (
                      <ul className="divide-y divide-border-soft">
                        {p5.contractorWorkload.map((cw) => (
                          <li
                            key={cw.profile_id}
                            className="flex items-center justify-between gap-2 py-2 text-sm"
                          >
                            <span className="font-semibold text-navy">{cw.full_name}</span>
                            <span className="text-xs text-muted-ink">
                              {cw.openTasksCount} open task(s) •{" "}
                              {formatMinutesAsHours(cw.monthlyLoggedMinutes)} hrs this month
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </CardContent>
                </Card>
              )}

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
                  profile.role === "admin" || profile.role === "staff"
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
