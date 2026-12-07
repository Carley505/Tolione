"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Lock,
  ShieldOff,
} from "lucide-react";
import { FormField } from "@/components/forms/form-field";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  formatDateInTimezone,
  formatMinorInputValue,
  formatMoneyMinor,
  normalizeStringList,
  parseMajorToMinor,
  SUPPORTED_CURRENCIES,
  type CurrencyCode,
} from "@/lib/formatters";
import {
  CONTRACTOR_STATUSES,
  CONTRACTOR_TRACKS,
  type ContractorStatus,
  type ContractorTrack,
} from "@/lib/validations/portal-phase3";

interface ContractorDetailWorkspaceProps {
  contractor: {
    id: string;
    profile_id: string;
    primary_track: ContractorTrack;
    skills: string[];
    availability: string;
    agreement_signed: boolean;
    confidentiality_signed: boolean;
    status: ContractorStatus;
    created_at: string;
    updated_at: string;
  };
  profile: {
    id: string;
    full_name: string;
    email: string;
    timezone: string;
    is_active: boolean;
    offboarded_at: string | null;
  } | null;
  adminRecord: {
    hourly_rate_minor: number | null;
    currency_code: CurrencyCode;
    internal_notes: string;
    mentoring_notes: string;
    performance_notes: string;
  };
  assignments: Array<{
    id: string;
    organisation_id: string;
    organisation_name: string;
    assignment_role: string;
    is_active: boolean;
  }>;
  viewerTimezone: string;
}

