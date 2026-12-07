"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Award, BarChart3, CalendarClock, Clock, Download } from "lucide-react";
import { FormField } from "@/components/forms/form-field";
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
import { formatDateInTimezone, formatMoneyMinor } from "@/lib/formatters";
import type { PortalReportsWorkspaceData } from "@/lib/portal/phase5-reports";
import {
  GRANT_STAGES,
  formatMinutesAsHours,
  type ReportType,
} from "@/lib/validations/portal-phase5";

interface ReportsHubProps {
  data: PortalReportsWorkspaceData;
  viewerTimezone: string;
  initialOrganisationId?: string;
  initialFrom?: string;
  initialTo?: string;
}

export function ReportsHub({
  data,
  viewerTimezone,
  initialOrganisationId = "",
  initialFrom = "",
  initialTo = "",
}: ReportsHubProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = React.useState<ReportType>("deadlines");
  const [organisationId, setOrganisationId] = React.useState(initialOrganisationId);
  const [fromDate, setFromDate] = React.useState(initialFrom);
  const [toDate, setToDate] = React.useState(initialTo);

  function buildFilterQuery(extra?: Record<string, string>) {
    const params = new URLSearchParams();
    if (organisationId) params.set("organisationId", organisationId);
    if (fromDate) params.set("from", fromDate);
    if (toDate) params.set("to", toDate);
    if (extra) {
      for (const [k, v] of Object.entries(extra)) params.set(k, v);
    }
    return params.toString();
  }

  function handleApplyFilters(event: React.FormEvent) {
    event.preventDefault();
    const qs = buildFilterQuery();
    router.push(`/portal/reports${qs ? `?${qs}` : ""}`);
  }

  const exportUrl = `/api/portal/reports/export?${buildFilterQuery({
    type: activeTab,
  })}`;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-heading text-2xl font-bold tracking-tight text-navy sm:text-3xl">
            Operational &amp; Grant Reports
          </h1>
          <p className="mt-1 text-sm text-muted-ink">
            Deadline reliability, contractor hours by client, and grant win metrics scoped strictly by role access and CSV-safe for spreadsheet exports.
          </p>
        </div>

        <a
          href={exportUrl}
          className={buttonVariants({ variant: "secondary", size: "sm" })}
        >
          <Download className="h-4 w-4" aria-hidden="true" />
          Export Active Report CSV
        </a>
      </div>

      {/* Filters */}
      <Card className="border-border-soft bg-white">
        <CardContent className="pt-6">
          <form
            onSubmit={handleApplyFilters}
            className="grid gap-4 sm:grid-cols-4 sm:items-end"
          >
            <FormField id="rep-org" label="Client Organisation">
              <Select
                id="rep-org"
                value={organisationId}
                onChange={(e) => setOrganisationId(e.target.value)}
              >
                <option value="">All Accessible Organisations</option>
                {data.organisations.map((org) => (
                  <option key={org.id} value={org.id}>
                    {org.name}
                  </option>
                ))}
              </Select>
            </FormField>

            <FormField id="rep-from" label="From Date">
              <Input
                id="rep-from"
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
              />
            </FormField>

            <FormField id="rep-to" label="To Date">
              <Input
                id="rep-to"
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
              />
            </FormField>

            <div className="flex gap-2">
              <Button type="submit" variant="primary" size="sm">
                Apply Filters
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  setOrganisationId("");
                  setFromDate("");
                  setToDate("");
                  router.push("/portal/reports");
                }}
              >
                Reset
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          size="sm"
          variant={activeTab === "deadlines" ? "primary" : "secondary"}
          onClick={() => setActiveTab("deadlines")}
        >
          <CalendarClock className="h-4 w-4" aria-hidden="true" />
          Deadline Performance
        </Button>
        <Button
          type="button"
          size="sm"
          variant={activeTab === "hours" ? "primary" : "secondary"}
          onClick={() => setActiveTab("hours")}
        >
          <Clock className="h-4 w-4" aria-hidden="true" />
          Hours by Client &amp; Contractor
        </Button>
        <Button
          type="button"
          size="sm"
          variant={activeTab === "grants" ? "primary" : "secondary"}
          onClick={() => setActiveTab("grants")}
        >
          <Award className="h-4 w-4" aria-hidden="true" />
          Grant Results
        </Button>
      </div>

      {activeTab === "deadlines" && (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-4">
            <Card className="border-border-soft bg-white">
              <CardHeader className="pb-2">
                <CardDescription>Total Tasks</CardDescription>
                <CardTitle className="text-2xl">{data.deadlines.totals.totalTasks}</CardTitle>
              </CardHeader>
            </Card>
            <Card className="border-border-soft bg-white">
              <CardHeader className="pb-2">
                <CardDescription>On-Time Completion Rate</CardDescription>
                <CardTitle className="text-2xl">
                  {data.deadlines.totals.onTimeRatePercent !== null
                    ? `${data.deadlines.totals.onTimeRatePercent}%`
                    : "—"}
                </CardTitle>
              </CardHeader>
            </Card>
            <Card className="border-border-soft bg-white">
              <CardHeader className="pb-2">
                <CardDescription>Currently Overdue</CardDescription>
                <CardTitle className="text-2xl">
                  {data.deadlines.totals.overdueOpen}
                </CardTitle>
              </CardHeader>
            </Card>
            <Card className="border-border-soft bg-white">
              <CardHeader className="pb-2">
                <CardDescription>Completed On Time</CardDescription>
                <CardTitle className="text-2xl">
                  {data.deadlines.totals.doneOnTime}
                </CardTitle>
              </CardHeader>
            </Card>
          </div>

          <Card className="border-border-soft bg-white">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <BarChart3 className="h-5 w-5 text-blue-strong" aria-hidden="true" />
                Deadline Reliability by Organisation
              </CardTitle>
            </CardHeader>
            <CardContent
              tabIndex={0}
              role="region"
              aria-label="Deadline reliability by organisation table"
              className="overflow-x-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-strong"
            >
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead>
                  <tr className="border-b border-border-soft text-xs font-semibold uppercase tracking-wide text-muted-ink">
                    <th className="py-2 pr-4">Organisation</th>
                    <th className="py-2 pr-4 text-right">Total</th>
                    <th className="py-2 pr-4 text-right">On Time</th>
                    <th className="py-2 pr-4 text-right">Completed Late</th>
                    <th className="py-2 pr-4 text-right">Overdue Open</th>
                    <th className="py-2 text-right">On-Time %</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-soft">
                  {data.deadlines.byOrganisation.map((row) => (
                    <tr key={row.organisation_id}>
                      <td className="py-3 pr-4 font-semibold text-navy">
                        {row.organisation_name}
                      </td>
                      <td className="py-3 pr-4 text-right">{row.totalTasks}</td>
                      <td className="py-3 pr-4 text-right text-emerald-800">{row.doneOnTime}</td>
                      <td className="py-3 pr-4 text-right text-amber-800">{row.doneLate}</td>
                      <td className="py-3 pr-4 text-right text-rose-800">{row.overdueOpen}</td>
                      <td className="py-3 text-right font-semibold text-navy">
                        {row.onTimeRatePercent !== null
                          ? `${row.onTimeRatePercent}%`
                          : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </div>
      )}

      {activeTab === "hours" && (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-4">
            <Card className="border-border-soft bg-white">
              <CardHeader className="pb-2">
                <CardDescription>Approved Hours</CardDescription>
                <CardTitle className="text-2xl">
                  {formatMinutesAsHours(data.hours.totals.approvedMinutes)} hrs
                </CardTitle>
              </CardHeader>
            </Card>
            <Card className="border-border-soft bg-white">
              <CardHeader className="pb-2">
                <CardDescription>Submitted Pending</CardDescription>
                <CardTitle className="text-2xl">
                  {formatMinutesAsHours(data.hours.totals.submittedMinutes)} hrs
                </CardTitle>
              </CardHeader>
            </Card>
            <Card className="border-border-soft bg-white">
              <CardHeader className="pb-2">
                <CardDescription>Draft Hours</CardDescription>
                <CardTitle className="text-2xl">
                  {formatMinutesAsHours(data.hours.totals.draftMinutes)} hrs
                </CardTitle>
              </CardHeader>
            </Card>
            <Card className="border-border-soft bg-white">
              <CardHeader className="pb-2">
                <CardDescription>Total Logged</CardDescription>
                <CardTitle className="text-2xl">
                  {formatMinutesAsHours(data.hours.totals.totalMinutes)} hrs
                </CardTitle>
              </CardHeader>
            </Card>
          </div>

          <Card className="border-border-soft bg-white">
            <CardHeader>
              <CardTitle className="text-lg">
                Logged Hours by Client &amp; Contractor
              </CardTitle>
            </CardHeader>
            <CardContent
              tabIndex={0}
              role="region"
              aria-label="Logged hours by client and contractor table"
              className="overflow-x-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-strong"
            >
              {data.hours.rows.length === 0 ? (
                <p className="text-sm text-muted-ink">
                  No time entries recorded in the selected date range.
                </p>
              ) : (
                <table className="w-full min-w-[640px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-border-soft text-xs font-semibold uppercase tracking-wide text-muted-ink">
                      <th className="py-2 pr-4">Organisation</th>
                      <th className="py-2 pr-4">Contractor</th>
                      <th className="py-2 pr-4 text-right">Approved</th>
                      <th className="py-2 pr-4 text-right">Submitted</th>
                      <th className="py-2 pr-4 text-right">Draft / Rej</th>
                      <th className="py-2 text-right">Total Hours</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-soft">
                    {data.hours.rows.map((row) => (
                      <tr key={row.key}>
                        <td className="py-3 pr-4 font-semibold text-navy">
                          {row.organisation_name}
                        </td>
                        <td className="py-3 pr-4 text-ink">{row.contractor_name}</td>
                        <td className="py-3 pr-4 text-right text-emerald-800">
                          {formatMinutesAsHours(row.approvedMinutes)}h
                        </td>
                        <td className="py-3 pr-4 text-right text-amber-800">
                          {formatMinutesAsHours(row.submittedMinutes)}h
                        </td>
                        <td className="py-3 pr-4 text-right text-muted-ink">
                          {formatMinutesAsHours(row.draftMinutes + row.rejectedMinutes)}h
                        </td>
                        <td className="py-3 text-right font-semibold text-navy">
                          {formatMinutesAsHours(row.totalMinutes)}h
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {activeTab === "grants" && (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <Card className="border-border-soft bg-white">
              <CardHeader className="pb-2">
                <CardDescription>Total Grants Tracked</CardDescription>
                <CardTitle className="text-2xl">{data.grants.rows.length}</CardTitle>
              </CardHeader>
            </Card>
            <Card className="border-border-soft bg-white">
              <CardHeader className="pb-2">
                <CardDescription>Awarded / Decided</CardDescription>
                <CardTitle className="text-2xl">
                  {data.grants.awardedCount} / {data.grants.decidedCount}
                </CardTitle>
              </CardHeader>
            </Card>
            <Card className="border-border-soft bg-white">
              <CardHeader className="pb-2">
                <CardDescription>Award Win Rate</CardDescription>
                <CardTitle className="text-2xl">
                  {data.grants.winRatePercent !== null
                    ? `${data.grants.winRatePercent}%`
                    : "—"}
                </CardTitle>
              </CardHeader>
            </Card>
          </div>

          <Card className="border-border-soft bg-white">
            <CardHeader>
              <CardTitle className="text-lg">Stage Breakdown &amp; Currency Totals</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-wrap gap-2">
                {GRANT_STAGES.map((stage) => (
                  <Badge key={stage} variant="mist">
                    {stage}: {data.grants.stageCounts[stage]}
                  </Badge>
                ))}
              </div>

              {data.grants.byCurrency.length > 0 && (
                <div className="grid gap-3 sm:grid-cols-3">
                  {data.grants.byCurrency.map((curr) => (
                    <div
                      key={curr.currency_code}
                      className="rounded-lg border border-border-soft bg-mist/40 p-3 text-xs"
                    >
                      <p className="font-semibold text-navy">
                        {curr.currency_code} ({curr.totalCount} grants)
                      </p>
                      <p className="mt-1 text-ink">
                        Active pipeline:{" "}
                        {formatMoneyMinor(curr.pipelineMinor, curr.currency_code)}
                      </p>
                      <p className="text-emerald-900">
                        Awarded: {formatMoneyMinor(curr.awardedMinor, curr.currency_code)}
                      </p>
                      <p className="text-rose-900">
                        Declined: {formatMoneyMinor(curr.declinedMinor, curr.currency_code)}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              {data.grants.rows.length > 0 && (
                <div
                  tabIndex={0}
                  role="region"
                  aria-label="Grant results table"
                  className="overflow-x-auto pt-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-strong"
                >
                  <table className="w-full min-w-[640px] text-left text-sm">
                    <thead>
                      <tr className="border-b border-border-soft text-xs font-semibold uppercase tracking-wide text-muted-ink">
                        <th className="py-2 pr-4">Organisation</th>
                        <th className="py-2 pr-4">Grant Opportunity</th>
                        <th className="py-2 pr-4">Stage</th>
                        <th className="py-2 pr-4">Amount</th>
                        <th className="py-2">Deadline</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border-soft">
                      {data.grants.rows.map((g) => (
                        <tr key={g.id}>
                          <td className="py-2.5 pr-4 text-xs text-ink">
                            {g.organisation_name}
                          </td>
                          <td className="py-2.5 pr-4">
                            <p className="font-semibold text-navy">
                              {g.opportunity_title}
                            </p>
                            <p className="text-xs text-muted-ink">{g.funder_name}</p>
                          </td>
                          <td className="py-2.5 pr-4">
                            <Badge variant="mist">{g.stage}</Badge>
                          </td>
                          <td className="py-2.5 pr-4 text-xs font-medium text-navy">
                            {g.amount_minor !== null
                              ? formatMoneyMinor(g.amount_minor, g.currency_code)
                              : "—"}
                          </td>
                          <td className="py-2.5 text-xs text-muted-ink">
                            {formatDateInTimezone(g.deadline_at, viewerTimezone)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
