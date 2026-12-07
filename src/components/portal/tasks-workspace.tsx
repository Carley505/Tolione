"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Calendar,
  CheckCircle2,
  Columns3,
  ListChecks,
  MessageSquare,
  Plus,
  Repeat,
  Search,
  Trash2,
} from "lucide-react";
import { FormField } from "@/components/forms/form-field";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
import { formatDateInTimezone } from "@/lib/formatters";
import type { ParticipantLabel } from "@/lib/portal/notifications";
import type { PortalCommentRow, PortalTaskRow } from "@/lib/portal/phase4-queries";
import {
  COMMENT_VISIBILITIES,
  TASK_RECURRENCE_RULES,
  TASK_STATUSES,
  TASK_VISIBILITIES,
  type CommentVisibility,
  type TaskRecurrenceRule,
  type TaskStatus,
  type TaskVisibility,
} from "@/lib/validations/portal-phase4";

interface TasksWorkspaceProps {
  role: PortalRole;
  currentUserId: string;
  viewerTimezone: string;
  organisations: Array<{ id: string; name: string }>;
  engagements: Array<{ id: string; organisation_id: string; title: string }>;
  tasks: PortalTaskRow[];
  comments: PortalCommentRow[];
  participantsByOrg: Record<string, ParticipantLabel[]>;
  initialSelectedTaskId?: string;
}

const TASK_STATUS_STYLES: Record<TaskStatus, string> = {
  todo: "border-slate-300 bg-slate-100 text-slate-800",
  in_progress: "border-blue/30 bg-blue/10 text-blue-strong",
  in_review: "border-amber-300 bg-amber-50 text-amber-950",
  done: "border-emerald-300 bg-emerald-50 text-emerald-900",
  blocked: "border-rose-300 bg-rose-50 text-rose-900",
};

const TASK_STATUS_LABELS: Record<TaskStatus, string> = {
  todo: "To Do",
  in_progress: "In Progress",
  in_review: "In Review",
  done: "Done",
  blocked: "Blocked",
};

function toDayKeyInTimezone(isoUtc: string, timeZone: string): string {
  try {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date(isoUtc));
  } catch {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: "UTC",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date(isoUtc));
  }
}