export function ContractorDetailWorkspace({
  contractor,
  profile,
  adminRecord,
  assignments,
  viewerTimezone,
}: ContractorDetailWorkspaceProps) {
  const router = useRouter();

  // Operational onboarding fields
  const [primaryTrack, setPrimaryTrack] = React.useState<ContractorTrack>(
    contractor.primary_track
  );
  const [status, setStatus] = React.useState<ContractorStatus>(contractor.status);
  const [availability, setAvailability] = React.useState(contractor.availability);
  const [skillsText, setSkillsText] = React.useState(contractor.skills.join(", "));
  const [agreementSigned, setAgreementSigned] = React.useState(contractor.agreement_signed);
  const [confidentialitySigned, setConfidentialitySigned] = React.useState(
    contractor.confidentiality_signed
  );

  // Admin-only compensation & notes fields
  const [rateInput, setRateInput] = React.useState(
    formatMinorInputValue(adminRecord.hourly_rate_minor)
  );
  const [currencyCode, setCurrencyCode] = React.useState<CurrencyCode>(adminRecord.currency_code);
  const [internalNotes, setInternalNotes] = React.useState(adminRecord.internal_notes);
  const [mentoringNotes, setMentoringNotes] = React.useState(adminRecord.mentoring_notes);
  const [performanceNotes, setPerformanceNotes] = React.useState(adminRecord.performance_notes);

  // Two-step instant offboarding state
  const [confirmOffboardOpen, setConfirmOffboardOpen] = React.useState(false);
  const [offboardReason, setOffboardReason] = React.useState("");

  const [savingSection, setSavingSection] = React.useState<
    null | "profile" | "admin-record" | "offboard"
  >(null);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [statusMessage, setStatusMessage] = React.useState<string | null>(null);

  const isOffboarded =
    contractor.status === "offboarded" ||
    (profile !== null && (!profile.is_active || profile.offboarded_at !== null));

  async function handleSaveOperationalProfile(event: React.FormEvent) {
    event.preventDefault();
    setSavingSection("profile");
    setErrorMessage(null);
    setStatusMessage(null);

    try {
      const response = await fetch(`/api/portal/contractors/${contractor.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          primaryTrack,
          status,
          availability: availability.trim(),
          skills: normalizeStringList(skillsText),
          agreementSigned,
          confidentialitySigned,
        }),
      });

      const payload = (await response.json()) as { error?: string };
      if (!response.ok) {
        setErrorMessage(payload.error ?? "Failed updating contractor onboarding record.");
        return;
      }

      setStatusMessage("Contractor track, onboarding checklist, and status saved.");
      router.refresh();
    } catch {
      setErrorMessage("Network error saving contractor onboarding record.");
    } finally {
      setSavingSection(null);
    }
  }

  async function handleSaveAdminRecord(event: React.FormEvent) {
    event.preventDefault();
    setErrorMessage(null);
    setStatusMessage(null);

    let hourlyRateMinor: number | null = null;
    if (rateInput.trim()) {
      hourlyRateMinor = parseMajorToMinor(rateInput);
      if (hourlyRateMinor === null) {
        setErrorMessage("Enter a valid numeric hourly rate (for example 85.50), or clear the field.");
        return;
      }
    }

    setSavingSection("admin-record");
    try {
      const response = await fetch(`/api/portal/contractors/${contractor.id}/admin-record`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          hourlyRateMinor,
          currencyCode,
          internalNotes: internalNotes.trim(),
          mentoringNotes: mentoringNotes.trim(),
          performanceNotes: performanceNotes.trim(),
        }),
      });

      const payload = (await response.json()) as { error?: string };
      if (!response.ok) {
        setErrorMessage(payload.error ?? "Failed saving admin-only contractor record.");
        return;
      }

      setStatusMessage("Admin-only hourly rate and internal mentoring/performance notes saved.");
      router.refresh();
    } catch {
      setErrorMessage("Network error saving admin-only contractor record.");
    } finally {
      setSavingSection(null);
    }
  }

  async function handleOffboard() {
    setSavingSection("offboard");
    setErrorMessage(null);
    setStatusMessage(null);

    try {
      const response = await fetch(`/api/portal/contractors/${contractor.id}/offboard`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: offboardReason.trim() }),
      });

      const payload = (await response.json()) as { error?: string };
      if (!response.ok) {
        setErrorMessage(payload.error ?? "Failed offboarding contractor.");
        return;
      }

      setStatus("offboarded");
      setConfirmOffboardOpen(false);
      setStatusMessage(
        "Contractor offboarded: portal access revoked, active assignments deactivated, and session banned."
      );
      router.refresh();
    } catch {
      setErrorMessage("Network error offboarding contractor.");
    } finally {
      setSavingSection(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Link
          href="/portal/contractors"
          prefetch={false}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-strong hover:underline"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Contractors
        </Link>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="font-heading text-2xl font-bold tracking-tight text-navy sm:text-3xl">
              {profile?.full_name ?? "Contractor Record"}
            </h1>
            <p className="mt-1 text-sm text-muted-ink">
              {profile?.email ?? "No email on record"} • {profile?.timezone ?? "UTC"} • Added{" "}
              {formatDateInTimezone(contractor.created_at, viewerTimezone)}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Badge variant={isOffboarded ? "mist" : "blue"}>
              {isOffboarded ? "Access Revoked" : "Active Account"}
            </Badge>
            <Badge variant="mist">{contractor.status}</Badge>
          </div>
        </div>
      </div>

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

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="border-border-soft bg-white">
          <CardHeader>
            <CardTitle>Onboarding, Agreements &amp; Capabilities</CardTitle>
            <CardDescription>
              Track, skills, availability, and signed compliance milestones.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSaveOperationalProfile} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <FormField id="ctr-detail-track" label="Primary track">
                  <Select
                    id="ctr-detail-track"
                    value={primaryTrack}
                    onChange={(e) => setPrimaryTrack(e.target.value as ContractorTrack)}
                  >
                    {CONTRACTOR_TRACKS.map((track) => (
                      <option key={track} value={track}>
                        {track}
                      </option>
                    ))}
                  </Select>
                </FormField>

                <FormField id="ctr-detail-status" label="Contractor status">
                  <Select
                    id="ctr-detail-status"
                    value={status}
                    onChange={(e) => setStatus(e.target.value as ContractorStatus)}
                  >
                    {CONTRACTOR_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </Select>
                </FormField>
              </div>

              <FormField id="ctr-detail-availability" label="Availability">
                <Input
                  id="ctr-detail-availability"
                  value={availability}
                  onChange={(e) => setAvailability(e.target.value)}
                  placeholder="25 hrs/week"
                />
              </FormField>

              <FormField id="ctr-detail-skills" label="Skills (comma-separated)">
                <Input
                  id="ctr-detail-skills"
                  value={skillsText}
                  onChange={(e) => setSkillsText(e.target.value)}
                  placeholder="Nonprofit accounting, Grant budgets"
                />
              </FormField>

              <div className="space-y-2 rounded-lg border border-border-soft bg-mist/50 p-3">
                <label className="flex items-center gap-2.5 text-sm font-medium text-navy">
                  <input
                    type="checkbox"
                    checked={agreementSigned}
                    onChange={(e) => setAgreementSigned(e.target.checked)}
                    className="h-4 w-4 rounded border-border-soft text-navy focus:ring-blue-strong"
                  />
                  Contractor agreement signed
                </label>
                <label className="flex items-center gap-2.5 text-sm font-medium text-navy">
                  <input
                    type="checkbox"
                    checked={confidentialitySigned}
                    onChange={(e) => setConfidentialitySigned(e.target.checked)}
                    className="h-4 w-4 rounded border-border-soft text-navy focus:ring-blue-strong"
                  />
                  Confidentiality &amp; data protection agreement signed
                </label>
              </div>

              <Button type="submit" disabled={savingSection !== null}>
                {savingSection === "profile" ? "Saving..." : "Save Onboarding Profile"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card className="border-amber-200/80 bg-white">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2">
                <Lock className="h-4 w-4 text-amber-800" aria-hidden="true" />
                Admin-Only Compensation &amp; Notes
              </CardTitle>
              <Badge className="border-amber-300 bg-amber-50 text-amber-950">
                Admin Restricted
              </Badge>
            </div>
            <CardDescription>
              Stored in separate RLS-protected `contractor_admin_records`. Current rate:{" "}
              <strong>
                {formatMoneyMinor(adminRecord.hourly_rate_minor, adminRecord.currency_code)}
              </strong>
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSaveAdminRecord} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <FormField id="ctr-admin-rate" label="Hourly rate">
                  <Input
                    id="ctr-admin-rate"
                    inputMode="decimal"
                    value={rateInput}
                    onChange={(e) => setRateInput(e.target.value)}
                    placeholder="85.00"
                  />
                </FormField>

                <FormField id="ctr-admin-currency" label="Currency">
                  <Select
                    id="ctr-admin-currency"
                    value={currencyCode}
                    onChange={(e) => setCurrencyCode(e.target.value as CurrencyCode)}
                  >
                    {SUPPORTED_CURRENCIES.map((code) => (
                      <option key={code} value={code}>
                        {code}
                      </option>
                    ))}
                  </Select>
                </FormField>
              </div>

              <FormField id="ctr-admin-internal-notes" label="Internal admin notes">
                <Textarea
                  id="ctr-admin-internal-notes"
                  rows={2}
                  value={internalNotes}
                  onChange={(e) => setInternalNotes(e.target.value)}
                />
              </FormField>

              <FormField id="ctr-admin-mentoring-notes" label="Mentoring notes">
                <Textarea
                  id="ctr-admin-mentoring-notes"
                  rows={2}
                  value={mentoringNotes}
                  onChange={(e) => setMentoringNotes(e.target.value)}
                />
              </FormField>

              <FormField id="ctr-admin-performance-notes" label="Performance notes">
                <Textarea
                  id="ctr-admin-performance-notes"
                  rows={2}
                  value={performanceNotes}
                  onChange={(e) => setPerformanceNotes(e.target.value)}
                />
              </FormField>

              <Button type="submit" disabled={savingSection !== null}>
                {savingSection === "admin-record"
                  ? "Saving..."
                  : "Save Admin Compensation & Notes"}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>

      <Card className="border-border-soft bg-white">
        <CardHeader>
          <CardTitle>Client Assignments ({assignments.length})</CardTitle>
          <CardDescription>
            Client organisations this contractor has been assigned to support. Assign contractors
            from each Client Organisation workspace.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {assignments.length === 0 ? (
            <p className="text-sm text-muted-ink">No client assignments recorded yet.</p>
          ) : (
            <ul className="divide-y divide-border-soft rounded-lg border border-border-soft">
              {assignments.map((a) => (
                <li
                  key={a.id}
                  className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm"
                >
                  <Link
                    href={`/portal/clients/${a.organisation_id}`}
                    prefetch={false}
                    className="font-semibold text-blue-strong hover:underline"
                  >
                    {a.organisation_name}
                  </Link>
                  <div className="flex items-center gap-2">
                    <Badge variant="mist">{a.assignment_role}</Badge>
                    <Badge variant={a.is_active ? "blue" : "mist"}>
                      {a.is_active ? "Active" : "Revoked"}
                    </Badge>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card className="border-rose-200 bg-rose-50/40">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-rose-950">
            <ShieldOff className="h-5 w-5 text-rose-700" aria-hidden="true" />
            Contractor Offboarding &amp; Immediate Access Revocation
          </CardTitle>
          <CardDescription className="text-rose-900/80">
            Immediately marks the contractor profile offboarded, deactivates all client
            assignments, revokes the Supabase Auth session, and records an immutable audit event.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {isOffboarded ? (
            <div className="rounded-lg border border-rose-200 bg-white px-4 py-3 text-sm text-rose-950">
              Access was revoked
              {profile?.offboarded_at
                ? ` on ${formatDateInTimezone(profile.offboarded_at, viewerTimezone, true)}`
                : ""}
              . To restore access later, issue a fresh invite from the Contractors directory.
            </div>
          ) : confirmOffboardOpen ? (
            <div className="space-y-4 rounded-lg border border-rose-300 bg-white p-4">
              <div className="flex items-start gap-2 text-sm text-rose-950">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-700" aria-hidden="true" />
                <p>
                  Confirm immediate offboarding for <strong>{profile?.full_name ?? "contractor"}</strong>.
                  Active portal sessions and assigned client access will terminate immediately.
                </p>
              </div>
              <FormField id="ctr-offboard-reason" label="Audit reason (optional)">
                <Input
                  id="ctr-offboard-reason"
                  value={offboardReason}
                  onChange={(e) => setOffboardReason(e.target.value)}
                  placeholder="Engagement concluded or access rotation"
                />
              </FormField>
              <div className="flex flex-wrap gap-3">
                <Button
                  type="button"
                  variant="primary"
                  className="bg-rose-700 text-white hover:bg-rose-800"
                  disabled={savingSection !== null}
                  onClick={() => void handleOffboard()}
                >
                  {savingSection === "offboard"
                    ? "Revoking Access..."
                    : "Confirm Immediate Offboard"}
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  disabled={savingSection !== null}
                  onClick={() => setConfirmOffboardOpen(false)}
                >
                  Cancel
                </Button>
              </div>
            </div>
          ) : (
            <Button
              type="button"
              variant="primary"
              className="bg-rose-700 text-white hover:bg-rose-800"
              onClick={() => setConfirmOffboardOpen(true)}
            >
              Offboard &amp; Revoke Access
            </Button>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
