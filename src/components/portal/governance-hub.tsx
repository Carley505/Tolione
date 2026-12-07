"use client";

import * as React from "react";
import { Download, Search, ShieldCheck } from "lucide-react";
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

interface GovernanceHubProps {
  summary: PortalGovernanceSummary;
  viewerTimezone: string;
}

export function GovernanceHub({ summary, viewerTimezone }: GovernanceHubProps) {
  const [actionQuery, setActionQuery] = React.useState("");
  const [entityTypeFilter, setEntityTypeFilter] = React.useState("all");
  const [showAllLogs, setShowAllLogs] = React.useState(false);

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
