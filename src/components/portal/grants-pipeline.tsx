"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Award,
  CheckSquare,
  Download,
  FileText,
  Lock,
  MessageSquare,
  Plus,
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
import {
  SUPPORTED_CURRENCIES,
  formatDateInTimezone,
  formatMinorInputValue,
  formatMoneyMinor,
  parseMajorToMinor,
  type CurrencyCode,
} from "@/lib/formatters";
import type { ParticipantLabel } from "@/lib/portal/notifications";
import type { PortalGrantRow } from "@/lib/portal/phase5-queries";
import {
  GRANT_RISK_SEVERITIES,
  GRANT_STAGES,
  sumAmountsByCurrency,
  type GrantEligibilityItem,
  type GrantRiskFlag,
  type GrantRiskSeverity,
  type GrantStage,
} from "@/lib/validations/portal-phase5";

interface GrantsPipelineProps {
  role: PortalRole;
  viewerTimezone: string;
  organisations: Array<{ id: string; name: string }>;
  grants: PortalGrantRow[];
  participantsByOrgId: Record<string, ParticipantLabel[]>;
  vaultDocsByOrgId: Record<
    string,
    Array<{ id: string; title: string; visibility: string }>
  >;
  initialSelectedGrantId?: string;
}

const STAGE_LABELS: Record<GrantStage, string> = {
  research: "Research",
  eligibility: "Eligibility",
  drafting: "Drafting",
  review: "Review",
  submitted: "Submitted",
  awarded: "Awarded",
  declined: "Declined",
};

const STAGE_STYLES: Record<GrantStage, string> = {
  research: "border-slate-300 bg-slate-100 text-slate-900",
  eligibility: "border-sky-300 bg-sky-50 text-sky-900",
  drafting: "border-indigo-300 bg-indigo-50 text-indigo-900",
  review: "border-amber-300 bg-amber-50 text-amber-950",
  submitted: "border-blue/40 bg-blue/10 text-blue-strong",
  awarded: "border-emerald-300 bg-emerald-50 text-emerald-900",
  declined: "border-rose-300 bg-rose-50 text-rose-900",
};

const RISK_STYLES: Record<GrantRiskSeverity, string> = {
  low: "border-slate-300 bg-slate-100 text-slate-800",
  medium: "border-amber-300 bg-amber-50 text-amber-950",
  high: "border-rose-300 bg-rose-50 text-rose-900",
};

function appendEligibilityItem(
  existing: GrantEligibilityItem[],
  requirement: string
): GrantEligibilityItem[] {
  return [
    ...existing,
    {
      id: `elig-${globalThis.crypto.randomUUID().slice(0, 8)}`,
      requirement,
      met: false,
      notes: "",
    },
  ];
}

function appendRiskFlagItem(
  existing: GrantRiskFlag[],
  severity: GrantRiskSeverity,
  title: string,
  detail: string
): GrantRiskFlag[] {
  return [
    ...existing,
    {
      id: `risk-${globalThis.crypto.randomUUID().slice(0, 8)}`,
      severity,
      title,
      detail,
      resolved: false,
    },
  ];
}

