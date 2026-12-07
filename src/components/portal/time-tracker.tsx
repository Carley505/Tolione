"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Check, Clock, Download, Plus, Trash2, X } from "lucide-react";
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
import { Textarea } from "@/components/ui/textarea";
import type { PortalRole } from "@/lib/auth/session-rules";
import { formatDateInTimezone, formatMoneyMinor } from "@/lib/formatters";
import type {
  PortalPayoutRow,
  PortalTimeEntryRow,
} from "@/lib/portal/phase5-queries";
import {
  TIME_ENTRY_STATUSES,
  formatMinutesAsHours,
  type PayoutStatus,
  type TimeEntryStatus,
} from "@/lib/validations/portal-phase5";

interface TimeTrackerProps {
  role: PortalRole;
  viewerTimezone: string;
  organisations: Array<{ id: string; name: string }>;
  tasks: Array<{ id: string; organisation_id: string; title: string; status: string }>;
  timeEntries: PortalTimeEntryRow[];
  ownPayouts: PortalPayoutRow[];
}

const TIME_STATUS_STYLES: Record<TimeEntryStatus, string> = {
  draft: "border-slate-300 bg-slate-100 text-slate-900",
  submitted: "border-amber-300 bg-amber-50 text-amber-950",
  approved: "border-emerald-300 bg-emerald-50 text-emerald-900",
  rejected: "border-rose-300 bg-rose-50 text-rose-900",
};

const PAYOUT_STATUS_STYLES: Record<PayoutStatus, string> = {
  pending: "border-slate-300 bg-slate-100 text-slate-900",
  approved: "border-blue/30 bg-blue/10 text-blue-strong",
  paid: "border-emerald-300 bg-emerald-50 text-emerald-900",
  cancelled: "border-rose-300 bg-rose-50 text-rose-900",
};

