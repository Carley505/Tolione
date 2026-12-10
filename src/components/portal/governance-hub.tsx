"use client";

import * as React from "react";
import { Download, Search, ShieldAlert, ShieldCheck, UserCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { formatDateInTimezone } from "@/lib/formatters";
import type { PortalGovernanceSummary } from "@/lib/portal/phase4-queries";

export interface GovernancePrivacyDirectory {
  organisations: Array<{ id: string; name: string }>;
  leads: Array<{ id: string; label: string }>;
  applications: Array<{ id: string; label: string }>;
}

interface GovernanceHubProps {
  summary: PortalGovernanceSummary;
  viewerTimezone: string;
  privacyDirectory: GovernancePrivacyDirectory;
}

export function GovernanceHub({
  summary,
  viewerTimezone,
  privacyDirectory,
}: GovernanceHubProps) {
  const [actionQuery, setActionQuery] = React.useState("");
  const [entityTypeFilter, setEntityTypeFilter] = React.useState("all");
  const [showAllLogs, setShowAllLogs] = React.useState(false);

  // DSAR Export state
  const [dsarEmail, setDsarEmail] = React.useState("");
  const [dsarOrgId, setDsarOrgId] = React.useState("");
  const [dsarBusy, setDsarBusy] = React.useState(false);
  const [privacyError, setPrivacyError] = React.useState<string | null>(null);
  const [privacyNotice, setPrivacyNotice] = React.useState<string | null>(null);

  // Privacy Erasure state
  const [leadsList, setLeadsList] = React.useState(privacyDirectory.leads);
  const [appsList, setAppsList] = React.useState(privacyDirectory.applications);
  const [erasureType, setErasureType] = React.useState<"lead" | "contractor_application">("lead");
  const [erasureTargetId, setErasureTargetId] = React.useState(
    privacyDirectory.leads[0]?.id ?? ""
  );
  const [erasureReason, setErasureReason] = React.useState("");
  const [confirmErasure, setConfirmErasure] = React.useState(false);
  const [erasureBusy, setErasureBusy] = React.useState(false);

  const { metrics, auditEntries } = summary;

  const entityTypes = React.useMemo(() => {
    const types = new Set<string>();
    for (const row of auditEntries) types.add(row.entity_type);
    return Array.from(types).sort();
  }, [auditEntries]);

  const filteredLogs = auditEntries.filter((entry) => {
    if (entityTypeFilter !== "all" && entry.entity_type !== entityTypeFilter) {
      return false;
    }
    if (actionQuery.trim()) {
      const q = actionQuery.trim().toLowerCase();
      const hay = `${entry.action} ${entry.entity_type} ${entry.actor_name ?? ""} ${entry.actor_role ?? ""}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const visibleLogs = showAllLogs ? filteredLogs : filteredLogs.slice(0, 25);

  const activeErasureOptions = erasureType === "lead" ? leadsList : appsList;

  async function handleDsarExport(e: React.FormEvent) {
    e.preventDefault();
    setPrivacyError(null);
    setPrivacyNotice(null);

    if (!dsarEmail.trim() && !dsarOrgId) {
      setPrivacyError("Enter a data subject email or select a client organisation to export.");
      return;
    }

    setDsarBusy(true);
    try {
      const qs = new URLSearchParams();
      if (dsarEmail.trim()) qs.set("email", dsarEmail.trim());
      if (dsarOrgId) qs.set("organisationId", dsarOrgId);
      const res = await fetch(`/api/portal/governance/privacy/export?${qs.toString()}`, {
        cache: "no-store",
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { error?: string } | null;
        setPrivacyError(body?.error || "Failed generating DSAR privacy export.");
        return;
      }

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `tolione-privacy-export-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      setPrivacyNotice("Downloaded signed-in DSAR privacy export JSON bundle.");
    } catch {
      setPrivacyError("Network error downloading DSAR export bundle.");
    } finally {
      setDsarBusy(false);
    }
  }

  async function handleErasureSubmit() {
    setPrivacyError(null);
    setPrivacyNotice(null);
    if (!erasureTargetId || erasureReason.trim().length < 4) {
      setPrivacyError("Select a record and enter a documented privacy reason (min 4 chars).");
      setConfirmErasure(false);
      return;
    }

    setErasureBusy(true);
    try {
      const res = await fetch("/api/portal/governance/privacy/erasure", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetType: erasureType,
          targetId: erasureTargetId,
          reason: erasureReason.trim(),
        }),
      });
      const data = (await res.json()) as { error?: string; id?: string };
      if (!res.ok) {
        setPrivacyError(data.error || "Failed executing PII erasure.");
        return;
      }

      if (erasureType === "lead") {
        const next = leadsList.filter((item) => item.id !== erasureTargetId);
        setLeadsList(next);
        setErasureTargetId(next[0]?.id ?? "");
      } else {
        const next = appsList.filter((item) => item.id !== erasureTargetId);
        setAppsList(next);
        setErasureTargetId(next[0]?.id ?? "");
      }

      setErasureReason("");
      setConfirmErasure(false);
      setPrivacyNotice(
        `Erased PII on ${erasureType === "lead" ? "lead enquiry" : "contractor application"} ${erasureTargetId.slice(0, 8)} and wrote an immutable audit entry.`
      );
    } catch {
      setPrivacyError("Network error completing PII erasure.");
    } finally {
      setErasureBusy(false);
    }
  }

  const exportParams = new URLSearchParams();
  if (actionQuery.trim()) exportParams.set("action", actionQuery.trim());
  if (entityTypeFilter !== "all") exportParams.set("entityType", entityTypeFilter);
  const exportHref = `/api/portal/governance/audit/export${
    exportParams.toString() ? `?${exportParams.toString()}` : ""
  }`;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-heading text-2xl font-bold tracking-tight text-navy sm:text-3xl">
            Internal Governance &amp; Audit Trail
          </h1>
          <p className="mt-1 text-sm text-muted-ink">
            Append-only security event log, operational SLA oversight, and privacy readiness
            restricted strictly to MFA-verified Administrators.
          </p>
        </div>

        <a
          href={exportHref}
          className={buttonVariants({ variant: "secondary", size: "sm" })}
        >
          <Download className="h-4 w-4" aria-hidden="true" />
          Export Audit CSV
        </a>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="border-border-soft bg-white">
          <CardHeader className="pb-2">
            <CardDescription>Overdue SLA Tasks</CardDescription>
            <CardTitle className="text-3xl">{metrics.overdueTasksCount}</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-ink">
            Incomplete tasks past UTC deadline
          </CardContent>
        </Card>
        <Card className="border-border-soft bg-white">
          <CardHeader className="pb-2">
            <CardDescription>Open Document Requests</CardDescription>
            <CardTitle className="text-3xl">{metrics.openDocRequestsCount}</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-ink">
            Pending client upload or team review
          </CardContent>
        </Card>
        <Card className="border-border-soft bg-white">
          <CardHeader className="pb-2">
            <CardDescription>Quarantined Files</CardDescription>
            <CardTitle className="text-3xl">{metrics.quarantinedDocumentsCount}</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-ink">
            Blocked from signed URL downloads
          </CardContent>
        </Card>
        <Card className="border-border-soft bg-white">
          <CardHeader className="pb-2">
            <CardDescription>Agreements Pending</CardDescription>
            <CardTitle className="text-3xl">
              {metrics.activeContractorsMissingAgreements}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-ink">
            Contractors missing contract or NDA
          </CardContent>
        </Card>
      </div>

      <Card className="border-border-soft bg-white">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <ShieldCheck className="h-5 w-5 text-blue-strong" aria-hidden="true" />
            Security, Privacy &amp; Storage Safeguards (Brief §9)
          </CardTitle>
          <CardDescription>
            Active controls covering Kenya Data Protection Act, Canadian PIPEDA, and US nonprofit
            confidentiality rules.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 text-xs sm:grid-cols-2 lg:grid-cols-3">
          <div className="rounded-lg border border-border-soft bg-mist/50 p-3">
            <p className="font-semibold text-navy">Row Level Security &amp; AAL2</p>
            <p className="mt-1 text-muted-ink">
              All portal tables deny by default and enforce TOTP MFA (AAL2) for Admin, Staff, and
              Contractors.
            </p>
          </div>
          <div className="rounded-lg border border-border-soft bg-mist/50 p-3">
            <p className="font-semibold text-navy">Private Storage &amp; Checksums</p>
            <p className="mt-1 text-muted-ink">
              The private client-documents bucket rejects non-allowlisted MIME types, enforces a 25
              MiB limit, computes SHA-256 hashes, and issues 60s signed URLs.
            </p>
          </div>
          <div className="rounded-lg border border-border-soft bg-mist/50 p-3">
            <p className="font-semibold text-navy">Data Minimisation &amp; Export</p>
            <p className="mt-1 text-muted-ink">
              No payment card, bank account, or national ID numbers stored; every audit export and
              file download is logged immutably.
            </p>
          </div>
        </CardContent>
      </Card>

      <Card className="border-border-soft bg-white">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <UserCheck className="h-5 w-5 text-blue-strong" aria-hidden="true" />
            Data Subject Privacy Requests (DSAR Export &amp; Redaction)
          </CardTitle>
          <CardDescription>
            Export portable JSON records for a person or client organisation, or permanently redact
            public form PII (Kenya DPA 2019 &amp; PIPEDA).
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {privacyError && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900"
            >
              {privacyError}
            </div>
          )}
          {privacyNotice && (
            <div
              role="status"
              className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-950"
            >
              {privacyNotice}
            </div>
          )}

          <div className="grid gap-6 lg:grid-cols-2">
            <form
              onSubmit={handleDsarExport}
              className="space-y-3 rounded-xl border border-border-soft bg-mist/40 p-4"
            >
              <h3 className="text-sm font-semibold text-navy">
                1. Data Subject Access Export (JSON)
              </h3>
              <div className="space-y-1.5">
                <label htmlFor="dsar-email" className="text-xs font-semibold text-navy">
                  Subject Email (matches profiles, contacts, leads, applications)
                </label>
                <Input
                  id="dsar-email"
                  type="email"
                  placeholder="person@organization.org"
                  value={dsarEmail}
                  onChange={(e) => setDsarEmail(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="dsar-org" className="text-xs font-semibold text-navy">
                  Optional Client Organisation
                </label>
                <Select
                  id="dsar-org"
                  value={dsarOrgId}
                  onChange={(e) => setDsarOrgId(e.target.value)}
                >
                  <option value="">None (search by email only)</option>
                  {privacyDirectory.organisations.map((org) => (
                    <option key={org.id} value={org.id}>
                      {org.name}
                    </option>
                  ))}
                </Select>
              </div>
              <Button type="submit" variant="secondary" size="sm" disabled={dsarBusy}>
                <Download className="h-4 w-4" aria-hidden="true" />
                {dsarBusy ? "Preparing JSON..." : "Download DSAR Bundle"}
              </Button>
            </form>

            <div className="space-y-3 rounded-xl border border-border-soft bg-mist/40 p-4">
              <h3 className="flex items-center gap-1.5 text-sm font-semibold text-navy">
                <ShieldAlert className="h-4 w-4 text-amber-800" aria-hidden="true" />
                2. Public Submission PII Erasure
              </h3>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label htmlFor="erasure-type" className="text-xs font-semibold text-navy">
                    Submission Type
                  </label>
                  <Select
                    id="erasure-type"
                    value={erasureType}
                    onChange={(e) => {
                      const nextType = e.target.value as "lead" | "contractor_application";
                      setErasureType(nextType);
                      setConfirmErasure(false);
                      setErasureTargetId(
                        (nextType === "lead" ? leadsList[0]?.id : appsList[0]?.id) ?? ""
                      );
                    }}
                  >
                    <option value="lead">Discovery Lead Enquiry</option>
                    <option value="contractor_application">Contractor Application</option>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="erasure-record" className="text-xs font-semibold text-navy">
                    Record to Redact
                  </label>
                  <Select
                    id="erasure-record"
                    value={erasureTargetId}
                    onChange={(e) => {
                      setErasureTargetId(e.target.value);
                      setConfirmErasure(false);
                    }}
                  >
                    {activeErasureOptions.length === 0 ? (
                      <option value="">No unredacted records</option>
                    ) : (
                      activeErasureOptions.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.label}
                        </option>
                      ))
                    )}
                  </Select>
                </div>
              </div>
              <div className="space-y-1.5">
                <label htmlFor="erasure-reason" className="text-xs font-semibold text-navy">
                  Audit Justification
                </label>
                <Input
                  id="erasure-reason"
                  placeholder="Verified requestor email asking to delete enquiry data"
                  value={erasureReason}
                  onChange={(e) => setErasureReason(e.target.value)}
                />
              </div>
              {confirmErasure ? (
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    disabled={erasureBusy}
                    onClick={handleErasureSubmit}
                    className="bg-red-800 text-white hover:bg-red-900"
                  >
                    {erasureBusy ? "Erasing..." : "Confirm Permanent Redaction"}
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={erasureBusy}
                    onClick={() => setConfirmErasure(false)}
                  >
                    Cancel
                  </Button>
                </div>
              ) : (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={!erasureTargetId || erasureReason.trim().length < 4}
                  onClick={() => setConfirmErasure(true)}
                >
                  Erase Submission PII
                </Button>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="border-border-soft bg-white">
        <CardHeader className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle>Immutable Audit Trail ({filteredLogs.length})</CardTitle>
              <CardDescription>
                Protected by append-only Postgres triggers (UPDATE and DELETE operations rejected).
              </CardDescription>
            </div>
            <div className="flex flex-wrap gap-2">
              <div className="relative w-full sm:w-56">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-ink"
                  aria-hidden="true"
                />
                <Input
                  aria-label="Filter audit events"
                  placeholder="Search action or actor..."
                  value={actionQuery}
                  onChange={(e) => setActionQuery(e.target.value)}
                  className="pl-9"
                />
              </div>
              <div>
                <label htmlFor="audit-entity-filter" className="sr-only">
                  Filter by entity type
                </label>
                <Select
                  id="audit-entity-filter"
                  value={entityTypeFilter}
                  onChange={(e) => setEntityTypeFilter(e.target.value)}
                  className="w-44"
                >
                  <option value="all">All entity types</option>
                  {entityTypes.map((et) => (
                    <option key={et} value={et}>
                      {et}
                    </option>
                  ))}
                </Select>
              </div>
            </div>
          </div>
        </CardHeader>

        <CardContent>
          {filteredLogs.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-ink">
              No audit records match the active filter.
            </p>
          ) : (
            <div
              tabIndex={0}
              role="region"
              aria-label="Audit trail events"
              className="overflow-x-auto rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-strong focus-visible:ring-offset-2"
            >
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-border-soft text-muted-ink">
                    <th className="py-2.5 pr-3 font-semibold text-navy">Timestamp</th>
                    <th className="py-2.5 pr-3 font-semibold text-navy">Action</th>
                    <th className="py-2.5 pr-3 font-semibold text-navy">Actor</th>
                    <th className="py-2.5 pr-3 font-semibold text-navy">Entity</th>
                    <th className="py-2.5 font-semibold text-navy">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-soft">
                  {visibleLogs.map((entry) => (
                    <tr key={entry.id}>
                      <td className="whitespace-nowrap py-2.5 pr-3 text-muted-ink">
                        {formatDateInTimezone(entry.created_at, viewerTimezone, true)}
                      </td>
                      <td className="py-2.5 pr-3">
                        <Badge variant="mist">{entry.action}</Badge>
                      </td>
                      <td className="py-2.5 pr-3 text-ink">
                        {entry.actor_name ?? entry.actor_role ?? "System"}
                      </td>
                      <td className="py-2.5 pr-3 text-muted-ink">{entry.entity_type}</td>
                      <td className="max-w-xs truncate py-2.5 font-mono text-[11px] text-muted-ink">
                        {JSON.stringify(entry.metadata)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {filteredLogs.length > 25 && (
            <div className="mt-4 flex items-center justify-between border-t border-border-soft pt-3 text-xs text-muted-ink">
              <span>
                Showing {visibleLogs.length} of {filteredLogs.length} filtered audit entries.
              </span>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setShowAllLogs((p) => !p)}
              >
                {showAllLogs ? "Show latest 25" : `Show all (${filteredLogs.length})`}
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