export function GrantsPipeline({
  role,
  viewerTimezone,
  organisations,
  grants,
  participantsByOrgId,
  vaultDocsByOrgId,
  initialSelectedGrantId,
}: GrantsPipelineProps) {
  const router = useRouter();
  const canManage = role === "admin" || role === "staff";
  const isClient = role === "client";

  const [orgFilter, setOrgFilter] = React.useState("all");
  const [stageFilter, setStageFilter] = React.useState<"all" | GrantStage>("all");
  const [viewMode, setViewMode] = React.useState<"board" | "table">("board");
  const [showCreateForm, setShowCreateForm] = React.useState(false);

  const [selectedGrantId, setSelectedGrantId] = React.useState<string | null>(
    initialSelectedGrantId && grants.some((g) => g.id === initialSelectedGrantId)
      ? initialSelectedGrantId
      : (grants[0]?.id ?? null)
  );

  // Create form state
  const [newOrgId, setNewOrgId] = React.useState(organisations[0]?.id ?? "");
  const [funderName, setFunderName] = React.useState("");
  const [opportunityTitle, setOpportunityTitle] = React.useState("");
  const [amountInput, setAmountInput] = React.useState("");
  const [currencyCode, setCurrencyCode] = React.useState<CurrencyCode>("USD");
  const [deadlineInput, setDeadlineInput] = React.useState("");
  const [nextReportInput, setNextReportInput] = React.useState("");
  const [newStage, setNewStage] = React.useState<GrantStage>("research");
  const [leadWriterId, setLeadWriterId] = React.useState("");
  const [programNotes, setProgramNotes] = React.useState("");

  // Detail state (checklist, risk flags, evidence, comments)
  const [newEligText, setNewEligText] = React.useState("");
  const [newRiskTitle, setNewRiskTitle] = React.useState("");
  const [newRiskSeverity, setNewRiskSeverity] =
    React.useState<GrantRiskSeverity>("medium");
  const [newRiskDetail, setNewRiskDetail] = React.useState("");
  const [claimText, setClaimText] = React.useState("");
  const [sourceReference, setSourceReference] = React.useState("");
  const [evidenceDocId, setEvidenceDocId] = React.useState("");
  const [commentBody, setCommentBody] = React.useState("");
  const [commentVisibility, setCommentVisibility] = React.useState<
    "internal" | "client_shared"
  >(isClient ? "client_shared" : "internal");

  const [busyAction, setBusyAction] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [statusMessage, setStatusMessage] = React.useState<string | null>(null);

  const filteredGrants = grants.filter((g) => {
    if (orgFilter !== "all" && g.organisation_id !== orgFilter) return false;
    if (stageFilter !== "all" && g.stage !== stageFilter) return false;
    return true;
  });

  const selectedGrant =
    grants.find((g) => g.id === selectedGrantId) ?? filteredGrants[0] ?? null;

  const openPipelineTotals = sumAmountsByCurrency(
    filteredGrants
      .filter((g) => g.stage !== "awarded" && g.stage !== "declined")
      .map((g) => ({
        currency_code: g.currency_code,
        amount_minor: g.amount_minor,
      }))
  );

  const createOrgParticipants = (participantsByOrgId[newOrgId] ?? []).filter(
    (p) => p.role !== "client"
  );
  const selectedOrgDocs = selectedGrant
    ? (vaultDocsByOrgId[selectedGrant.organisation_id] ?? [])
    : [];

  async function handleCreateGrant(event: React.FormEvent) {
    event.preventDefault();
    setErrorMessage(null);
    setStatusMessage(null);

    let parsedMinor: number | null = null;
    if (amountInput.trim()) {
      parsedMinor = parseMajorToMinor(amountInput);
      if (parsedMinor === null) {
        setErrorMessage("Enter a valid non-negative grant amount (e.g. 25000.00).");
        return;
      }
    }

    setBusyAction(true);
    try {
      const response = await fetch("/api/portal/grants", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          organisationId: newOrgId,
          funderName,
          opportunityTitle,
          amountMinor: parsedMinor,
          currencyCode,
          deadlineAt: deadlineInput ? `${deadlineInput}T17:00:00.000Z` : null,
          nextReportAt: nextReportInput ? `${nextReportInput}T17:00:00.000Z` : null,
          stage: newStage,
          leadWriterId: leadWriterId || null,
          programNotes,
        }),
      });
      const json = (await response.json()) as {
        error?: string;
        grant?: { id: string };
      };
      if (!response.ok) {
        setErrorMessage(json.error ?? "Failed creating grant opportunity.");
        return;
      }
      setFunderName("");
      setOpportunityTitle("");
      setAmountInput("");
      setDeadlineInput("");
      setNextReportInput("");
      setProgramNotes("");
      setShowCreateForm(false);
      if (json.grant?.id) setSelectedGrantId(json.grant.id);
      setStatusMessage("Grant opportunity added to pipeline.");
      router.refresh();
    } catch {
      setErrorMessage("Network error creating grant opportunity.");
    } finally {
      setBusyAction(false);
    }
  }

  async function patchGrant(
    grantId: string,
    payload: Record<string, unknown>,
    notice: string
  ) {
    setBusyAction(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const response = await fetch(`/api/portal/grants/${grantId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await response.json()) as { error?: string };
      if (!response.ok) {
        setErrorMessage(json.error ?? "Failed updating grant.");
        return;
      }
      setStatusMessage(notice);
      router.refresh();
    } catch {
      setErrorMessage("Network error updating grant.");
    } finally {
      setBusyAction(false);
    }
  }

  async function handleAddEligibilityItem(event: React.FormEvent) {
    event.preventDefault();
    if (!selectedGrant || !newEligText.trim()) return;
    const nextChecklist = appendEligibilityItem(
      selectedGrant.eligibility_checklist,
      newEligText.trim()
    );
    setNewEligText("");
    await patchGrant(
      selectedGrant.id,
      { eligibilityChecklist: nextChecklist },
      "Eligibility item added."
    );
  }

  async function handleToggleEligibility(itemId: string) {
    if (!selectedGrant || !canManage) return;
    const nextChecklist = selectedGrant.eligibility_checklist.map((item) =>
      item.id === itemId ? { ...item, met: !item.met } : item
    );
    await patchGrant(
      selectedGrant.id,
      { eligibilityChecklist: nextChecklist },
      "Eligibility checklist updated."
    );
  }

  async function handleAddRiskFlag(event: React.FormEvent) {
    event.preventDefault();
    if (!selectedGrant || !newRiskTitle.trim()) return;
    const nextFlags = appendRiskFlagItem(
      selectedGrant.risk_flags,
      newRiskSeverity,
      newRiskTitle.trim(),
      newRiskDetail.trim()
    );
    setNewRiskTitle("");
    setNewRiskDetail("");
    await patchGrant(
      selectedGrant.id,
      { riskFlags: nextFlags },
      "Risk flag added."
    );
  }

  async function handleToggleRiskResolved(flagId: string) {
    if (!selectedGrant || !canManage) return;
    const nextFlags = selectedGrant.risk_flags.map((f) =>
      f.id === flagId ? { ...f, resolved: !f.resolved } : f
    );
    await patchGrant(
      selectedGrant.id,
      { riskFlags: nextFlags },
      "Risk flag status updated."
    );
  }

  async function handleAddEvidence(event: React.FormEvent) {
    event.preventDefault();
    if (!selectedGrant) return;
    setBusyAction(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const response = await fetch(
        `/api/portal/grants/${selectedGrant.id}/evidence`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            claimText,
            sourceReference,
            documentId: evidenceDocId || null,
          }),
        }
      );
      const json = (await response.json()) as { error?: string };
      if (!response.ok) {
        setErrorMessage(json.error ?? "Failed linking evidence.");
        return;
      }
      setClaimText("");
      setSourceReference("");
      setEvidenceDocId("");
      setStatusMessage("Supporting grant evidence added.");
      router.refresh();
    } catch {
      setErrorMessage("Network error adding grant evidence.");
    } finally {
      setBusyAction(false);
    }
  }

  async function handleRemoveEvidence(evidenceId: string) {
    setBusyAction(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const response = await fetch(`/api/portal/grant-evidence/${evidenceId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ softDelete: true }),
      });
      const json = (await response.json()) as { error?: string };
      if (!response.ok) {
        setErrorMessage(json.error ?? "Failed removing evidence.");
        return;
      }
      setStatusMessage("Grant evidence item removed.");
      router.refresh();
    } catch {
      setErrorMessage("Network error removing grant evidence.");
    } finally {
      setBusyAction(false);
    }
  }

  async function handleDownloadEvidenceDoc(documentId: string) {
    setErrorMessage(null);
    try {
      const response = await fetch(`/api/portal/documents/${documentId}/download`);
      const json = (await response.json()) as {
        signedUrl?: string;
        error?: string;
      };
      if (!response.ok || !json.signedUrl) {
        setErrorMessage(json.error ?? "Unable to generate signed download link.");
        return;
      }
      window.open(json.signedUrl, "_blank", "noopener,noreferrer");
    } catch {
      setErrorMessage("Network error generating signed link.");
    }
  }

  async function handlePostComment(event: React.FormEvent) {
    event.preventDefault();
    if (!selectedGrant || !commentBody.trim()) return;
    setBusyAction(true);
    setErrorMessage(null);
    try {
      const response = await fetch("/api/portal/comments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          organisationId: selectedGrant.organisation_id,
          entityType: "grant",
          entityId: selectedGrant.id,
          body: commentBody.trim(),
          visibility: isClient ? "client_shared" : commentVisibility,
        }),
      });
      const json = (await response.json()) as { error?: string };
      if (!response.ok) {
        setErrorMessage(json.error ?? "Failed posting comment.");
        return;
      }
      setCommentBody("");
      setStatusMessage("Grant note posted.");
      router.refresh();
    } catch {
      setErrorMessage("Network error posting comment.");
    } finally {
      setBusyAction(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-heading text-2xl font-bold tracking-tight text-navy sm:text-3xl">
            Grants Pipeline &amp; Evidence
          </h1>
          <p className="mt-1 text-sm text-muted-ink">
            Track grant stages, eligibility checks, early compliance risks, reporting dates, and verifiable source claims.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-border-soft bg-white p-1">
            <Button
              type="button"
              variant={viewMode === "board" ? "primary" : "ghost"}
              size="sm"
              onClick={() => setViewMode("board")}
            >
              Pipeline Board
            </Button>
            <Button
              type="button"
              variant={viewMode === "table" ? "primary" : "ghost"}
              size="sm"
              onClick={() => setViewMode("table")}
            >
              Table
            </Button>
          </div>

          {canManage && organisations.length > 0 && (
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={() => setShowCreateForm((prev) => !prev)}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              New Grant Opportunity
            </Button>
          )}
        </div>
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

      {/* Multi-currency summary cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        {SUPPORTED_CURRENCIES.map((code) => (
          <Card key={code} className="border-border-soft bg-white">
            <CardHeader className="pb-2">
              <CardDescription>Open Pipeline ({code})</CardDescription>
              <CardTitle className="text-2xl">
                {formatMoneyMinor(openPipelineTotals[code], code)}
              </CardTitle>
            </CardHeader>
          </Card>
        ))}
      </div>

      {/* Filters */}
      <Card className="border-border-soft bg-white">
        <CardContent className="flex flex-wrap items-end gap-4 pt-6">
          <FormField id="grants-org-filter" label="Client Organisation" className="min-w-48 flex-1">
            <Select
              id="grants-org-filter"
              value={orgFilter}
              onChange={(e) => setOrgFilter(e.target.value)}
            >
              <option value="all">All Accessible Organisations</option>
              {organisations.map((org) => (
                <option key={org.id} value={org.id}>
                  {org.name}
                </option>
              ))}
            </Select>
          </FormField>

          <FormField id="grants-stage-filter" label="Pipeline Stage" className="min-w-44">
            <Select
              id="grants-stage-filter"
              value={stageFilter}
              onChange={(e) => setStageFilter(e.target.value as "all" | GrantStage)}
            >
              <option value="all">All Stages</option>
              {GRANT_STAGES.map((stage) => (
                <option key={stage} value={stage}>
                  {STAGE_LABELS[stage]}
                </option>
              ))}
            </Select>
          </FormField>
        </CardContent>
      </Card>

      {showCreateForm && canManage && (
        <Card className="border-blue/30 bg-white">
          <CardHeader>
            <CardTitle className="text-lg">Add Grant Opportunity</CardTitle>
            <CardDescription>
              Seed with baseline eligibility checks; every claim can link to supporting vault files.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={(e) => void handleCreateGrant(e)} className="grid gap-4 sm:grid-cols-2">
              <FormField id="grant-org" label="Client Organisation" required>
                <Select
                  id="grant-org"
                  value={newOrgId}
                  onChange={(e) => setNewOrgId(e.target.value)}
                  required
                >
                  {organisations.map((org) => (
                    <option key={org.id} value={org.id}>
                      {org.name}
                    </option>
                  ))}
                </Select>
              </FormField>

              <FormField id="grant-funder" label="Funder Name" required>
                <Input
                  id="grant-funder"
                  value={funderName}
                  onChange={(e) => setFunderName(e.target.value)}
                  placeholder="e.g. East Africa Community Foundation"
                  required
                />
              </FormField>

              <FormField id="grant-opportunity" label="Opportunity Title" required className="sm:col-span-2">
                <Input
                  id="grant-opportunity"
                  value={opportunityTitle}
                  onChange={(e) => setOpportunityTitle(e.target.value)}
                  placeholder="e.g. Youth Literacy Capacity Grant 2026"
                  required
                />
              </FormField>

              <FormField id="grant-amount" label="Requested Amount">
                <Input
                  id="grant-amount"
                  value={amountInput}
                  onChange={(e) => setAmountInput(e.target.value)}
                  placeholder="e.g. 50000.00"
                />
              </FormField>

              <FormField id="grant-currency" label="Currency">
                <Select
                  id="grant-currency"
                  value={currencyCode}
                  onChange={(e) => setCurrencyCode(e.target.value as CurrencyCode)}
                >
                  {SUPPORTED_CURRENCIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </Select>
              </FormField>

              <FormField id="grant-deadline" label="Submission Deadline (UTC Date)">
                <Input
                  id="grant-deadline"
                  type="date"
                  value={deadlineInput}
                  onChange={(e) => setDeadlineInput(e.target.value)}
                />
              </FormField>

              <FormField id="grant-next-report" label="Next Reporting Date">
                <Input
                  id="grant-next-report"
                  type="date"
                  value={nextReportInput}
                  onChange={(e) => setNextReportInput(e.target.value)}
                />
              </FormField>

              <FormField id="grant-stage" label="Initial Stage">
                <Select
                  id="grant-stage"
                  value={newStage}
                  onChange={(e) => setNewStage(e.target.value as GrantStage)}
                >
                  {GRANT_STAGES.map((s) => (
                    <option key={s} value={s}>
                      {STAGE_LABELS[s]}
                    </option>
                  ))}
                </Select>
              </FormField>

              <FormField id="grant-writer" label="Lead Writer">
                <Select
                  id="grant-writer"
                  value={leadWriterId}
                  onChange={(e) => setLeadWriterId(e.target.value)}
                >
                  <option value="">Unassigned</option>
                  {createOrgParticipants.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.fullName} ({p.role})
                    </option>
                  ))}
                </Select>
              </FormField>

              <FormField id="grant-notes" label="Program & Eligibility Notes" className="sm:col-span-2">
                <Textarea
                  id="grant-notes"
                  rows={2}
                  value={programNotes}
                  onChange={(e) => setProgramNotes(e.target.value)}
                />
              </FormField>

              <div className="flex flex-wrap gap-2 sm:col-span-2">
                <Button type="submit" variant="primary" disabled={busyAction}>
                  Save Grant Opportunity
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setShowCreateForm(false)}
                >
                  Cancel
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {filteredGrants.length === 0 ? (
        <Card className="border-border-soft bg-white">
          <CardContent className="py-10 text-center text-sm text-muted-ink">
            No grant opportunities match your current filters.
          </CardContent>
        </Card>
      ) : viewMode === "board" ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {GRANT_STAGES.map((stage) => {
            const stageGrants = filteredGrants.filter((g) => g.stage === stage);
            return (
              <Card key={stage} className="border-border-soft bg-white">
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between gap-2">
                    <Badge className={STAGE_STYLES[stage]}>{STAGE_LABELS[stage]}</Badge>
                    <span className="text-xs font-semibold text-muted-ink">
                      {stageGrants.length}
                    </span>
                  </div>
                </CardHeader>
                <CardContent className="space-y-2.5">
                  {stageGrants.length === 0 ? (
                    <p className="text-xs text-muted-ink">No grants in {STAGE_LABELS[stage]}.</p>
                  ) : (
                    stageGrants.map((grant) => {
                      const unresolvedRisks = grant.risk_flags.filter((r) => !r.resolved).length;
                      const active = selectedGrant?.id === grant.id;
                      return (
                        <button
                          key={grant.id}
                          type="button"
                          onClick={() => setSelectedGrantId(grant.id)}
                          className={`w-full rounded-lg border p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-strong ${
                            active
                              ? "border-blue-strong bg-mist/70"
                              : "border-border-soft bg-white hover:bg-mist/40"
                          }`}
                        >
                          <p className="font-semibold text-navy">{grant.opportunity_title}</p>
                          <p className="mt-0.5 text-xs text-muted-ink">
                            {grant.funder_name} • {grant.organisation_name}
                          </p>
                          <div className="mt-2 flex flex-wrap items-center justify-between gap-1 text-xs">
                            <span className="font-medium text-ink">
                              {grant.amount_minor !== null
                                ? formatMoneyMinor(grant.amount_minor, grant.currency_code)
                                : "Amount TBD"}
                            </span>
                            {unresolvedRisks > 0 && (
                              <Badge className="border-rose-300 bg-rose-50 text-rose-900">
                                {unresolvedRisks} risk(s)
                              </Badge>
                            )}
                          </div>
                        </button>
                      );
                    })
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : (
        <Card className="border-border-soft bg-white">
          <CardContent
            tabIndex={0}
            role="region"
            aria-label="Grants pipeline table"
            className="overflow-x-auto pt-6 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-strong"
          >
            <table className="w-full min-w-[680px] text-left text-sm">
              <thead>
                <tr className="border-b border-border-soft text-xs font-semibold uppercase tracking-wide text-muted-ink">
                  <th className="py-2 pr-4">Opportunity / Funder</th>
                  <th className="py-2 pr-4">Organisation</th>
                  <th className="py-2 pr-4">Stage</th>
                  <th className="py-2 pr-4">Amount</th>
                  <th className="py-2 pr-4">Deadline</th>
                  <th className="py-2">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-soft">
                {filteredGrants.map((grant) => (
                  <tr key={grant.id}>
                    <td className="py-3 pr-4">
                      <p className="font-semibold text-navy">{grant.opportunity_title}</p>
                      <p className="text-xs text-muted-ink">{grant.funder_name}</p>
                    </td>
                    <td className="py-3 pr-4 text-xs text-ink">{grant.organisation_name}</td>
                    <td className="py-3 pr-4">
                      <Badge className={STAGE_STYLES[grant.stage]}>
                        {STAGE_LABELS[grant.stage]}
                      </Badge>
                    </td>
                    <td className="py-3 pr-4 text-xs font-medium text-navy">
                      {grant.amount_minor !== null
                        ? formatMoneyMinor(grant.amount_minor, grant.currency_code)
                        : "—"}
                    </td>
                    <td className="py-3 pr-4 text-xs text-muted-ink">
                      {formatDateInTimezone(grant.deadline_at, viewerTimezone)}
                    </td>
                    <td className="py-3">
                      <Button
                        type="button"
                        variant={selectedGrant?.id === grant.id ? "primary" : "secondary"}
                        size="sm"
                        onClick={() => setSelectedGrantId(grant.id)}
                      >
                        Inspect
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}

      {/* Grant Detail Workspace */}
      {selectedGrant && (
        <Card className="border-border-soft bg-white shadow-[0_8px_24px_-12px_rgba(0,27,77,0.12)]">
          <CardHeader className="flex flex-col gap-3 border-b border-border-soft pb-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <Badge className={STAGE_STYLES[selectedGrant.stage]}>
                  {STAGE_LABELS[selectedGrant.stage]}
                </Badge>
                <Badge variant="mist">{selectedGrant.organisation_name}</Badge>
                {selectedGrant.amount_minor !== null && (
                  <Badge variant="blue">
                    {formatMoneyMinor(selectedGrant.amount_minor, selectedGrant.currency_code)}
                  </Badge>
                )}
              </div>
              <CardTitle className="flex items-center gap-2 text-xl">
                <Award className="h-5 w-5 text-blue-strong" aria-hidden="true" />
                {selectedGrant.opportunity_title}
              </CardTitle>
              <CardDescription>
                Funder: {selectedGrant.funder_name} • Submission:{" "}
                {formatDateInTimezone(selectedGrant.deadline_at, viewerTimezone)} • Next report:{" "}
                {formatDateInTimezone(selectedGrant.next_report_at, viewerTimezone)}
                {selectedGrant.lead_writer_name
                  ? ` • Lead: ${selectedGrant.lead_writer_name}`
                  : ""}
              </CardDescription>
            </div>

            {canManage && (
              <div className="flex flex-wrap items-center gap-2">
                <label htmlFor="detail-grant-stage" className="sr-only">
                  Update grant stage
                </label>
                <Select
                  id="detail-grant-stage"
                  value={selectedGrant.stage}
                  disabled={busyAction}
                  onChange={(e) =>
                    void patchGrant(
                      selectedGrant.id,
                      { stage: e.target.value },
                      `Grant stage updated to ${STAGE_LABELS[e.target.value as GrantStage]}.`
                    )
                  }
                >
                  {GRANT_STAGES.map((stage) => (
                    <option key={stage} value={stage}>
                      Move to: {STAGE_LABELS[stage]}
                    </option>
                  ))}
                </Select>

                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={busyAction}
                  onClick={() =>
                    void patchGrant(
                      selectedGrant.id,
                      { softDelete: true },
                      "Grant opportunity archived."
                    )
                  }
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                  Archive
                </Button>
              </div>
            )}
          </CardHeader>

          <CardContent className="space-y-6 pt-6">
            {selectedGrant.program_notes && (
              <div className="rounded-lg bg-mist/60 p-3 text-sm text-ink">
                <span className="font-semibold text-navy">Program notes: </span>
                {selectedGrant.program_notes}
                {selectedGrant.submission_reference && (
                  <p className="mt-1 text-xs text-muted-ink">
                    Submission reference: {selectedGrant.submission_reference}
                  </p>
                )}
              </div>
            )}

            {canManage && (
              <details className="rounded-lg border border-border-soft p-3 text-sm">
                <summary className="cursor-pointer font-semibold text-navy">
                  Edit Grant Details, Amount &amp; Reporting Dates
                </summary>
                <form
                  key={selectedGrant.id}
                  onSubmit={(e) => {
                    e.preventDefault();
                    const fd = new FormData(e.currentTarget);
                    const amtStr = String(fd.get("amount") ?? "");
                    const amountMinor = amtStr.trim() ? parseMajorToMinor(amtStr) : null;
                    if (amtStr.trim() && amountMinor === null) {
                      setErrorMessage("Enter a valid numeric amount.");
                      return;
                    }
                    const dl = String(fd.get("deadline") ?? "").trim();
                    const nr = String(fd.get("nextReport") ?? "").trim();
                    void patchGrant(
                      selectedGrant.id,
                      {
                        amountMinor,
                        currencyCode: String(fd.get("currency")),
                        deadlineAt: dl ? `${dl}T17:00:00.000Z` : null,
                        nextReportAt: nr ? `${nr}T17:00:00.000Z` : null,
                        submissionReference: String(fd.get("subRef") ?? ""),
                        programNotes: String(fd.get("notes") ?? ""),
                      },
                      "Grant details updated."
                    );
                  }}
                  className="mt-4 grid gap-3 sm:grid-cols-3"
                >
                  <FormField id="edit-grant-amount" label="Amount">
                    <Input
                      id="edit-grant-amount"
                      name="amount"
                      defaultValue={formatMinorInputValue(selectedGrant.amount_minor)}
                    />
                  </FormField>
                  <FormField id="edit-grant-currency" label="Currency">
                    <Select
                      id="edit-grant-currency"
                      name="currency"
                      defaultValue={selectedGrant.currency_code}
                    >
                      {SUPPORTED_CURRENCIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </Select>
                  </FormField>
                  <FormField id="edit-grant-ref" label="Submission Reference">
                    <Input
                      id="edit-grant-ref"
                      name="subRef"
                      defaultValue={selectedGrant.submission_reference}
                    />
                  </FormField>
                  <FormField id="edit-grant-deadline" label="Submission Deadline">
                    <Input
                      id="edit-grant-deadline"
                      name="deadline"
                      type="date"
                      defaultValue={selectedGrant.deadline_at?.slice(0, 10) ?? ""}
                    />
                  </FormField>
                  <FormField id="edit-grant-report" label="Next Report Date">
                    <Input
                      id="edit-grant-report"
                      name="nextReport"
                      type="date"
                      defaultValue={selectedGrant.next_report_at?.slice(0, 10) ?? ""}
                    />
                  </FormField>
                  <FormField id="edit-grant-notes" label="Program Notes" className="sm:col-span-3">
                    <Textarea
                      id="edit-grant-notes"
                      name="notes"
                      rows={2}
                      defaultValue={selectedGrant.program_notes}
                    />
                  </FormField>
                  <div>
                    <Button type="submit" size="sm" disabled={busyAction}>
                      Save Changes
                    </Button>
                  </div>
                </form>
              </details>
            )}

            <div className="grid gap-6 lg:grid-cols-2">
              {/* Eligibility Checklist */}
              <div className="space-y-3 rounded-xl border border-border-soft p-4">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="flex items-center gap-2 font-heading text-base font-bold text-navy">
                    <CheckSquare className="h-4 w-4 text-blue-strong" aria-hidden="true" />
                    Eligibility Checklist
                  </h2>
                  <span className="text-xs text-muted-ink">
                    {selectedGrant.eligibility_checklist.filter((i) => i.met).length}/
                    {selectedGrant.eligibility_checklist.length} met
                  </span>
                </div>

                {selectedGrant.eligibility_checklist.length === 0 ? (
                  <p className="text-xs text-muted-ink">No eligibility criteria logged.</p>
                ) : (
                  <ul className="space-y-2">
                    {selectedGrant.eligibility_checklist.map((item) => (
                      <li key={item.id} className="flex items-start gap-2.5 text-sm">
                        <input
                          id={`elig-${item.id}`}
                          type="checkbox"
                          checked={item.met}
                          disabled={!canManage || busyAction}
                          onChange={() => void handleToggleEligibility(item.id)}
                          className="mt-1 h-4 w-4 rounded border-border-soft text-blue-strong focus:ring-blue-strong"
                        />
                        <label
                          htmlFor={`elig-${item.id}`}
                          className={item.met ? "text-muted-ink line-through" : "text-ink"}
                        >
                          {item.requirement}
                        </label>
                      </li>
                    ))}
                  </ul>
                )}

                {canManage && (
                  <form
                    onSubmit={(e) => void handleAddEligibilityItem(e)}
                    className="flex flex-wrap gap-2 pt-2"
                  >
                    <Input
                      aria-label="New eligibility check"
                      value={newEligText}
                      onChange={(e) => setNewEligText(e.target.value)}
                      placeholder="Add eligibility criterion..."
                      className="min-w-44 flex-1"
                    />
                    <Button type="submit" size="sm" variant="secondary" disabled={busyAction}>
                      Add Check
                    </Button>
                  </form>
                )}
              </div>

              {/* Risk Flags */}
              <div className="space-y-3 rounded-xl border border-border-soft p-4">
                <h2 className="flex items-center gap-2 font-heading text-base font-bold text-navy">
                  <AlertTriangle className="h-4 w-4 text-amber-700" aria-hidden="true" />
                  Compliance &amp; Eligibility Risks
                </h2>

                {selectedGrant.risk_flags.length === 0 ? (
                  <p className="text-xs text-muted-ink">No risk flags recorded.</p>
                ) : (
                  <ul className="space-y-2">
                    {selectedGrant.risk_flags.map((flag) => (
                      <li
                        key={flag.id}
                        className="rounded-lg border border-border-soft bg-mist/40 p-2.5 text-xs"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <Badge className={RISK_STYLES[flag.severity]}>
                              {flag.severity}
                            </Badge>
                            <span
                              className={
                                flag.resolved
                                  ? "font-semibold text-muted-ink line-through"
                                  : "font-semibold text-navy"
                              }
                            >
                              {flag.title}
                            </span>
                          </div>
                          {canManage && (
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              onClick={() => void handleToggleRiskResolved(flag.id)}
                            >
                              {flag.resolved ? "Reopen" : "Resolve"}
                            </Button>
                          )}
                        </div>
                        {flag.detail && (
                          <p className="mt-1 text-muted-ink">{flag.detail}</p>
                        )}
                      </li>
                    ))}
                  </ul>
                )}

                {canManage && (
                  <form onSubmit={(e) => void handleAddRiskFlag(e)} className="space-y-2 pt-2">
                    <div className="flex flex-wrap gap-2">
                      <Input
                        aria-label="Risk flag title"
                        value={newRiskTitle}
                        onChange={(e) => setNewRiskTitle(e.target.value)}
                        placeholder="Flag an eligibility or budget gap..."
                        className="min-w-40 flex-1"
                      />
                      <Select
                        aria-label="Risk severity"
                        value={newRiskSeverity}
                        onChange={(e) =>
                          setNewRiskSeverity(e.target.value as GrantRiskSeverity)
                        }
                        className="w-28"
                      >
                        {GRANT_RISK_SEVERITIES.map((sev) => (
                          <option key={sev} value={sev}>
                            {sev}
                          </option>
                        ))}
                      </Select>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Input
                        aria-label="Risk detail"
                        value={newRiskDetail}
                        onChange={(e) => setNewRiskDetail(e.target.value)}
                        placeholder="Optional mitigation details"
                        className="min-w-44 flex-1"
                      />
                      <Button type="submit" size="sm" variant="secondary" disabled={busyAction}>
                        Flag Risk
                      </Button>
                    </div>
                  </form>
                )}
              </div>
            </div>

            {/* Linked Evidence Claims */}
            <div className="space-y-3 rounded-xl border border-border-soft p-4">
              <h2 className="flex items-center gap-2 font-heading text-base font-bold text-navy">
                <FileText className="h-4 w-4 text-blue-strong" aria-hidden="true" />
                Supporting Evidence Claims ({selectedGrant.evidence.length})
              </h2>

              {selectedGrant.evidence.length === 0 ? (
                <p className="text-xs text-muted-ink">
                  No proposal claims linked to source documents yet.
                </p>
              ) : (
                <ul className="divide-y divide-border-soft">
                  {selectedGrant.evidence.map((ev) => (
                    <li
                      key={ev.id}
                      className="flex flex-wrap items-start justify-between gap-3 py-3 text-sm"
                    >
                      <div className="min-w-0 space-y-1">
                        <p className="font-medium text-ink">{ev.claim_text}</p>
                        <p className="text-xs text-muted-ink">
                          Source: {ev.source_reference}
                        </p>
                        {ev.document_id && ev.document_accessible && ev.document_title && (
                          <p className="text-xs font-medium text-blue-strong">
                            Vault document: {ev.document_title}
                          </p>
                        )}
                        {ev.document_id && !ev.document_accessible && (
                          <p className="inline-flex items-center gap-1 text-xs text-muted-ink">
                            <Lock className="h-3 w-3" aria-hidden="true" />
                            Internal vault document linked (access restricted)
                          </p>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        {ev.document_id && ev.document_accessible && (
                          <Button
                            type="button"
                            size="sm"
                            variant="secondary"
                            onClick={() =>
                              void handleDownloadEvidenceDoc(ev.document_id!)
                            }
                          >
                            <Download className="h-3.5 w-3.5" aria-hidden="true" />
                            Download (60s)
                          </Button>
                        )}
                        {canManage && (
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            disabled={busyAction}
                            onClick={() => void handleRemoveEvidence(ev.id)}
                          >
                            Remove
                          </Button>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}

              {canManage && (
                <form
                  onSubmit={(e) => void handleAddEvidence(e)}
                  className="grid gap-3 border-t border-border-soft pt-4 sm:grid-cols-3"
                >
                  <FormField id="ev-claim" label="Claim / Statistic in Proposal" required>
                    <Input
                      id="ev-claim"
                      value={claimText}
                      onChange={(e) => setClaimText(e.target.value)}
                      placeholder="e.g. Served 420 students in 2025"
                      required
                    />
                  </FormField>
                  <FormField id="ev-source" label="Source Reference" required>
                    <Input
                      id="ev-source"
                      value={sourceReference}
                      onChange={(e) => setSourceReference(e.target.value)}
                      placeholder="e.g. FY25 Impact Register Table 2"
                      required
                    />
                  </FormField>
                  <FormField id="ev-doc" label="Link Vault Document (Optional)">
                    <Select
                      id="ev-doc"
                      value={evidenceDocId}
                      onChange={(e) => setEvidenceDocId(e.target.value)}
                    >
                      <option value="">No vault file linked</option>
                      {selectedOrgDocs.map((doc) => (
                        <option key={doc.id} value={doc.id}>
                          {doc.title} ({doc.visibility})
                        </option>
                      ))}
                    </Select>
                  </FormField>
                  <div className="sm:col-span-3">
                    <Button type="submit" size="sm" variant="secondary" disabled={busyAction}>
                      Link Evidence Claim
                    </Button>
                  </div>
                </form>
              )}
            </div>

            {/* Threaded Grant Comments */}
            <div className="space-y-3 rounded-xl border border-border-soft p-4">
              <h2 className="flex items-center gap-2 font-heading text-base font-bold text-navy">
                <MessageSquare className="h-4 w-4 text-blue-strong" aria-hidden="true" />
                Grant Collaboration Notes ({selectedGrant.comments.length})
              </h2>

              {selectedGrant.comments.length === 0 ? (
                <p className="text-xs text-muted-ink">No comments posted on this grant yet.</p>
              ) : (
                <ul className="space-y-2">
                  {selectedGrant.comments.map((c) => (
                    <li key={c.id} className="rounded-lg bg-mist/60 p-3 text-sm">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-navy">{c.author_name}</span>
                        <div className="flex items-center gap-2">
                          <Badge variant={c.visibility === "client_shared" ? "blue" : "mist"}>
                            {c.visibility === "client_shared" ? "Client Shared" : "Internal"}
                          </Badge>
                          <span className="text-muted-ink">
                            {formatDateInTimezone(c.created_at, viewerTimezone, true)}
                          </span>
                        </div>
                      </div>
                      <p className="mt-1 text-ink">{c.body}</p>
                    </li>
                  ))}
                </ul>
              )}

              <form onSubmit={(e) => void handlePostComment(e)} className="space-y-2 pt-2">
                <Textarea
                  aria-label="Post grant comment"
                  rows={2}
                  value={commentBody}
                  onChange={(e) => setCommentBody(e.target.value)}
                  placeholder="Share a draft review update or partner note..."
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  {!isClient ? (
                    <Select
                      aria-label="Grant comment visibility"
                      value={commentVisibility}
                      onChange={(e) =>
                        setCommentVisibility(e.target.value as "internal" | "client_shared")
                      }
                      className="w-48"
                    >
                      <option value="internal">Internal Team Only</option>
                      <option value="client_shared">Shared with Client</option>
                    </Select>
                  ) : (
                    <span className="text-xs text-muted-ink">
                      Shared with your Tolione delivery team
                    </span>
                  )}
                  <Button type="submit" size="sm" variant="primary" disabled={busyAction}>
                    Post Note
                  </Button>
                </div>
              </form>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