export function TimeTracker({
  role,
  viewerTimezone,
  organisations,
  tasks,
  timeEntries,
  ownPayouts,
}: TimeTrackerProps) {
  const router = useRouter();
  const isContractor = role === "contractor";
  const canReview = role === "admin" || role === "staff";

  const [orgFilter, setOrgFilter] = React.useState("all");
  const [statusFilter, setStatusFilter] = React.useState<"all" | TimeEntryStatus>(
    canReview ? "submitted" : "all"
  );

  // New entry state (contractor)
  const [orgId, setOrgId] = React.useState(organisations[0]?.id ?? "");
  const [taskId, setTaskId] = React.useState("");
  const [workDate, setWorkDate] = React.useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [durationMinutes, setDurationMinutes] = React.useState("60");
  const [notes, setNotes] = React.useState("");
  const [reviewNotesDraft, setReviewNotesDraft] = React.useState<
    Record<string, string>
  >({});

  const [busy, setBusy] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [statusMessage, setStatusMessage] = React.useState<string | null>(null);

  const orgTasks = React.useMemo(
    () => tasks.filter((t) => t.organisation_id === orgId),
    [tasks, orgId]
  );

  const filteredEntries = timeEntries.filter((e) => {
    if (orgFilter !== "all" && e.organisation_id !== orgFilter) return false;
    if (statusFilter !== "all" && e.status !== statusFilter) return false;
    return true;
  });

  const exportParams = new URLSearchParams();
  if (orgFilter !== "all") exportParams.set("organisationId", orgFilter);
  if (statusFilter !== "all") exportParams.set("status", statusFilter);
  const exportHref = `/api/portal/time-entries/export${
    exportParams.toString() ? `?${exportParams.toString()}` : ""
  }`;

  const totalApprovedMinutes = timeEntries
    .filter((e) => e.status === "approved")
    .reduce((acc, e) => acc + e.duration_minutes, 0);
  const totalSubmittedMinutes = timeEntries
    .filter((e) => e.status === "submitted")
    .reduce((acc, e) => acc + e.duration_minutes, 0);

  async function handleCreateEntry(submitImmediately: boolean) {
    setErrorMessage(null);
    setStatusMessage(null);

    const parsedMins = Number.parseInt(durationMinutes, 10);
    if (!Number.isFinite(parsedMins) || parsedMins < 1 || parsedMins > 1440) {
      setErrorMessage("Enter whole minutes between 1 and 1,440.");
      return;
    }

    setBusy(true);
    try {
      const response = await fetch("/api/portal/time-entries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          organisationId: orgId,
          taskId: taskId || null,
          workDate,
          durationMinutes: parsedMins,
          notes,
          status: submitImmediately ? "submitted" : "draft",
        }),
      });
      const json = (await response.json()) as { error?: string };
      if (!response.ok) {
        setErrorMessage(json.error ?? "Failed recording time entry.");
        return;
      }
      setNotes("");
      setTaskId("");
      setStatusMessage(
        submitImmediately
          ? "Time entry submitted for review."
          : "Time entry saved as draft."
      );
      router.refresh();
    } catch {
      setErrorMessage("Network error saving time entry.");
    } finally {
      setBusy(false);
    }
  }

  async function handlePatchEntry(
    entryId: string,
    payload: Record<string, unknown>,
    notice: string
  ) {
    setBusy(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const response = await fetch(`/api/portal/time-entries/${entryId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await response.json()) as { error?: string };
      if (!response.ok) {
        setErrorMessage(json.error ?? "Failed updating time entry.");
        return;
      }
      setStatusMessage(notice);
      router.refresh();
    } catch {
      setErrorMessage("Network error updating time entry.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-heading text-2xl font-bold tracking-tight text-navy sm:text-3xl">
            {isContractor ? "Time & Payouts" : "Time Tracking & Approvals"}
          </h1>
          <p className="mt-1 text-sm text-muted-ink">
            {isContractor
              ? "Log hours against assigned tasks, submit timesheets, and track your payout status."
              : "Review submitted contractor hours by client organisation and export timesheet CSV records (hourly rates remain private to Admin)."}
          </p>
        </div>

        <a
          href={exportHref}
          className={buttonVariants({ variant: "secondary", size: "sm" })}
        >
          <Download className="h-4 w-4" aria-hidden="true" />
          Export Time CSV
        </a>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-900"
        >
          {errorMessage}
        </div>
      )}
      {statusMessage && (
        <div
          role="status"
          className="rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm text-emerald-900"
        >
          {statusMessage}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="border-border-soft bg-white">
          <CardHeader className="pb-2">
            <CardDescription>Approved Hours</CardDescription>
            <CardTitle className="text-2xl">
              {formatMinutesAsHours(totalApprovedMinutes)} hrs
            </CardTitle>
          </CardHeader>
        </Card>
        <Card className="border-border-soft bg-white">
          <CardHeader className="pb-2">
            <CardDescription>Pending Approval</CardDescription>
            <CardTitle className="text-2xl">
              {formatMinutesAsHours(totalSubmittedMinutes)} hrs
            </CardTitle>
          </CardHeader>
        </Card>
        <Card className="border-border-soft bg-white">
          <CardHeader className="pb-2">
            <CardDescription>Visible Entries</CardDescription>
            <CardTitle className="text-2xl">{filteredEntries.length}</CardTitle>
          </CardHeader>
        </Card>
      </div>

      {isContractor && (
        <Card className="border-blue/30 bg-white">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Plus className="h-5 w-5 text-blue-strong" aria-hidden="true" />
              Log Time Entry
            </CardTitle>
            <CardDescription>
              Log time per assigned client organisation and optional task. Save drafts or submit straight for approval.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {organisations.length === 0 ? (
              <p className="text-sm text-muted-ink">
                No active client organisation assignments found for your account yet.
              </p>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <FormField id="time-org" label="Client Organisation" required>
                  <Select
                    id="time-org"
                    value={orgId}
                    onChange={(e) => {
                      setOrgId(e.target.value);
                      setTaskId("");
                    }}
                  >
                    {organisations.map((org) => (
                      <option key={org.id} value={org.id}>
                        {org.name}
                      </option>
                    ))}
                  </Select>
                </FormField>

                <FormField id="time-task" label="Assigned Task">
                  <Select
                    id="time-task"
                    value={taskId}
                    onChange={(e) => setTaskId(e.target.value)}
                  >
                    <option value="">General organisation support</option>
                    {orgTasks.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.title} ({t.status})
                      </option>
                    ))}
                  </Select>
                </FormField>

                <FormField id="time-date" label="Work Date" required>
                  <Input
                    id="time-date"
                    type="date"
                    value={workDate}
                    onChange={(e) => setWorkDate(e.target.value)}
                    required
                  />
                </FormField>

                <FormField
                  id="time-mins"
                  label="Duration (Minutes)"
                  hint={`Equals ${formatMinutesAsHours(Number(durationMinutes) || 0)} hrs`}
                  required
                >
                  <Input
                    id="time-mins"
                    type="number"
                    min={1}
                    max={1440}
                    value={durationMinutes}
                    onChange={(e) => setDurationMinutes(e.target.value)}
                    required
                  />
                </FormField>

                <FormField id="time-notes" label="Work Summary Notes" className="sm:col-span-2 lg:col-span-4">
                  <Textarea
                    id="time-notes"
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Summarize deliverables or reconciliations completed..."
                  />
                </FormField>

                <div className="flex flex-wrap gap-2 sm:col-span-2 lg:col-span-4">
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={busy}
                    onClick={() => void handleCreateEntry(false)}
                  >
                    Save as Draft
                  </Button>
                  <Button
                    type="button"
                    variant="primary"
                    disabled={busy}
                    onClick={() => void handleCreateEntry(true)}
                  >
                    Submit for Approval
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Filter Bar */}
      <Card className="border-border-soft bg-white">
        <CardContent className="flex flex-wrap items-end gap-4 pt-6">
          <FormField id="time-filter-org" label="Organisation" className="min-w-44 flex-1">
            <Select
              id="time-filter-org"
              value={orgFilter}
              onChange={(e) => setOrgFilter(e.target.value)}
            >
              <option value="all">All Accessible Organisations</option>
              {organisations.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name}
                </option>
              ))}
            </Select>
          </FormField>

          <FormField id="time-filter-status" label="Status" className="min-w-44">
            <Select
              id="time-filter-status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as "all" | TimeEntryStatus)}
            >
              <option value="all">All Statuses</option>
              {TIME_ENTRY_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </Select>
          </FormField>
        </CardContent>
      </Card>

      {/* Time Entries List */}
      <Card className="border-border-soft bg-white">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Clock className="h-5 w-5 text-blue-strong" aria-hidden="true" />
            Timesheet Entries ({filteredEntries.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {filteredEntries.length === 0 ? (
            <p className="text-sm text-muted-ink">No time entries match your filters.</p>
          ) : (
            <ul className="divide-y divide-border-soft">
              {filteredEntries.map((entry) => {
                const canContractorSubmit =
                  isContractor &&
                  (entry.status === "draft" || entry.status === "rejected") &&
                  !entry.payout_id;
                const canReviewerAct =
                  canReview && entry.status === "submitted" && !entry.payout_id;

                return (
                  <li
                    key={entry.id}
                    className="flex flex-col gap-3 py-4 sm:flex-row sm:items-start sm:justify-between"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge className={TIME_STATUS_STYLES[entry.status]}>
                          {entry.status}
                        </Badge>
                        {entry.payout_id && (
                          <Badge variant="blue">Linked to Payout</Badge>
                        )}
                        <span className="text-xs font-semibold text-navy">
                          {entry.work_date} • {formatMinutesAsHours(entry.duration_minutes)} hrs (
                          {entry.duration_minutes}m)
                        </span>
                      </div>
                      <p className="font-semibold text-navy">
                        {entry.organisation_name}
                        {entry.task_title ? ` — ${entry.task_title}` : ""}
                      </p>
                      <p className="text-xs text-muted-ink">
                        Contractor: {entry.contractor_name}
                        {entry.reviewed_by_name && entry.reviewed_at
                          ? ` • Reviewed by ${entry.reviewed_by_name} (${formatDateInTimezone(entry.reviewed_at, viewerTimezone)})`
                          : ""}
                      </p>
                      {entry.notes && (
                        <p className="text-sm text-ink">{entry.notes}</p>
                      )}
                      {entry.review_notes && (
                        <p className="text-xs font-medium text-amber-900">
                          Reviewer note: {entry.review_notes}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {canContractorSubmit && (
                        <>
                          <Button
                            type="button"
                            size="sm"
                            variant="primary"
                            disabled={busy}
                            onClick={() =>
                              void handlePatchEntry(
                                entry.id,
                                { status: "submitted" },
                                "Time entry submitted for approval."
                              )
                            }
                          >
                            {entry.status === "rejected" ? "Resubmit" : "Submit"}
                          </Button>
                          {entry.status === "draft" && (
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              disabled={busy}
                              onClick={() =>
                                void handlePatchEntry(
                                  entry.id,
                                  { softDelete: true },
                                  "Draft time entry discarded."
                                )
                              }
                            >
                              <Trash2 className="h-4 w-4" aria-hidden="true" />
                              Discard
                            </Button>
                          )}
                        </>
                      )}

                      {canReviewerAct && (
                        <div className="flex flex-wrap items-center gap-2">
                          <Input
                            aria-label={`Review notes for ${entry.work_date}`}
                            value={reviewNotesDraft[entry.id] ?? ""}
                            onChange={(e) =>
                              setReviewNotesDraft((prev) => ({
                                ...prev,
                                [entry.id]: e.target.value,
                              }))
                            }
                            placeholder="Review notes..."
                            className="w-44"
                          />
                          <Button
                            type="button"
                            size="sm"
                            variant="primary"
                            disabled={busy}
                            onClick={() =>
                              void handlePatchEntry(
                                entry.id,
                                {
                                  status: "approved",
                                  reviewNotes: reviewNotesDraft[entry.id] ?? "",
                                },
                                "Time entry approved."
                              )
                            }
                          >
                            <Check className="h-4 w-4" aria-hidden="true" />
                            Approve
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="secondary"
                            disabled={busy}
                            onClick={() =>
                              void handlePatchEntry(
                                entry.id,
                                {
                                  status: "rejected",
                                  reviewNotes:
                                    reviewNotesDraft[entry.id]?.trim() ||
                                    "Please clarify hours or task notes.",
                                },
                                "Time entry returned for revision."
                              )
                            }
                          >
                            <X className="h-4 w-4" aria-hidden="true" />
                            Reject
                          </Button>
                        </div>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>

      {isContractor && (
        <Card id="payouts" className="border-border-soft bg-white">
          <CardHeader>
            <CardTitle className="text-lg">My Payout Status</CardTitle>
            <CardDescription>
              Recorded payouts in USD, CAD, or KES processed externally by Tolione GS.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {ownPayouts.length === 0 ? (
              <p className="text-sm text-muted-ink">No payouts recorded yet.</p>
            ) : (
              <ul className="divide-y divide-border-soft">
                {ownPayouts.map((p) => (
                  <li
                    key={p.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"
                  >
                    <div>
                      <p className="font-semibold text-navy">
                        {formatMoneyMinor(p.amount_minor, p.currency_code)}
                      </p>
                      <p className="text-xs text-muted-ink">
                        Period:{" "}
                        {p.period_start && p.period_end
                          ? `${p.period_start} to ${p.period_end}`
                          : "Scheduled"}
                        {p.paid_at
                          ? ` • Paid ${formatDateInTimezone(p.paid_at, viewerTimezone)}`
                          : ""}
                      </p>
                      {p.reference_note && (
                        <p className="text-xs text-muted-ink">Ref: {p.reference_note}</p>
                      )}
                    </div>
                    <Badge className={PAYOUT_STATUS_STYLES[p.status]}>{p.status}</Badge>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
