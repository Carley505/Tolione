"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  CheckCircle2,
  FolderKanban,
  Layers,
  Plus,
  Trash2,
} from "lucide-react";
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
import { formatDateInTimezone } from "@/lib/formatters";
import type {
  PortalEngagementRow,
  PortalTemplateRow,
} from "@/lib/portal/phase4-queries";
import { SERVICE_PILLARS, type ServicePillar } from "@/lib/validations/portal-phase3";
import {
  ENGAGEMENT_MODELS,
  ENGAGEMENT_STATUSES,
  TASK_RECURRENCE_RULES,
  type EngagementModel,
  type EngagementStatus,
  type TaskRecurrenceRule,
} from "@/lib/validations/portal-phase4";

interface EngagementsManagerProps {
  role: PortalRole;
  viewerTimezone: string;
  organisations: Array<{ id: string; name: string }>;
  engagements: PortalEngagementRow[];
  templates: PortalTemplateRow[];
}

const ENG_STATUS_STYLES: Record<EngagementStatus, string> = {
  draft: "border-slate-300 bg-slate-100 text-slate-800",
  active: "border-emerald-300 bg-emerald-50 text-emerald-900",
  paused: "border-amber-300 bg-amber-50 text-amber-950",
  completed: "border-blue/30 bg-blue/10 text-blue-strong",
};

