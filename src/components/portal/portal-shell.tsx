import { Building2, CheckCircle2, LockKeyhole, LogOut, ShieldCheck } from "lucide-react";
import { IdleTimeoutGuard } from "@/components/portal/idle-timeout-guard";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { PortalDashboardSummary, PortalProfile } from "@/lib/auth/portal";
import {
  type AuthenticatorAssuranceLevel,
  formatPortalRoleLabel,
  type PortalRole,
} from "@/lib/auth/session-rules";

interface PortalShellProps {
  profile: PortalProfile;
  aal: AuthenticatorAssuranceLevel;
  requiresMfa: boolean;
  idleTimeoutMinutes: number;
  summary: PortalDashboardSummary;
}

const ROLE_MODULE_PREVIEWS: Record<
  PortalRole,
  Array<{ name: string; phase: string; scope: string }>
> = {
  admin: [
    {
      name: "Client Organisations & Onboarding",
      phase: "Phase 3",
      scope: "Create orgs, manage contacts, memberships, and staff assignments.",
    },
    {
      name: "Engagements & Recurring Tasks",
      phase: "Phase 3",
      scope: "Manage monthly close, backup assignees, and review workflows.",
    },
    {
      name: "Grant Pipeline & Evidence Vault",
      phase: "Phase 3",
      scope: "Track funder readiness, eligibility checklists, and factual citations.",
    },
    {
      name: "Client Document Vault & Requests",
      phase: "Phase 3",
      scope: "Private 25 MiB storage uploads with role-scoped signed URLs.",
    },
    {
      name: "Contractors, Rates & Payouts",
      phase: "Phase 4",
      scope: "Admin-only rate records, time entry approvals, and payout batches.",
    },
    {
      name: "Invoicing, CMS & Audit Log",
      phase: "Phase 5",
      scope: "Minor-unit multi-currency invoices, Insights CMS, and event audit.",
    },
  ],
  staff: [
    {
      name: "Assigned Organisations",
      phase: "Phase 3",
      scope: "View and coordinate deliverables strictly for assigned nonprofits.",
    },
    {
      name: "Deliverables & Task Review",
      phase: "Phase 3",
      scope: "Assign contractor tasks, verify checklists, and clear blockers.",
    },
    {
      name: "Grant Pipeline & Drafting",
      phase: "Phase 3",
      scope: "Update grant stages, eligibility items, and cited evidence.",
    },
    {
      name: "Document Requests & Vault",
      phase: "Phase 3",
      scope: "Request records and access non-admin client documents.",
    },
    {
      name: "Contractor Time Review",
      phase: "Phase 4",
      scope: "Approve or return contractor timesheets on shared engagements.",
    },
  ],
  contractor: [
    {
      name: "Assigned Tasks",
      phase: "Phase 4",
      scope: "View assigned deliverables and move work into review or done.",
    },
    {
      name: "Assigned Client Context",
      phase: "Phase 4",
      scope: "Access approved documents and grant files for assigned orgs only.",
    },
    {
      name: "Time Tracking",
      phase: "Phase 4",
      scope: "Log daily hours and submit time entries on active engagements.",
    },
    {
      name: "Payout Status",
      phase: "Phase 4",
      scope: "Track pending, approved, and paid contractor payout batches.",
    },
  ],
  client: [
    {
      name: "Organisation Workspace",
      phase: "Phase 3",
      scope: "Overview of active service engagements, checklists, and milestones.",
    },
    {
      name: "Client-Shared Tasks",
      phase: "Phase 3",
      scope: "Track open requests and shared deliverables for your nonprofit.",
    },
    {
      name: "Grant Readiness & Pipeline",
      phase: "Phase 3",
      scope: "Follow upcoming grant deadlines, submissions, and reporting dates.",
    },
    {
      name: "Document Vault & Requests",
      phase: "Phase 3",
      scope: "Upload requested source records and download signed reports.",
    },
    {
      name: "Sent & Paid Invoices",
      phase: "Phase 5",
      scope: "View finalized invoices and payment status in USD, CAD, or KES.",
    },
  ],
};