export function TasksWorkspace({
  role,
  currentUserId,
  viewerTimezone,
  organisations,
  engagements,
  tasks,
  comments,
  participantsByOrg,
  initialSelectedTaskId,
}: TasksWorkspaceProps) {
  const router = useRouter();
  const canManage = role === "admin" || role === "staff";
  const isContractor = role === "contractor";

  const [viewMode, setViewMode] = React.useState<"list" | "board" | "calendar">("list");
  const [orgFilter, setOrgFilter] = React.useState("all");
  const [statusFilter, setStatusFilter] = React.useState<"all" | TaskStatus>("all");
  const [onlyMine, setOnlyMine] = React.useState(false);
  const [searchQuery, setSearchQuery] = React.useState("");

  const [selectedTaskId, setSelectedTaskId] = React.useState<string | null>(
    initialSelectedTaskId ?? null
  );
  const [showCreateForm, setShowCreateForm] = React.useState(false);

  // Create Task Form state
  const [newOrgId, setNewOrgId] = React.useState(organisations[0]?.id ?? "");
  const [newEngId, setNewEngId] = React.useState("");
  const [newTitle, setNewTitle] = React.useState("");
  const [newDesc, setNewDesc] = React.useState("");
  const [newAssigneeId, setNewAssigneeId] = React.useState("");
  const [newBackupId, setNewBackupId] = React.useState("");
  const [newReviewerId, setNewReviewerId] = React.useState("");
  const [newDueDate, setNewDueDate] = React.useState("");
  const [newRecurrence, setNewRecurrence] = React.useState<"" | TaskRecurrenceRule>("");
  const [newVisibility, setNewVisibility] = React.useState<TaskVisibility>("internal");

  // Comment state on selected task
  const [commentBody, setCommentBody] = React.useState("");
  const [commentVisibility, setCommentVisibility] =
    React.useState<CommentVisibility>("internal");

  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [statusMessage, setStatusMessage] = React.useState<string | null>(null);

  const orgEngagements = engagements.filter((e) => e.organisation_id === newOrgId);
  const orgParticipants = participantsByOrg[newOrgId] ?? [];

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredTasks = tasks.filter((t) => {
    if (orgFilter !== "all" && t.organisation_id !== orgFilter) return false;
    if (statusFilter !== "all" && t.status !== statusFilter) return false;
    if (
      onlyMine &&
      t.assignee_id !== currentUserId &&
      t.backup_assignee_id !== currentUserId &&
      t.reviewer_id !== currentUserId
    ) {
      return false;
    }
    if (normalizedQuery) {
      const hay = `${t.title} ${t.organisation_name} ${t.engagement_title ?? ""} ${t.assignee_name ?? ""}`.toLowerCase();
      if (!hay.includes(normalizedQuery)) return false;
    }
    return true;
  });

  const selectedTask = tasks.find((t) => t.id === selectedTaskId) ?? null;
  const selectedTaskComments = selectedTask
    ? comments.filter((c) => c.entity_id === selectedTask.id)
    : [];

  // Group dated tasks by formatted day key in user timezone for Calendar view
  const calendarDayGroups = React.useMemo(() => {
    const groups = new Map<string, PortalTaskRow[]>();
    for (const t of filteredTasks) {
      if (!t.due_at) continue;
      const key = toDayKeyInTimezone(t.due_at, viewerTimezone);
      const list = groups.get(key) ?? [];
      list.push(t);
      groups.set(key, list);
    }
    return Array.from(groups.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [filteredTasks, viewerTimezone]);

  async function handleCreateTask(event: React.FormEvent) {
    event.preventDefault();
    setErrorMessage(null);
    setStatusMessage(null);
    setSubmitting(true);

    try {
      const response = await fetch("/api/portal/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          organisationId: newOrgId,
          engagementId: newEngId || null,
          title: newTitle.trim(),
          description: newDesc.trim(),
          assigneeId: newAssigneeId || null,
          backupAssigneeId: newBackupId || null,
          reviewerId: newReviewerId || null,
          dueAt: newDueDate ? `${newDueDate}T17:00:00.000Z` : null,
          recurrenceRule: newRecurrence || null,
          status: "todo",
          visibility: newVisibility,
        }),
      });
      const payload = (await response.json()) as { error?: string };
      if (!response.ok) {
        setErrorMessage(payload.error ?? "Failed creating task.");
        return;
      }

      setStatusMessage(`Task "${newTitle.trim()}" created.`);
      setNewTitle("");
      setNewDesc("");
      setNewDueDate("");
      setNewRecurrence("");
      setShowCreateForm(false);
      router.refresh();
    } catch {
      setErrorMessage("Network error creating task.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleStatusChange(taskId: string, nextStatus: TaskStatus) {
    setBusyId(taskId);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const response = await fetch(`/api/portal/tasks/${taskId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const payload = (await response.json()) as {
        error?: string;
        nextRecurringTask?: { title?: string; due_at?: string } | null;
      };
      if (!response.ok) {
        setErrorMessage(payload.error ?? "Failed updating task status.");
        return;
      }

      if (payload.nextRecurringTask) {
        setStatusMessage(
          `Task completed and next recurring occurrence scheduled for ${formatDateInTimezone(
            payload.nextRecurringTask.due_at,
            viewerTimezone
          )}.`
        );
      } else {
        setStatusMessage(`Task status updated to "${TASK_STATUS_LABELS[nextStatus]}".`);
      }
      router.refresh();
    } catch {
      setErrorMessage("Network error updating task.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleDeleteTask(taskId: string, label: string) {
    setBusyId(taskId);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const response = await fetch(`/api/portal/tasks/${taskId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ softDelete: true }),
      });
      const payload = (await response.json()) as { error?: string };
      if (!response.ok) {
        setErrorMessage(payload.error ?? "Failed archiving task.");
        return;
      }
      if (selectedTaskId === taskId) setSelectedTaskId(null);
      setStatusMessage(`Archived task "${label}".`);
      router.refresh();
    } catch {
      setErrorMessage("Network error archiving task.");
    } finally {
      setBusyId(null);
    }
  }

  async function handlePostComment(event: React.FormEvent) {
    event.preventDefault();
    if (!selectedTask || !commentBody.trim()) return;
    setErrorMessage(null);
    setStatusMessage(null);
    setSubmitting(true);

    try {
      const response = await fetch("/api/portal/comments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          organisationId: selectedTask.organisation_id,
          entityType: "task",
          entityId: selectedTask.id,
          body: commentBody.trim(),
          visibility: commentVisibility,
        }),
      });
      const payload = (await response.json()) as { error?: string };
      if (!response.ok) {
        setErrorMessage(payload.error ?? "Failed posting comment.");
        return;
      }

      setCommentBody("");
      setStatusMessage("Comment posted.");
      router.refresh();
    } catch {
      setErrorMessage("Network error posting comment.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-heading text-2xl font-bold tracking-tight text-navy sm:text-3xl">
            Tasks &amp; Deadlines
          </h1>
          <p className="mt-1 text-sm text-muted-ink">
            Manage primary, backup, and reviewer ownership with recurring task schedules in{" "}
            <strong>{viewerTimezone}</strong>.
          </p>
        </div>

        {canManage && (
          <Button
            type="button"
            disabled={organisations.length === 0}
            onClick={() => {
              if (!newOrgId && organisations[0]) setNewOrgId(organisations[0].id);
              setShowCreateForm((p) => !p);
            }}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            New Task
          </Button>
        )}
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

      {canManage && showCreateForm && (
        <Card className="border-blue/35 bg-white">
          <CardHeader>
            <CardTitle>Create Delivery Task</CardTitle>
            <CardDescription>
              Assigned team members and reviewers receive link-only portal reminders.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreateTask} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <FormField id="task-org" label="Client organisation" required>
                  <Select
                    id="task-org"
                    value={newOrgId}
                    onChange={(e) => {
                      setNewOrgId(e.target.value);
                      setNewEngId("");
                      setNewAssigneeId("");
                      setNewBackupId("");
                      setNewReviewerId("");
                    }}
                    required
                  >
                    {organisations.map((org) => (
                      <option key={org.id} value={org.id}>
                        {org.name}
                      </option>
                    ))}
                  </Select>
                </FormField>

                <FormField id="task-eng" label="Engagement (optional)">
                  <Select
                    id="task-eng"
                    value={newEngId}
                    onChange={(e) => setNewEngId(e.target.value)}
                  >
                    <option value="">General client task</option>
                    {orgEngagements.map((eng) => (
                      <option key={eng.id} value={eng.id}>
                        {eng.title}
                      </option>
                    ))}
                  </Select>
                </FormField>

                <FormField id="task-visibility" label="Visibility">
                  <Select
                    id="task-visibility"
                    value={newVisibility}
                    onChange={(e) => setNewVisibility(e.target.value as TaskVisibility)}
                  >
                    {TASK_VISIBILITIES.map((v) => (
                      <option key={v} value={v}>
                        {v === "client_shared" ? "Client Shared" : "Internal Only"}
                      </option>
                    ))}
                  </Select>
                </FormField>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <FormField id="task-title" label="Task title" required className="sm:col-span-2">
                  <Input
                    id="task-title"
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    placeholder="Reconcile June restricted grant ledger"
                    required
                  />
                </FormField>

                <FormField id="task-due" label="Due date">
                  <Input
                    id="task-due"
                    type="date"
                    value={newDueDate}
                    onChange={(e) => setNewDueDate(e.target.value)}
                  />
                </FormField>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <FormField id="task-assignee" label="Assignee">
                  <Select
                    id="task-assignee"
                    value={newAssigneeId}
                    onChange={(e) => setNewAssigneeId(e.target.value)}
                  >
                    <option value="">Unassigned</option>
                    {orgParticipants.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.fullName} ({p.role})
                      </option>
                    ))}
                  </Select>
                </FormField>

                <FormField id="task-backup" label="Backup assignee">
                  <Select
                    id="task-backup"
                    value={newBackupId}
                    onChange={(e) => setNewBackupId(e.target.value)}
                  >
                    <option value="">None</option>
                    {orgParticipants.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.fullName} ({p.role})
                      </option>
                    ))}
                  </Select>
                </FormField>

                <FormField id="task-reviewer" label="Reviewer (peer sign-off)">
                  <Select
                    id="task-reviewer"
                    value={newReviewerId}
                    onChange={(e) => setNewReviewerId(e.target.value)}
                  >
                    <option value="">No reviewer gate</option>
                    {orgParticipants.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.fullName} ({p.role})
                      </option>
                    ))}
                  </Select>
                </FormField>

                <FormField id="task-recurrence" label="Recurrence">
                  <Select
                    id="task-recurrence"
                    value={newRecurrence}
                    onChange={(e) =>
                      setNewRecurrence(e.target.value as "" | TaskRecurrenceRule)
                    }
                  >
                    <option value="">One-time</option>
                    {TASK_RECURRENCE_RULES.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </Select>
                </FormField>
              </div>

              <FormField id="task-desc" label="Instructions & scope">
                <Textarea
                  id="task-desc"
                  rows={2}
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                />
              </FormField>

              <div className="flex flex-wrap gap-3">
                <Button type="submit" disabled={submitting}>
                  {submitting ? "Creating..." : "Create Task"}
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setShowCreateForm(false)}
                >
                  Cancel
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <div className="space-y-3 rounded-xl border border-border-soft bg-white p-4">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Task view modes">
            <Button
              type="button"
              role="tab"
              aria-selected={viewMode === "list"}
              variant={viewMode === "list" ? "primary" : "secondary"}
              size="sm"
              onClick={() => setViewMode("list")}
            >
              <ListChecks className="h-4 w-4" aria-hidden="true" />
              List
            </Button>
            <Button
              type="button"
              role="tab"
              aria-selected={viewMode === "board"}
              variant={viewMode === "board" ? "primary" : "secondary"}
              size="sm"
              onClick={() => setViewMode("board")}
            >
              <Columns3 className="h-4 w-4" aria-hidden="true" />
              Board
            </Button>
            <Button
              type="button"
              role="tab"
              aria-selected={viewMode === "calendar"}
              variant={viewMode === "calendar" ? "primary" : "secondary"}
              size="sm"
              onClick={() => setViewMode("calendar")}
            >
              <Calendar className="h-4 w-4" aria-hidden="true" />
              Calendar
            </Button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-border-soft px-3 py-2 text-xs font-medium text-navy hover:bg-mist">
              <input
                type="checkbox"
                checked={onlyMine}
                onChange={(e) => setOnlyMine(e.target.checked)}
                className="h-4 w-4 rounded border-border-soft text-blue-strong"
              />
              Assigned to me
            </label>

            <div className="relative w-full sm:w-56">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-ink"
                aria-hidden="true"
              />
              <Input
                aria-label="Search tasks"
                placeholder="Search title or assignee..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
              />
            </div>
          </div>
        </div>

        <div className="grid gap-2 sm:grid-cols-2">
          <div>
            <label htmlFor="tasks-filter-org" className="sr-only">
              Filter by organisation
            </label>
            <Select
              id="tasks-filter-org"
              value={orgFilter}
              onChange={(e) => setOrgFilter(e.target.value)}
            >
              <option value="all">All organisations ({tasks.length} tasks)</option>
              {organisations.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <label htmlFor="tasks-filter-status" className="sr-only">
              Filter by status
            </label>
            <Select
              id="tasks-filter-status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as "all" | TaskStatus)}
            >
              <option value="all">All statuses</option>
              {TASK_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {TASK_STATUS_LABELS[s]}
                </option>
              ))}
            </Select>
          </div>
        </div>
      </div>

      {selectedTask && (
        <Card className="border-blue/35 bg-white">
          <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <CardTitle>{selectedTask.title}</CardTitle>
                <Badge className={TASK_STATUS_STYLES[selectedTask.status]}>
                  {TASK_STATUS_LABELS[selectedTask.status]}
                </Badge>
                {selectedTask.recurrence_rule && (
                  <Badge variant="blue">
                    <Repeat className="mr-1 h-3 w-3" aria-hidden="true" />
                    {selectedTask.recurrence_rule}
                  </Badge>
                )}
              </div>
              <CardDescription className="mt-1">
                {selectedTask.organisation_name}
                {selectedTask.engagement_title ? ` • ${selectedTask.engagement_title}` : ""}
                {selectedTask.due_at
                  ? ` • Due ${formatDateInTimezone(selectedTask.due_at, viewerTimezone)}`
                  : ""}
              </CardDescription>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setSelectedTaskId(null)}
            >
              Close
            </Button>
          </CardHeader>

          <CardContent className="space-y-4 text-sm">
            {selectedTask.description && (
              <p className="rounded-lg bg-mist/60 p-3 text-ink">
                {selectedTask.description}
              </p>
            )}

            <div className="grid gap-2 text-xs text-muted-ink sm:grid-cols-3">
              <p>
                <strong className="text-navy">Assignee:</strong>{" "}
                {selectedTask.assignee_name ?? "Unassigned"}
              </p>
              <p>
                <strong className="text-navy">Backup:</strong>{" "}
                {selectedTask.backup_assignee_name ?? "None"}
              </p>
              <p>
                <strong className="text-navy">Reviewer:</strong>{" "}
                {selectedTask.reviewer_name ?? "None"}
              </p>
            </div>

            {isContractor &&
              selectedTask.reviewer_id &&
              selectedTask.reviewer_id !== currentUserId && (
                <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-950">
                  Move this task to <strong>In Review</strong> when ready for{" "}
                  {selectedTask.reviewer_name} to review and mark Done.
                </p>
              )}

            <div className="space-y-3 border-t border-border-soft pt-4">
              <h2 className="flex items-center gap-1.5 font-heading text-base font-bold text-navy">
                <MessageSquare className="h-4 w-4 text-blue-strong" aria-hidden="true" />
                Task Discussion ({selectedTaskComments.length})
              </h2>

              {selectedTaskComments.length === 0 ? (
                <p className="text-xs text-muted-ink">No comments yet.</p>
              ) : (
                <ul className="space-y-2">
                  {selectedTaskComments.map((c) => (
                    <li
                      key={c.id}
                      className="rounded-lg border border-border-soft bg-mist/40 p-3 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-navy">{c.author_name}</span>
                        <div className="flex items-center gap-1.5">
                          <Badge variant={c.visibility === "client_shared" ? "blue" : "mist"}>
                            {c.visibility === "client_shared" ? "Client Shared" : "Internal"}
                          </Badge>
                          <span className="text-muted-ink">
                            {formatDateInTimezone(c.created_at, viewerTimezone, true)}
                          </span>
                        </div>
                      </div>
                      <p className="mt-1.5 whitespace-pre-wrap text-sm text-ink">{c.body}</p>
                    </li>
                  ))}
                </ul>
              )}

              <form onSubmit={handlePostComment} className="space-y-2.5">
                <FormField id="task-comment-body" label="Add task update">
                  <Textarea
                    id="task-comment-body"
                    rows={2}
                    value={commentBody}
                    onChange={(e) => setCommentBody(e.target.value)}
                    placeholder="Share handoff notes, status progress, or client questions..."
                    required
                  />
                </FormField>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <label htmlFor="task-comment-vis" className="text-xs font-medium text-navy">
                      Visibility:
                    </label>
                    <Select
                      id="task-comment-vis"
                      value={commentVisibility}
                      onChange={(e) =>
                        setCommentVisibility(e.target.value as CommentVisibility)
                      }
                      className="w-36"
                    >
                      {COMMENT_VISIBILITIES.map((v) => (
                        <option key={v} value={v}>
                          {v === "client_shared" ? "Client Shared" : "Internal Only"}
                        </option>
                      ))}
                    </Select>
                  </div>
                  <Button type="submit" size="sm" disabled={submitting}>
                    Post Comment
                  </Button>
                </div>
              </form>
            </div>
          </CardContent>
        </Card>
      )}

      {viewMode === "list" && (
        <section aria-label="Task list view" className="space-y-3">
          {filteredTasks.length === 0 ? (
            <Card className="border-border-soft bg-white">
              <CardContent className="py-10 text-center text-sm text-muted-ink">
                No tasks match the selected filters.
              </CardContent>
            </Card>
          ) : (
            filteredTasks.map((t) => {
              const isBusy = busyId === t.id;
              const contractorNeedsReview =
                isContractor &&
                Boolean(t.reviewer_id) &&
                t.reviewer_id !== currentUserId;
              return (
                <Card key={t.id} className="border-border-soft bg-white">
                  <CardContent className="flex flex-col gap-3 p-4 lg:flex-row lg:items-center lg:justify-between">
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setSelectedTaskId(t.id)}
                          className="text-left font-heading text-base font-bold text-navy hover:text-blue-strong hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-strong"
                        >
                          {t.title}
                        </button>
                        <Badge className={TASK_STATUS_STYLES[t.status]}>
                          {TASK_STATUS_LABELS[t.status]}
                        </Badge>
                        {t.recurrence_rule && (
                          <Badge variant="blue">
                            <Repeat className="mr-1 h-3 w-3" aria-hidden="true" />
                            {t.recurrence_rule}
                          </Badge>
                        )}
                        <Badge variant="mist">
                          {t.visibility === "client_shared" ? "Client Shared" : "Internal"}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-ink">
                        {t.organisation_name}
                        {t.engagement_title ? ` • ${t.engagement_title}` : ""}
                        {t.assignee_name ? ` • Assignee: ${t.assignee_name}` : ""}
                        {t.due_at
                          ? ` • Due ${formatDateInTimezone(t.due_at, viewerTimezone)}`
                          : " • No due date"}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <label htmlFor={`task-status-${t.id}`} className="sr-only">
                        Status for {t.title}
                      </label>
                      <Select
                        id={`task-status-${t.id}`}
                        value={t.status}
                        disabled={isBusy}
                        onChange={(e) =>
                          void handleStatusChange(t.id, e.target.value as TaskStatus)
                        }
                        className="w-36"
                      >
                        {TASK_STATUSES.map((st) => (
                          <option
                            key={st}
                            value={st}
                            disabled={contractorNeedsReview && st === "done"}
                          >
                            {TASK_STATUS_LABELS[st]}
                          </option>
                        ))}
                      </Select>

                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => setSelectedTaskId(t.id)}
                      >
                        Details &amp; Discussion
                      </Button>

                      {canManage && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          aria-label={`Archive ${t.title}`}
                          disabled={isBusy}
                          onClick={() => void handleDeleteTask(t.id, t.title)}
                        >
                          <Trash2 className="h-4 w-4 text-muted-ink" aria-hidden="true" />
                        </Button>
                      )}
                    </div>
                  </CardContent>
                </Card>
              );
            })
          )}
        </section>
      )}

      {viewMode === "board" && (
        <section
          aria-label="Task status board"
          className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5"
        >
          {TASK_STATUSES.map((colStatus) => {
            const colTasks = filteredTasks.filter((t) => t.status === colStatus);
            return (
              <div
                key={colStatus}
                className="flex min-w-0 flex-col gap-2.5 rounded-xl border border-border-soft bg-mist/50 p-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-heading text-sm font-bold text-navy">
                    {TASK_STATUS_LABELS[colStatus]}
                  </h2>
                  <Badge variant="mist">{colTasks.length}</Badge>
                </div>

                {colTasks.length === 0 ? (
                  <p className="py-4 text-center text-xs text-muted-ink">No tasks</p>
                ) : (
                  colTasks.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setSelectedTaskId(t.id)}
                      className="rounded-lg border border-border-soft bg-white p-3 text-left shadow-xs transition-colors hover:border-blue/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-strong"
                    >
                      <p className="text-xs font-semibold text-navy">{t.title}</p>
                      <p className="mt-1 truncate text-[11px] text-muted-ink">
                        {t.organisation_name}
                      </p>
                      {t.due_at && (
                        <p className="mt-1 text-[11px] text-blue-strong">
                          Due {formatDateInTimezone(t.due_at, viewerTimezone)}
                        </p>
                      )}
                    </button>
                  ))
                )}
              </div>
            );
          })}
        </section>
      )}

      {viewMode === "calendar" && (
        <section aria-label="Task deadline calendar" className="space-y-3">
          {calendarDayGroups.length === 0 ? (
            <Card className="border-border-soft bg-white">
              <CardContent className="py-10 text-center text-sm text-muted-ink">
                No dated deadlines match the current filters.
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {calendarDayGroups.map(([dayKey, dayTasks]) => (
                <Card key={dayKey} className="border-border-soft bg-white">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base">{dayKey}</CardTitle>
                    <CardDescription>{dayTasks.length} due item(s)</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    {dayTasks.map((t) => (
                      <div
                        key={t.id}
                        className="flex items-start justify-between gap-2 rounded-lg border border-border-soft bg-mist/40 p-2.5 text-xs"
                      >
                        <button
                          type="button"
                          onClick={() => setSelectedTaskId(t.id)}
                          className="text-left font-semibold text-navy hover:text-blue-strong hover:underline"
                        >
                          {t.title}
                        </button>
                        <Badge className={TASK_STATUS_STYLES[t.status]}>
                          {TASK_STATUS_LABELS[t.status]}
                        </Badge>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