export function EngagementsManager({
  role,
  viewerTimezone,
  organisations,
  engagements,
  templates,
}: EngagementsManagerProps) {
  const router = useRouter();
  const canManage = role === "admin" || role === "staff";
  const isAdmin = role === "admin";

  const [orgFilter, setOrgFilter] = React.useState("all");
  const [showCreateForm, setShowCreateForm] = React.useState(false);
  const [showTemplateForm, setShowTemplateForm] = React.useState(false);

  // Create engagement form state
  const [selectedOrgId, setSelectedOrgId] = React.useState(organisations[0]?.id ?? "");
  const [selectedTemplateId, setSelectedTemplateId] = React.useState("");
  const [title, setTitle] = React.useState("");
  const [servicePillar, setServicePillar] = React.useState<ServicePillar>("books");
  const [engagementModel, setEngagementModel] =
    React.useState<EngagementModel>("retainer");
  const [startDate, setStartDate] = React.useState("");
  const [notes, setNotes] = React.useState("");

  // Admin custom template form state
  const [tplName, setTplName] = React.useState("");
  const [tplPillar, setTplPillar] = React.useState<ServicePillar>("books");
  const [tplModel, setTplModel] = React.useState<EngagementModel>("retainer");
  const [tplDesc, setTplDesc] = React.useState("");
  const [tplTaskTitle, setTplTaskTitle] = React.useState("");
  const [tplTaskRecurrence, setTplTaskRecurrence] = React.useState<"" | TaskRecurrenceRule>(
    "monthly"
  );

  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [statusMessage, setStatusMessage] = React.useState<string | null>(null);

  const filteredEngagements = engagements.filter((e) =>
    orgFilter === "all" ? true : e.organisation_id === orgFilter
  );

  const selectedTemplate = templates.find((t) => t.id === selectedTemplateId) ?? null;

  function handleTemplateChange(tplId: string) {
    setSelectedTemplateId(tplId);
    const tpl = templates.find((t) => t.id === tplId);
    if (!tpl) return;
    setServicePillar(tpl.service_pillar);
    setEngagementModel(tpl.default_model);
    if (!title.trim()) {
      setTitle(tpl.name);
    }
  }

  async function handleCreateEngagement(event: React.FormEvent) {
    event.preventDefault();
    setErrorMessage(null);
    setStatusMessage(null);
    setSubmitting(true);

    try {
      const response = await fetch("/api/portal/engagements", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          organisationId: selectedOrgId,
          templateId: selectedTemplateId || null,
          title: title.trim(),
          servicePillar,
          engagementModel,
          status: "active",
          notes: notes.trim(),
          startDate: startDate || undefined,
        }),
      });

      const payload = (await response.json()) as {
        error?: string;
        spawnedTaskCount?: number;
      };
      if (!response.ok) {
        setErrorMessage(payload.error ?? "Failed creating engagement.");
        return;
      }

      const spawned = payload.spawnedTaskCount ?? 0;
      setStatusMessage(
        spawned > 0
          ? `Engagement created with ${spawned} template starter tasks.`
          : "Engagement created."
      );
      setTitle("");
      setNotes("");
      setSelectedTemplateId("");
      setShowCreateForm(false);
      router.refresh();
    } catch {
      setErrorMessage("Network error creating engagement.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCreateCustomTemplate(event: React.FormEvent) {
    event.preventDefault();
    setErrorMessage(null);
    setStatusMessage(null);
    setSubmitting(true);

    try {
      const response = await fetch("/api/portal/templates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: tplName.trim(),
          servicePillar: tplPillar,
          defaultModel: tplModel,
          description: tplDesc.trim(),
          taskBlueprints: [
            {
              title: tplTaskTitle.trim(),
              description: tplDesc.trim(),
              offsetDays: 7,
              recurrenceRule: tplTaskRecurrence || null,
              visibility: "internal",
            },
          ],
        }),
      });

      const payload = (await response.json()) as { error?: string };
      if (!response.ok) {
        setErrorMessage(payload.error ?? "Failed saving custom template.");
        return;
      }

      setStatusMessage(`Custom template "${tplName.trim()}" saved.`);
      setTplName("");
      setTplDesc("");
      setTplTaskTitle("");
      setShowTemplateForm(false);
      router.refresh();
    } catch {
      setErrorMessage("Network error saving custom template.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleStatusUpdate(engagementId: string, nextStatus: EngagementStatus) {
    setBusyId(engagementId);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const response = await fetch(`/api/portal/engagements/${engagementId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const payload = (await response.json()) as { error?: string };
      if (!response.ok) {
        setErrorMessage(payload.error ?? "Failed updating engagement status.");
        return;
      }
      setStatusMessage(`Engagement status updated to ${nextStatus}.`);
      router.refresh();
    } catch {
      setErrorMessage("Network error updating engagement.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleArchive(engagementId: string, label: string) {
    setBusyId(engagementId);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const response = await fetch(`/api/portal/engagements/${engagementId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ softDelete: true }),
      });
      const payload = (await response.json()) as { error?: string };
      if (!response.ok) {
        setErrorMessage(payload.error ?? "Failed archiving engagement.");
        return;
      }
      setStatusMessage(`Archived engagement "${label}".`);
      router.refresh();
    } catch {
      setErrorMessage("Network error archiving engagement.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-heading text-2xl font-bold tracking-tight text-navy sm:text-3xl">
            {role === "client" ? "Projects & Engagements" : "Engagements & Templates"}
          </h1>
          <p className="mt-1 text-sm text-muted-ink">
            {canManage
              ? "Launch recurring retainers, grant scopes, or audit prep workflows from standardized task templates."
              : "Active workstreams, delivery scopes, and milestone progress for your organisation."}
          </p>
        </div>

        {canManage && (
          <div className="flex flex-wrap gap-2">
            {isAdmin && (
              <Button
                type="button"
                variant="secondary"
                onClick={() => setShowTemplateForm((p) => !p)}
              >
                <Layers className="h-4 w-4" aria-hidden="true" />
                {showTemplateForm ? "Close Template Builder" : "New Template"}
              </Button>
            )}
            <Button
              type="button"
              onClick={() => {
                if (!selectedOrgId && organisations[0]) {
                  setSelectedOrgId(organisations[0].id);
                }
                setShowCreateForm((p) => !p);
              }}
              disabled={organisations.length === 0}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              New Engagement
            </Button>
          </div>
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

      {isAdmin && showTemplateForm && (
        <Card className="border-blue/30 bg-white">
          <CardHeader>
            <CardTitle>Create Custom Engagement Template</CardTitle>
            <CardDescription>
              Saved templates appear across Monthly Close, Grant Application, and Audit Prep options.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreateCustomTemplate} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-3">
                <FormField id="tpl-name" label="Template name" required>
                  <Input
                    id="tpl-name"
                    value={tplName}
                    onChange={(e) => setTplName(e.target.value)}
                    placeholder="Quarterly Board Pack"
                    required
                  />
                </FormField>
                <FormField id="tpl-pillar" label="Service pillar" required>
                  <Select
                    id="tpl-pillar"
                    value={tplPillar}
                    onChange={(e) => setTplPillar(e.target.value as ServicePillar)}
                  >
                    {SERVICE_PILLARS.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </Select>
                </FormField>
                <FormField id="tpl-model" label="Default model" required>
                  <Select
                    id="tpl-model"
                    value={tplModel}
                    onChange={(e) => setTplModel(e.target.value as EngagementModel)}
                  >
                    {ENGAGEMENT_MODELS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </Select>
                </FormField>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <FormField id="tpl-starter-task" label="Starter task title" required>
                  <Input
                    id="tpl-starter-task"
                    value={tplTaskTitle}
                    onChange={(e) => setTplTaskTitle(e.target.value)}
                    placeholder="Prepare financial governance summary"
                    required
                  />
                </FormField>
                <FormField id="tpl-starter-recurrence" label="Task recurrence">
                  <Select
                    id="tpl-starter-recurrence"
                    value={tplTaskRecurrence}
                    onChange={(e) =>
                      setTplTaskRecurrence(e.target.value as "" | TaskRecurrenceRule)
                    }
                  >
                    <option value="">One-time task</option>
                    {TASK_RECURRENCE_RULES.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </Select>
                </FormField>
              </div>
              <FormField id="tpl-desc" label="Template description">
                <Textarea
                  id="tpl-desc"
                  rows={2}
                  value={tplDesc}
                  onChange={(e) => setTplDesc(e.target.value)}
                />
              </FormField>
              <div className="flex flex-wrap gap-3">
                <Button type="submit" disabled={submitting}>
                  {submitting ? "Saving..." : "Save Custom Template"}
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setShowTemplateForm(false)}
                >
                  Cancel
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {canManage && showCreateForm && (
        <Card className="border-blue/35 bg-white shadow-[0_12px_30px_-14px_rgba(0,27,77,0.18)]">
          <CardHeader>
            <CardTitle>Launch Client Engagement</CardTitle>
            <CardDescription>
              Select a starter template to automatically spawn its recurring or milestone task schedule.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreateEngagement} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <FormField id="eng-org" label="Client organisation" required>
                  <Select
                    id="eng-org"
                    value={selectedOrgId}
                    onChange={(e) => setSelectedOrgId(e.target.value)}
                    required
                  >
                    {organisations.map((org) => (
                      <option key={org.id} value={org.id}>
                        {org.name}
                      </option>
                    ))}
                  </Select>
                </FormField>

                <FormField id="eng-template" label="Starter template (optional)">
                  <Select
                    id="eng-template"
                    value={selectedTemplateId}
                    onChange={(e) => handleTemplateChange(e.target.value)}
                  >
                    <option value="">Custom engagement (no template tasks)</option>
                    {templates.map((tpl) => (
                      <option key={tpl.id} value={tpl.id}>
                        {tpl.name} ({tpl.service_pillar} • {tpl.task_blueprints.length} tasks)
                      </option>
                    ))}
                  </Select>
                </FormField>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <FormField
                  id="eng-title"
                  label="Engagement title"
                  required
                  className="sm:col-span-2"
                >
                  <Input
                    id="eng-title"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="FY26 Monthly Close Retainer"
                    required
                  />
                </FormField>
                <FormField id="eng-pillar" label="Service pillar" required>
                  <Select
                    id="eng-pillar"
                    value={servicePillar}
                    onChange={(e) => setServicePillar(e.target.value as ServicePillar)}
                  >
                    {SERVICE_PILLARS.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </Select>
                </FormField>
                <FormField id="eng-model" label="Engagement model" required>
                  <Select
                    id="eng-model"
                    value={engagementModel}
                    onChange={(e) => setEngagementModel(e.target.value as EngagementModel)}
                  >
                    {ENGAGEMENT_MODELS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </Select>
                </FormField>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <FormField
                  id="eng-start-date"
                  label="Schedule anchor date"
                  hint="Optional; defaults to today when calculating template task due dates."
                >
                  <Input
                    id="eng-start-date"
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                  />
                </FormField>
                <FormField id="eng-notes" label="Delivery notes / scope summary">
                  <Input
                    id="eng-notes"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Key funder deadlines or monthly cutoff schedule"
                  />
                </FormField>
              </div>

              {selectedTemplate && (
                <div className="rounded-lg border border-border-soft bg-mist/60 p-3 text-xs text-navy">
                  <p className="font-semibold">
                    Template preview ({selectedTemplate.task_blueprints.length} starter tasks):
                  </p>
                  <ul className="mt-1.5 list-disc space-y-0.5 pl-4 text-muted-ink">
                    {selectedTemplate.task_blueprints.map((bp, i) => (
                      <li key={i}>
                        {bp.title} (+{bp.offsetDays}d
                        {bp.recurrenceRule ? `, ${bp.recurrenceRule}` : ""}, {bp.visibility})
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="flex flex-wrap gap-3">
                <Button type="submit" disabled={submitting}>
                  {submitting ? "Creating..." : "Create Engagement"}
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

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border-soft bg-white p-4">
        <p className="text-sm font-semibold text-navy">
          Active &amp; Recent Engagements ({filteredEngagements.length})
        </p>

        {organisations.length > 1 && (
          <div className="w-full sm:w-64">
            <label htmlFor="eng-filter-org" className="sr-only">
              Filter engagements by organisation
            </label>
            <Select
              id="eng-filter-org"
              value={orgFilter}
              onChange={(e) => setOrgFilter(e.target.value)}
            >
              <option value="all">All accessible organisations</option>
              {organisations.map((org) => (
                <option key={org.id} value={org.id}>
                  {org.name}
                </option>
              ))}
            </Select>
          </div>
        )}
      </div>

      {filteredEngagements.length === 0 ? (
        <Card className="border-border-soft bg-white">
          <CardContent className="py-10 text-center text-sm text-muted-ink">
            No engagements recorded yet.
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filteredEngagements.map((eng) => {
            const isBusy = busyId === eng.id;
            return (
              <Card key={eng.id} className="border-border-soft bg-white">
                <CardHeader className="pb-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-1">
                      <CardTitle className="flex items-center gap-2 text-lg">
                        <FolderKanban
                          className="h-5 w-5 shrink-0 text-blue-strong"
                          aria-hidden="true"
                        />
                        {eng.title}
                      </CardTitle>
                      <CardDescription>
                        {eng.organisation_name} • Started{" "}
                        {formatDateInTimezone(eng.created_at, viewerTimezone)}
                      </CardDescription>
                    </div>
                    <Badge className={`capitalize ${ENG_STATUS_STYLES[eng.status]}`}>
                      {eng.status}
                    </Badge>
                  </div>
                </CardHeader>

                <CardContent className="space-y-3 text-sm">
                  <div className="flex flex-wrap gap-1.5">
                    <Badge variant="mist" className="capitalize">
                      {eng.service_pillar}
                    </Badge>
                    <Badge variant="blue" className="capitalize">
                      {eng.engagement_model}
                    </Badge>
                    <Badge variant="mist">
                      Tasks: {eng.task_open_count} open / {eng.task_total_count} total
                    </Badge>
                  </div>

                  {eng.notes && (
                    <p className="rounded-lg bg-mist/60 p-3 text-xs text-ink">
                      {eng.notes}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    {canManage ? (
                      <>
                        <div className="flex items-center gap-2">
                          <label htmlFor={`eng-status-${eng.id}`} className="sr-only">
                            Status for {eng.title}
                          </label>
                          <Select
                            id={`eng-status-${eng.id}`}
                            value={eng.status}
                            disabled={isBusy}
                            onChange={(e) =>
                              void handleStatusUpdate(
                                eng.id,
                                e.target.value as EngagementStatus
                              )
                            }
                            className="w-36"
                          >
                            {ENGAGEMENT_STATUSES.map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </Select>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            aria-label={`Archive ${eng.title}`}
                            disabled={isBusy}
                            onClick={() => void handleArchive(eng.id, eng.title)}
                          >
                            <Trash2 className="h-4 w-4 text-muted-ink" aria-hidden="true" />
                          </Button>
                        </div>

                        <Link
                          href={`/portal/tasks?org=${eng.organisation_id}`}
                          prefetch={false}
                          className={buttonVariants({ variant: "secondary", size: "sm" })}
                        >
                          View Tasks
                          <ArrowRight className="h-4 w-4" aria-hidden="true" />
                        </Link>
                      </>
                    ) : (
                      <Link
                        href="/portal/documents"
                        prefetch={false}
                        className={buttonVariants({ variant: "secondary", size: "sm" })}
                      >
                        Shared Documents &amp; Requests
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </Link>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