export function PortalShell({
  profile,
  aal,
  requiresMfa,
  idleTimeoutMinutes,
  summary,
}: PortalShellProps) {
  const modules = ROLE_MODULE_PREVIEWS[profile.role];

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <IdleTimeoutGuard timeoutMinutes={idleTimeoutMinutes} />

      <Card className="border-border-soft bg-white">
        <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="blue">{formatPortalRoleLabel(profile.role)}</Badge>
              <Badge variant={aal === "aal2" ? "dark" : "mist"} className={aal === "aal2" ? "bg-navy text-cyan border-navy" : undefined}>
                <ShieldCheck className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
                {aal === "aal2"
                  ? "MFA Verified (AAL2)"
                  : requiresMfa
                    ? "MFA Required"
                    : "Standard Session (AAL1)"}
              </Badge>
            </div>
            <h1 className="font-heading text-2xl font-bold tracking-tight text-navy sm:text-3xl">
              Welcome, {profile.full_name}
            </h1>
            <CardDescription className="text-sm text-muted-ink">
              Signed in as <span className="font-medium text-ink">{profile.email}</span>{" "}
              • Timezone: {profile.timezone}
            </CardDescription>
          </div>

          <form action="/api/portal/signout" method="post" className="shrink-0">
            <Button type="submit" variant="secondary">
              <LogOut className="h-4 w-4" aria-hidden="true" />
              Sign out
            </Button>
          </form>
        </CardHeader>
      </Card>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="border-border-soft bg-white lg:col-span-2">
          <CardHeader>
            <div className="flex items-center justify-between gap-3">
              <h2 className="flex items-center gap-2 font-heading text-lg font-bold tracking-tight text-navy">
                <Building2 className="h-5 w-5 text-blue-strong" aria-hidden="true" />
                RLS-Scoped Organisations
              </h2>
              <Badge variant="mist">
                {summary.organisations.length} visible
              </Badge>
            </div>
            <CardDescription>
              Queried directly with your authenticated session under PostgreSQL Row Level Security.
            </CardDescription>
          </CardHeader>

          <CardContent>
            {summary.organisations.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border-soft bg-mist/50 p-6 text-sm text-muted-ink">
                No client organisations are linked to this account yet. Administrators can
                create memberships and engagement assignments once Phase 3 workspace modules
                go live.
              </div>
            ) : (
              <ul className="divide-y divide-border-soft rounded-xl border border-border-soft">
                {summary.organisations.map((org) => (
                  <li
                    key={org.id}
                    className="flex flex-col gap-1.5 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      <p className="font-semibold text-navy">{org.name}</p>
                      <p className="text-xs text-muted-ink">
                        {org.country} • {org.timezone}
                      </p>
                    </div>
                    <Badge variant="mist" className="w-fit capitalize">
                      {org.status}
                    </Badge>
                  </li>
                ))}
              </ul>
            )}

            <div className="mt-4 flex flex-wrap gap-4 text-xs text-muted-ink">
              <span>Active org assignments: {summary.assignmentsCount}</span>
              <span>Active client memberships: {summary.membershipsCount}</span>
            </div>
          </CardContent>
        </Card>

        <Card className="border-border-soft bg-navy text-white">
          <CardHeader>
            <h2 className="flex items-center gap-2 font-heading text-lg font-bold tracking-tight text-white">
              <LockKeyhole className="h-5 w-5 text-cyan" aria-hidden="true" />
              Active Phase 2 Controls
            </h2>
            <CardDescription className="text-slate-300">
              Identity, isolation, and audit guardrails active on every request.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="space-y-3 text-sm text-slate-200">
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-cyan" aria-hidden="true" />
                <span>Invite-only authentication (public self-signup blocked).</span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-cyan" aria-hidden="true" />
                <span>Mandatory TOTP MFA (AAL2) enforced by RLS for Admin &amp; Staff.</span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-cyan" aria-hidden="true" />
                <span>
                  Separate admin-only rate &amp; note table (<code className="text-cyan">contractor_admin_records</code>).
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-cyan" aria-hidden="true" />
                <span>
                  Immediate access revocation when <code className="text-cyan">offboarded_at</code> is set or inactive.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-cyan" aria-hidden="true" />
                <span>
                  {idleTimeoutMinutes}-minute idle timeout and append-only <code className="text-cyan">audit_log</code>.
                </span>
              </li>
            </ul>
          </CardContent>
        </Card>
      </div>

      <section aria-labelledby="portal-modules-heading" className="space-y-4">
        <div>
          <h2
            id="portal-modules-heading"
            className="font-heading text-xl font-bold text-navy"
          >
            Role Workspace Modules ({formatPortalRoleLabel(profile.role)})
          </h2>
          <p className="text-sm text-muted-ink">
            Database tables and Row Level Security policies are deployed; interactive module UIs ship in Phases 3–5.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {modules.map((mod) => (
            <Card key={mod.name} className="border-border-soft bg-white">
              <CardHeader className="space-y-2 pb-3">
                <Badge variant="draft" className="w-fit">
                  Scheduled for {mod.phase}
                </Badge>
                <CardTitle className="text-base font-bold text-navy">
                  {mod.name}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm leading-relaxed text-muted-ink">
                  {mod.scope}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>
    </div>
  );
}
