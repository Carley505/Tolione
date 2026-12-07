"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  ExternalLink,
  Search,
  ShieldCheck,
  Trash2,
  UserPlus,
} from "lucide-react";
import { FormField } from "@/components/forms/form-field";
import { InviteBanner, type InviteFeedbackState } from "@/components/portal/invite-banner";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { PortalRole } from "@/lib/auth/session-rules";
import {
  formatDateInTimezone,
  formatMoneyMinor,
  normalizeStringList,
  parseMajorToMinor,
  SUPPORTED_CURRENCIES,
  type CurrencyCode,
} from "@/lib/formatters";
import type {
  PortalContractorApplicationRow,
  PortalContractorRow,
} from "@/lib/portal/phase3-queries";
import {
  CONTRACTOR_APPLICATION_STATUSES,
  CONTRACTOR_TRACKS,
  type ContractorApplicationStatus,
  type ContractorStatus,
  type ContractorTrack,
} from "@/lib/validations/portal-phase3";

interface ContractorsHubProps {
  role: PortalRole;
  contractors: PortalContractorRow[];
  applications: PortalContractorApplicationRow[];
  viewerTimezone: string;
}

const TRACK_LABELS: Record<ContractorTrack, string> = {
  grants: "Grants",
  bookkeeping: "Bookkeeping",
  management: "Management",
  multi_discipline: "Multi-Discipline",
};

const CONTRACTOR_STATUS_STYLES: Record<ContractorStatus, string> = {
  invited: "border-blue/30 bg-blue/10 text-blue-strong",
  onboarding: "border-amber-300 bg-amber-50 text-amber-950",
  active: "border-emerald-300 bg-emerald-50 text-emerald-900",
  offboarded: "border-rose-300 bg-rose-50 text-rose-900",
};

const APPLICATION_STATUS_STYLES: Record<ContractorApplicationStatus, string> = {
  submitted: "border-blue/30 bg-blue/10 text-blue-strong",
  reviewing: "border-amber-300 bg-amber-50 text-amber-950",
  interview: "border-indigo-300 bg-indigo-50 text-indigo-950",
  accepted: "border-emerald-300 bg-emerald-50 text-emerald-900",
  declined: "border-slate-300 bg-slate-100 text-slate-800",
};

export function ContractorsHub({
  role,
  contractors,
  applications,
  viewerTimezone,
}: ContractorsHubProps) {
  const router = useRouter();
  const isAdmin = role === "admin";

  const [activeTab, setActiveTab] = React.useState<"roster" | "applications">("roster");
  const [searchQuery, setSearchQuery] = React.useState("");
  const [showInviteForm, setShowInviteForm] = React.useState(false);

  // Invite form state (Admin only)
  const [inviteAppId, setInviteAppId] = React.useState<string | null>(null);
  const [inviteName, setInviteName] = React.useState("");
  const [inviteEmail, setInviteEmail] = React.useState("");
  const [inviteTimezone, setInviteTimezone] = React.useState("UTC");
  const [inviteTrack, setInviteTrack] = React.useState<ContractorTrack>("grants");
  const [inviteSkillsText, setInviteSkillsText] = React.useState("");
  const [inviteAvailability, setInviteAvailability] = React.useState("");
  const [inviteRateInput, setInviteRateInput] = React.useState("");
  const [inviteCurrency, setInviteCurrency] = React.useState<CurrencyCode>("USD");
  const [inviteNotes, setInviteNotes] = React.useState("");

  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [submittingInvite, setSubmittingInvite] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [statusMessage, setStatusMessage] = React.useState<string | null>(null);
  const [inviteFeedback, setInviteFeedback] = React.useState<InviteFeedbackState | null>(null);

  const normalizedSearch = searchQuery.trim().toLowerCase();

  const filteredContractors = contractors.filter((c) => {
    if (!normalizedSearch) return true;
    const haystack = [
      c.profile_name ?? "",
      c.profile_email ?? "",
      TRACK_LABELS[c.primary_track] ?? c.primary_track,
      c.availability,
      c.skills.join(" "),
    ]
      .join(" ")
      .toLowerCase();
    return haystack.includes(normalizedSearch);
  });

  const filteredApplications = applications.filter((a) => {
    if (!normalizedSearch) return true;
    const haystack = [
      a.full_name,
      a.email,
      a.country,
      TRACK_LABELS[a.primary_track] ?? a.primary_track,
      a.skills.join(" "),
      a.cover_note,
    ]
      .join(" ")
      .toLowerCase();
    return haystack.includes(normalizedSearch);
  });

  function openBlankInviteForm() {
    setInviteAppId(null);
    setInviteName("");
    setInviteEmail("");
    setInviteTimezone("UTC");
    setInviteTrack("grants");
    setInviteSkillsText("");
    setInviteAvailability("");
    setInviteRateInput("");
    setInviteCurrency("USD");
    setInviteNotes("");
    setErrorMessage(null);
    setShowInviteForm(true);
  }

  function startInviteFromApplication(app: PortalContractorApplicationRow) {
    setInviteAppId(app.id);
    setInviteName(app.full_name);
    setInviteEmail(app.email);
    setInviteTimezone(app.timezone || "UTC");
    setInviteTrack(app.primary_track);
    setInviteSkillsText(app.skills.join(", "));
    setInviteAvailability(app.availability);
    setInviteRateInput("");
    setInviteCurrency("USD");
    setInviteNotes("");
    setErrorMessage(null);
    setShowInviteForm(true);
  }

  async function handleInviteSubmit(event: React.FormEvent) {
    event.preventDefault();
    setErrorMessage(null);
    setStatusMessage(null);

    let hourlyRateMinor: number | null = null;
    if (inviteRateInput.trim()) {
      hourlyRateMinor = parseMajorToMinor(inviteRateInput);
      if (hourlyRateMinor === null) {
        setErrorMessage("Enter a valid hourly rate amount (for example 65.00), or leave blank.");
        return;
      }
    }

    setSubmittingInvite(true);
    try {
      const response = await fetch("/api/portal/contractors/invite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: inviteEmail.trim(),
          fullName: inviteName.trim(),
          timezone: inviteTimezone.trim() || "UTC",
          primaryTrack: inviteTrack,
          skills: normalizeStringList(inviteSkillsText),
          availability: inviteAvailability.trim(),
          applicationId: inviteAppId ?? undefined,
          hourlyRateMinor,
          currencyCode: inviteCurrency,
          internalNotes: inviteNotes.trim(),
        }),
      });

      const payload = (await response.json()) as {
        error?: string;
        invite?: {
          inviteUrl: string;
          emailSent: boolean;
          emailReason?: string;
        };
      };

      if (!response.ok) {
        setErrorMessage(payload.error ?? "Failed inviting contractor.");
        return;
      }

      if (payload.invite) {
        setInviteFeedback({
          recipientEmail: inviteEmail.trim(),
          inviteUrl: payload.invite.inviteUrl,
          emailSent: payload.invite.emailSent,
          emailReason: payload.invite.emailReason,
        });
      }

      setStatusMessage(`Contractor account and onboarding record created for ${inviteName.trim()}.`);
      setShowInviteForm(false);
      setActiveTab("roster");
      router.refresh();
    } catch {
      setErrorMessage("Network error while creating contractor invitation.");
    } finally {
      setSubmittingInvite(false);
    }
  }

  async function handleApplicationStageChange(
    appId: string,
    status: ContractorApplicationStatus
  ) {
    setBusyId(appId);
    setErrorMessage(null);
    setStatusMessage(null);

    try {
      const response = await fetch(`/api/portal/contractor-applications/${appId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });

      const payload = (await response.json()) as { error?: string };
      if (!response.ok) {
        setErrorMessage(payload.error ?? "Failed updating application status.");
        return;
      }

      setStatusMessage(`Application status updated to "${status}".`);
      router.refresh();
    } catch {
      setErrorMessage("Network error updating application status.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleArchiveApplication(app: PortalContractorApplicationRow) {
    setBusyId(app.id);
    setErrorMessage(null);
    setStatusMessage(null);

    try {
      const response = await fetch(`/api/portal/contractor-applications/${app.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ softDelete: true }),
      });

      const payload = (await response.json()) as { error?: string };
      if (!response.ok) {
        setErrorMessage(payload.error ?? "Failed removing application.");
        return;
      }

      setStatusMessage(`Removed application from ${app.full_name}.`);
      router.refresh();
    } catch {
      setErrorMessage("Network error removing application.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-heading text-2xl font-bold tracking-tight text-navy sm:text-3xl">
            Contractors
          </h1>
          <p className="mt-1 text-sm text-muted-ink">
            {isAdmin
              ? "Review contractor applications, invite specialists, manage onboarding agreements, and maintain private rate/mentoring records."
              : "Shared contractor capabilities and availability for assigned client engagements."}
          </p>
        </div>

        {isAdmin && (
          <Button type="button" onClick={openBlankInviteForm}>
            <UserPlus className="h-4 w-4" aria-hidden="true" />
            Invite Contractor
          </Button>
        )}
      </div>

      <InviteBanner invite={inviteFeedback} onDismiss={() => setInviteFeedback(null)} />

      {errorMessage && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900"
        >
          {errorMessage}
        </div>
      )}

      {statusMessage && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{statusMessage}</span>
        </div>
      )}

      {isAdmin && showInviteForm && (
        <Card className="border-blue/35 bg-white shadow-[0_14px_34px_-16px_rgba(0,27,77,0.2)]">
          <CardHeader>
            <CardTitle>
              {inviteAppId ? "Convert Application & Invite Contractor" : "Invite & Onboard Contractor"}
            </CardTitle>
            <CardDescription>
              Creates a contractor portal account (`contractor` role + TOTP MFA on first sign-in),
              onboarding record, and administrator compensation row. Emails include only the secure
              activation link.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleInviteSubmit} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <FormField id="ctr-invite-name" label="Full name" required>
                  <Input
                    id="ctr-invite-name"
                    value={inviteName}
                    onChange={(e) => setInviteName(e.target.value)}
                    required
                  />
                </FormField>
                <FormField id="ctr-invite-email" label="Email address" required>
                  <Input
                    id="ctr-invite-email"
                    type="email"
                    value={inviteEmail}
                    onChange={(e) => setInviteEmail(e.target.value)}
                    required
                  />
                </FormField>
                <FormField id="ctr-invite-track" label="Primary track" required>
                  <Select
                    id="ctr-invite-track"
                    value={inviteTrack}
                    onChange={(e) => setInviteTrack(e.target.value as ContractorTrack)}
                  >
                    {CONTRACTOR_TRACKS.map((track) => (
                      <option key={track} value={track}>
                        {TRACK_LABELS[track]}
                      </option>
                    ))}
                  </Select>
                </FormField>
                <FormField id="ctr-invite-tz" label="Timezone (IANA)" required>
                  <Input
                    id="ctr-invite-tz"
                    value={inviteTimezone}
                    onChange={(e) => setInviteTimezone(e.target.value)}
                    placeholder="America/Toronto or Africa/Nairobi"
                    required
                  />
                </FormField>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <FormField id="ctr-invite-skills" label="Skills (comma-separated)">
                  <Input
                    id="ctr-invite-skills"
                    value={inviteSkillsText}
                    onChange={(e) => setInviteSkillsText(e.target.value)}
                    placeholder="QuickBooks Online, Grant compliance, Fund accounting"
                  />
                </FormField>
                <FormField id="ctr-invite-availability" label="Availability">
                  <Input
                    id="ctr-invite-availability"
                    value={inviteAvailability}
                    onChange={(e) => setInviteAvailability(e.target.value)}
                    placeholder="20 hrs/week"
                  />
                </FormField>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <FormField
                  id="ctr-invite-rate"
                  label="Initial hourly rate (Admin-only)"
                  hint="Stored strictly in integer minor units (e.g. 75.00 -> 7500). Hidden from contractor."
                >
                  <Input
                    id="ctr-invite-rate"
                    inputMode="decimal"
                    value={inviteRateInput}
                    onChange={(e) => setInviteRateInput(e.target.value)}
                    placeholder="75.00"
                  />
                </FormField>
                <FormField id="ctr-invite-currency" label="Currency">
                  <Select
                    id="ctr-invite-currency"
                    value={inviteCurrency}
                    onChange={(e) => setInviteCurrency(e.target.value as CurrencyCode)}
                  >
                    {SUPPORTED_CURRENCIES.map((code) => (
                      <option key={code} value={code}>
                        {code}
                      </option>
                    ))}
                  </Select>
                </FormField>
              </div>

              <FormField id="ctr-invite-notes" label="Initial admin notes (Admin-only)">
                <Textarea
                  id="ctr-invite-notes"
                  rows={3}
                  value={inviteNotes}
                  onChange={(e) => setInviteNotes(e.target.value)}
                  placeholder="Optional reference check summary or onboarding plan..."
                />
              </FormField>

              <div className="flex flex-wrap gap-3">
                <Button type="submit" disabled={submittingInvite}>
                  {submittingInvite ? "Provisioning invite..." : "Send Portal Invite"}
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setShowInviteForm(false)}
                  disabled={submittingInvite}
                >
                  Cancel
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <div className="flex flex-col gap-3 rounded-xl border border-border-soft bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        {isAdmin ? (
          <div className="flex flex-wrap gap-2" role="tablist" aria-label="Contractor module views">
            <Button
              type="button"
              role="tab"
              aria-selected={activeTab === "roster"}
              variant={activeTab === "roster" ? "primary" : "secondary"}
              size="sm"
              onClick={() => setActiveTab("roster")}
            >
              Contractor Roster ({contractors.length})
            </Button>
            <Button
              type="button"
              role="tab"
              aria-selected={activeTab === "applications"}
              variant={activeTab === "applications" ? "primary" : "secondary"}
              size="sm"
              onClick={() => setActiveTab("applications")}
            >
              Website Applications ({applications.length})
            </Button>
          </div>
        ) : (
          <p className="text-sm font-semibold text-navy">
            Active &amp; Onboarding Roster ({contractors.length})
          </p>
        )}

        <div className="relative w-full sm:w-72">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-ink"
            aria-hidden="true"
          />
          <Input
            aria-label="Search contractors or applications"
            placeholder="Search name, skill, or track..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9"
          />
        </div>
      </div>

      {(!isAdmin || activeTab === "roster") && (
        <section aria-label="Contractor roster" className="space-y-4">
          <h2 className="font-heading text-lg font-bold text-navy">
            {isAdmin ? "Contractor Roster" : "Shared Contractor Directory"}
          </h2>

          {filteredContractors.length === 0 ? (
            <Card className="border-border-soft bg-white">
              <CardContent className="py-10 text-center text-sm text-muted-ink">
                No contractors match the current search criteria.
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {filteredContractors.map((ctr) => {
                const displayName = ctr.profile_name ?? "Shared Contractor";
                return (
                  <Card key={ctr.id} className="border-border-soft bg-white">
                    <CardHeader className="pb-3">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <CardTitle className="text-lg">{displayName}</CardTitle>
                          {isAdmin && ctr.profile_email && (
                            <CardDescription className="mt-0.5">
                              {ctr.profile_email}
                              {ctr.profile_timezone ? ` • ${ctr.profile_timezone}` : ""}
                            </CardDescription>
                          )}
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          <Badge variant="mist">{TRACK_LABELS[ctr.primary_track]}</Badge>
                          <Badge className={CONTRACTOR_STATUS_STYLES[ctr.status]}>
                            {ctr.status}
                          </Badge>
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-3 text-sm">
                      <div className="flex flex-wrap gap-1.5">
                        <Badge
                          variant={ctr.agreement_signed ? "blue" : "mist"}
                          className={
                            ctr.agreement_signed
                              ? "border-emerald-300 bg-emerald-50 text-emerald-900"
                              : undefined
                          }
                        >
                          <ShieldCheck className="mr-1 h-3 w-3" aria-hidden="true" />
                          Agreement: {ctr.agreement_signed ? "Signed" : "Pending"}
                        </Badge>
                        <Badge
                          variant={ctr.confidentiality_signed ? "blue" : "mist"}
                          className={
                            ctr.confidentiality_signed
                              ? "border-emerald-300 bg-emerald-50 text-emerald-900"
                              : undefined
                          }
                        >
                          Confidentiality: {ctr.confidentiality_signed ? "Signed" : "Pending"}
                        </Badge>
                      </div>

                      <div className="space-y-1 text-xs text-muted-ink">
                        <p>
                          <span className="font-semibold text-navy">Availability:</span>{" "}
                          {ctr.availability || "Not specified"}
                        </p>
                        <p>
                          <span className="font-semibold text-navy">Skills:</span>{" "}
                          {ctr.skills.length > 0 ? ctr.skills.join(", ") : "None listed"}
                        </p>
                        {isAdmin && (
                          <p>
                            <span className="font-semibold text-navy">Hourly rate (Admin):</span>{" "}
                            {formatMoneyMinor(ctr.hourly_rate_minor, ctr.currency_code)}
                          </p>
                        )}
                      </div>

                      {isAdmin && (
                        <div className="pt-1">
                          <Link
                            href={`/portal/contractors/${ctr.id}`}
                            prefetch={false}
                            className={buttonVariants({ variant: "secondary", size: "sm" })}
                          >
                            Manage Contractor Record
                          </Link>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </section>
      )}

      {isAdmin && activeTab === "applications" && (
        <section aria-label="Website contractor applications" className="space-y-4">
          <h2 className="font-heading text-lg font-bold text-navy">
            Website Contractor Applications
          </h2>

          {filteredApplications.length === 0 ? (
            <Card className="border-border-soft bg-white">
              <CardContent className="py-10 text-center text-sm text-muted-ink">
                No contractor applications match your search.
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              {filteredApplications.map((app) => {
                const isBusy = busyId === app.id;
                return (
                  <Card key={app.id} className="border-border-soft bg-white">
                    <CardHeader className="pb-3">
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <CardTitle className="text-lg">{app.full_name}</CardTitle>
                            <Badge variant="mist">{TRACK_LABELS[app.primary_track]}</Badge>
                            <Badge className={APPLICATION_STATUS_STYLES[app.status]}>
                              {app.status}
                            </Badge>
                          </div>
                          <CardDescription>
                            {app.email}
                            {app.phone ? ` • ${app.phone}` : ""} • {app.country}
                            {app.timezone ? ` (${app.timezone})` : ""} • Submitted{" "}
                            {formatDateInTimezone(app.created_at, viewerTimezone)}
                          </CardDescription>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <label htmlFor={`app-status-${app.id}`} className="sr-only">
                            Status for {app.full_name}
                          </label>
                          <Select
                            id={`app-status-${app.id}`}
                            value={app.status}
                            disabled={isBusy}
                            onChange={(e) =>
                              void handleApplicationStageChange(
                                app.id,
                                e.target.value as ContractorApplicationStatus
                              )
                            }
                            className="w-36"
                          >
                            {CONTRACTOR_APPLICATION_STATUSES.map((statusOption) => (
                              <option key={statusOption} value={statusOption}>
                                {statusOption}
                              </option>
                            ))}
                          </Select>

                          {app.converted_contractor_id ? (
                            <Link
                              href={`/portal/contractors/${app.converted_contractor_id}`}
                              prefetch={false}
                              className={buttonVariants({ variant: "secondary", size: "sm" })}
                            >
                              View Contractor
                            </Link>
                          ) : (
                            <Button
                              type="button"
                              size="sm"
                              disabled={isBusy}
                              onClick={() => startInviteFromApplication(app)}
                            >
                              <UserPlus className="h-4 w-4" aria-hidden="true" />
                              Invite &amp; Onboard
                            </Button>
                          )}

                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            aria-label={`Remove application from ${app.full_name}`}
                            disabled={isBusy}
                            onClick={() => void handleArchiveApplication(app)}
                          >
                            <Trash2 className="h-4 w-4 text-muted-ink" aria-hidden="true" />
                          </Button>
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-2 text-sm text-ink">
                      <p className="whitespace-pre-wrap rounded-lg border border-border-soft bg-mist/60 p-3">
                        {app.cover_note}
                      </p>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-ink">
                        <span>
                          <strong className="text-navy">Availability:</strong> {app.availability}
                        </span>
                        {app.years_experience && (
                          <span>
                            <strong className="text-navy">Experience:</strong>{" "}
                            {app.years_experience}
                          </span>
                        )}
                        {app.skills.length > 0 && (
                          <span>
                            <strong className="text-navy">Skills:</strong> {app.skills.join(", ")}
                          </span>
                        )}
                        {app.portfolio_url && (
                          <a
                            href={app.portfolio_url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 font-medium text-blue-strong hover:underline"
                          >
                            Portfolio <ExternalLink className="h-3 w-3" aria-hidden="true" />
                          </a>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
