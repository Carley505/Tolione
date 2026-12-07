import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import type { PortalRole } from "@/lib/auth/session-rules";
import type { CurrencyCode } from "@/lib/formatters";
import {
  loadAuthorizedOrgParticipants,
  type ParticipantLabel,
} from "@/lib/portal/notifications";
import type { PortalCommentRow } from "@/lib/portal/phase4-queries";
import type { CommentVisibility } from "@/lib/validations/portal-phase4";
import {
  normalizeGrantEligibilityChecklist,
  normalizeGrantRiskFlags,
  sumAmountsByCurrency,
  type GrantEligibilityItem,
  type GrantRiskFlag,
  type GrantStage,
  type InvoiceStatus,
  type PayoutStatus,
  type TimeEntryStatus,
} from "@/lib/validations/portal-phase5";

export interface PortalGrantEvidenceRow {
  id: string;
  grant_id: string;
  organisation_id: string;
  claim_text: string;
  source_reference: string;
  document_id: string | null;
  document_title: string | null;
  document_accessible: boolean;
  created_at: string;
}

export interface PortalGrantRow {
  id: string;
  organisation_id: string;
  organisation_name: string;
  funder_name: string;
  opportunity_title: string;
  amount_minor: number | null;
  currency_code: CurrencyCode;
  deadline_at: string | null;
  next_report_at: string | null;
  submitted_at: string | null;
  decision_at: string | null;
  stage: GrantStage;
  lead_writer_id: string | null;
  lead_writer_name: string | null;
  program_notes: string;
  submission_reference: string;
  eligibility_checklist: GrantEligibilityItem[];
  risk_flags: GrantRiskFlag[];
  evidence: PortalGrantEvidenceRow[];
  comments: PortalCommentRow[];
  created_at: string;
}

export interface PortalTimeEntryRow {
  id: string;
  contractor_profile_id: string;
  contractor_name: string;
  organisation_id: string;
  organisation_name: string;
  task_id: string | null;
  task_title: string | null;
  work_date: string;
  duration_minutes: number;
  notes: string;
  status: TimeEntryStatus;
  review_notes: string;
  submitted_at: string | null;
  reviewed_by: string | null;
  reviewed_by_name: string | null;
  reviewed_at: string | null;
  payout_id: string | null;
  created_at: string;
}

export interface PortalPayoutRow {
  id: string;
  contractor_profile_id: string;
  contractor_name: string;
  currency_code: CurrencyCode;
  amount_minor: number;
  period_start: string | null;
  period_end: string | null;
  status: PayoutStatus;
  paid_at: string | null;
  reference_note: string;
  created_at: string;
}

export interface PortalInvoiceItemRow {
  id: string;
  invoice_id: string;
  description: string;
  quantity_hundredths: number;
  unit_amount_minor: number;
  line_total_minor: number;
}

export interface PortalInvoiceRow {
  id: string;
  organisation_id: string;
  organisation_name: string;
  invoice_number: string;
  currency_code: CurrencyCode;
  subtotal_minor: number;
  total_minor: number;
  status: InvoiceStatus;
  issued_at: string | null;
  due_at: string | null;
  paid_at: string | null;
  notes: string;
  payment_reference: string;
  items: PortalInvoiceItemRow[];
  created_at: string;
}

export interface AdminContractorPayoutSummary {
  contractor_id: string;
  contractor_profile_id: string;
  full_name: string;
  status: string;
  hourly_rate_minor: number | null;
  currency_code: CurrencyCode | null;
  unlinkedApprovedEntries: Array<{
    id: string;
    organisation_name: string;
    work_date: string;
    duration_minutes: number;
  }>;
}

export interface PortalPhase5DashboardExtras {
  grantOpenCount: number;
  grantAwardedCount: number;
  grantPipelineByCurrency: Record<CurrencyCode, number>;
  upcomingGrantMilestones: Array<{
    id: string;
    organisation_name: string;
    opportunity_title: string;
    stage: GrantStage;
    due_at: string;
    kind: "deadline" | "report";
  }>;
  pendingTimeApprovalsCount: number;
  pendingTimeQueue: Array<{
    id: string;
    organisation_name: string;
    contractor_name: string;
    work_date: string;
    duration_minutes: number;
  }>;
  contractorWorkload: Array<{
    profile_id: string;
    full_name: string;
    openTasksCount: number;
    monthlyLoggedMinutes: number;
  }>;
  ownMonthlyMinutes: number;
  ownPayoutPendingCount: number;
  unpaidInvoicesCount: number;
  overdueInvoicesCount: number;
  unpaidInvoicesByCurrency: Record<CurrencyCode, number>;
}

function toCurrency(raw: unknown): CurrencyCode {
  if (raw === "CAD" || raw === "KES") return raw;
  return "USD";
}

export async function getPortalPhase5DashboardExtras(
  supabase: SupabaseClient,
  role: PortalRole,
  userId: string
): Promise<PortalPhase5DashboardExtras> {
  const now = new Date();
  const monthStartDate = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}-01`;

  const canReadTime = role === "admin" || role === "staff" || role === "contractor";
  const canReadInvoices = role === "admin" || role === "client";

  const [
    { data: orgRows },
    { data: grantRows },
    { data: timeRows },
    { data: taskRows },
    { data: invoiceRows },
    { data: payoutRows },
  ] = await Promise.all([
    supabase.from("organisations").select("id, name").is("deleted_at", null),
    supabase
      .from("grants")
      .select(
        "id, organisation_id, opportunity_title, amount_minor, currency_code, stage, deadline_at, next_report_at"
      )
      .is("deleted_at", null),
    canReadTime
      ? supabase
          .from("time_entries")
          .select(
            "id, contractor_profile_id, organisation_id, work_date, duration_minutes, status"
          )
          .is("deleted_at", null)
          .limit(300)
      : Promise.resolve({ data: [] }),
    role === "admin" || role === "staff"
      ? supabase
          .from("tasks")
          .select("id, organisation_id, assignee_id, status")
          .is("deleted_at", null)
          .neq("status", "done")
      : Promise.resolve({ data: [] }),
    canReadInvoices
      ? supabase
          .from("invoices")
          .select("id, currency_code, total_minor, status")
          .is("deleted_at", null)
      : Promise.resolve({ data: [] }),
    role === "contractor"
      ? supabase
          .from("payouts")
          .select("id, status")
          .eq("contractor_profile_id", userId)
          .is("deleted_at", null)
          .in("status", ["pending", "approved"])
      : Promise.resolve({ data: [] }),
  ]);

  const orgMap = new Map((orgRows ?? []).map((o) => [String(o.id), String(o.name)]));
  const participants = await loadAuthorizedOrgParticipants(
    supabase,
    Array.from(orgMap.keys())
  );

  // Grants
  const openPipelineGrants: Array<{ currency_code: CurrencyCode; amount_minor: number | null }> = [];
  let grantAwardedCount = 0;
  const upcomingGrantMilestones: PortalPhase5DashboardExtras["upcomingGrantMilestones"] = [];

  for (const g of grantRows ?? []) {
    const stage = (g.stage as GrantStage) || "research";
    if (stage === "awarded") grantAwardedCount += 1;
    if (stage !== "awarded" && stage !== "declined") {
      openPipelineGrants.push({
        currency_code: toCurrency(g.currency_code),
        amount_minor: g.amount_minor !== null ? Number(g.amount_minor) : null,
      });
    }
    if (g.deadline_at && stage !== "awarded" && stage !== "declined") {
      upcomingGrantMilestones.push({
        id: String(g.id),
        organisation_name: orgMap.get(String(g.organisation_id)) ?? "Organisation",
        opportunity_title: String(g.opportunity_title),
        stage,
        due_at: String(g.deadline_at),
        kind: "deadline",
      });
    } else if (g.next_report_at && stage === "awarded") {
      upcomingGrantMilestones.push({
        id: String(g.id),
        organisation_name: orgMap.get(String(g.organisation_id)) ?? "Organisation",
        opportunity_title: String(g.opportunity_title),
        stage,
        due_at: String(g.next_report_at),
        kind: "report",
      });
    }
  }
  upcomingGrantMilestones.sort((a, b) => a.due_at.localeCompare(b.due_at));

  // Time & Contractor Workload
  const pendingEntries = (timeRows ?? []).filter((t) => t.status === "submitted");
  const pendingTimeQueue = pendingEntries.slice(0, 5).map((t) => ({
    id: String(t.id),
    organisation_name: orgMap.get(String(t.organisation_id)) ?? "Organisation",
    contractor_name:
      participants.byProfileId.get(String(t.contractor_profile_id))?.fullName ??
      "Contractor",
    work_date: String(t.work_date),
    duration_minutes: Number(t.duration_minutes ?? 0),
  }));

  const workloadMap = new Map<
    string,
    { profile_id: string; full_name: string; openTasksCount: number; monthlyLoggedMinutes: number }
  >();

  for (const participant of participants.byProfileId.values()) {
    if (participant.role === "contractor") {
      workloadMap.set(participant.id, {
        profile_id: participant.id,
        full_name: participant.fullName,
        openTasksCount: 0,
        monthlyLoggedMinutes: 0,
      });
    }
  }

  for (const t of taskRows ?? []) {
    if (!t.assignee_id) continue;
    const id = String(t.assignee_id);
    const existing = workloadMap.get(id);
    if (existing) existing.openTasksCount += 1;
  }

  let ownMonthlyMinutes = 0;
  for (const te of timeRows ?? []) {
    const contractorId = String(te.contractor_profile_id);
    const mins = Number(te.duration_minutes ?? 0);
    if (String(te.work_date) >= monthStartDate) {
      if (contractorId === userId) ownMonthlyMinutes += mins;
      const w = workloadMap.get(contractorId);
      if (w) w.monthlyLoggedMinutes += mins;
    }
  }

  // Unpaid invoices
  const unpaidRows = (invoiceRows ?? []).filter(
    (inv) => inv.status === "sent" || inv.status === "overdue"
  );
  const overdueInvoicesCount = unpaidRows.filter(
    (inv) => inv.status === "overdue"
  ).length;
  const unpaidInvoicesByCurrency = sumAmountsByCurrency(
    unpaidRows.map((inv) => ({
      currency_code: toCurrency(inv.currency_code),
      amount_minor: Number(inv.total_minor ?? 0),
    }))
  );

  return {
    grantOpenCount: openPipelineGrants.length,
    grantAwardedCount,
    grantPipelineByCurrency: sumAmountsByCurrency(openPipelineGrants),
    upcomingGrantMilestones: upcomingGrantMilestones.slice(0, 6),
    pendingTimeApprovalsCount: pendingEntries.length,
    pendingTimeQueue,
    contractorWorkload: Array.from(workloadMap.values())
      .sort((a, b) => b.openTasksCount + b.monthlyLoggedMinutes - (a.openTasksCount + a.monthlyLoggedMinutes))
      .slice(0, 6),
    ownMonthlyMinutes,
    ownPayoutPendingCount: (payoutRows ?? []).length,
    unpaidInvoicesCount: unpaidRows.length,
    overdueInvoicesCount,
    unpaidInvoicesByCurrency,
  };
}

export async function getPortalGrantsWorkspace(
  supabase: SupabaseClient,
  role: PortalRole
): Promise<{
  organisations: Array<{ id: string; name: string }>;
  grants: PortalGrantRow[];
  participantsByOrgId: Record<string, ParticipantLabel[]>;
  vaultDocsByOrgId: Record<string, Array<{ id: string; title: string; visibility: string }>>;
}> {
  const [{ data: orgRows }, { data: grantRows }, { data: evidenceRows }, { data: docRows }, { data: commentRows }] =
    await Promise.all([
      supabase
        .from("organisations")
        .select("id, name")
        .is("deleted_at", null)
        .order("name", { ascending: true }),
      supabase
        .from("grants")
        .select(
          "id, organisation_id, funder_name, opportunity_title, amount_minor, currency_code, deadline_at, next_report_at, submitted_at, decision_at, stage, lead_writer_id, program_notes, submission_reference, eligibility_checklist, risk_flags, created_at"
        )
        .is("deleted_at", null)
        .order("deadline_at", { ascending: true, nullsFirst: false }),
      supabase
        .from("grant_evidence")
        .select("id, grant_id, organisation_id, claim_text, source_reference, document_id, created_at")
        .is("deleted_at", null)
        .order("created_at", { ascending: true }),
      // Caller-RLS enforces which vault documents are visible (never leaks hidden docs)
      supabase
        .from("documents")
        .select("id, organisation_id, title, visibility")
        .is("deleted_at", null)
        .order("created_at", { ascending: false })
        .limit(400),
      supabase
        .from("comments")
        .select("id, organisation_id, entity_type, entity_id, author_id, body, visibility, created_at")
        .eq("entity_type", "grant")
        .is("deleted_at", null)
        .order("created_at", { ascending: true })
        .limit(400),
    ]);

  const organisations = (orgRows ?? []).map((o) => ({
    id: String(o.id),
    name: String(o.name),
  }));
  const orgIds = organisations.map((o) => o.id);
  const orgMap = new Map(organisations.map((o) => [o.id, o.name]));
  const { byOrgId, byProfileId } = await loadAuthorizedOrgParticipants(
    supabase,
    orgIds
  );

  // Visible vault doc lookup under caller RLS
  const visibleDocMap = new Map<string, { title: string; visibility: string }>();
  const vaultDocsByOrgId: Record<string, Array<{ id: string; title: string; visibility: string }>> = {};
  for (const d of docRows ?? []) {
    const docId = String(d.id);
    const orgId = String(d.organisation_id);
    visibleDocMap.set(docId, {
      title: String(d.title),
      visibility: String(d.visibility),
    });
    if (role === "admin" || role === "staff") {
      if (!vaultDocsByOrgId[orgId]) vaultDocsByOrgId[orgId] = [];
      vaultDocsByOrgId[orgId].push({
        id: docId,
        title: String(d.title),
        visibility: String(d.visibility),
      });
    }
  }

  const evidenceByGrantId = new Map<string, PortalGrantEvidenceRow[]>();
  for (const ev of evidenceRows ?? []) {
    const gId = String(ev.grant_id);
    const docId = ev.document_id ? String(ev.document_id) : null;
    const visibleDoc = docId ? visibleDocMap.get(docId) : undefined;
    const list = evidenceByGrantId.get(gId) ?? [];
    list.push({
      id: String(ev.id),
      grant_id: gId,
      organisation_id: String(ev.organisation_id),
      claim_text: String(ev.claim_text),
      source_reference: String(ev.source_reference),
      document_id: docId,
      document_title: visibleDoc ? visibleDoc.title : null,
      document_accessible: Boolean(visibleDoc),
      created_at: String(ev.created_at),
    });
    evidenceByGrantId.set(gId, list);
  }

  const commentsByGrantId = new Map<string, PortalCommentRow[]>();
  for (const c of commentRows ?? []) {
    const gId = String(c.entity_id);
    const list = commentsByGrantId.get(gId) ?? [];
    list.push({
      id: String(c.id),
      organisation_id: String(c.organisation_id),
      entity_type: "grant",
      entity_id: gId,
      author_id: String(c.author_id),
      author_name:
        byProfileId.get(String(c.author_id))?.fullName ?? "Tolione Team",
      body: String(c.body),
      visibility: c.visibility as CommentVisibility,
      created_at: String(c.created_at),
    });
    commentsByGrantId.set(gId, list);
  }

  const grants: PortalGrantRow[] = (grantRows ?? []).map((g) => {
    const gId = String(g.id);
    const leadId = g.lead_writer_id ? String(g.lead_writer_id) : null;
    return {
      id: gId,
      organisation_id: String(g.organisation_id),
      organisation_name: orgMap.get(String(g.organisation_id)) ?? "Organisation",
      funder_name: String(g.funder_name),
      opportunity_title: String(g.opportunity_title),
      amount_minor: g.amount_minor !== null ? Number(g.amount_minor) : null,
      currency_code: toCurrency(g.currency_code),
      deadline_at: g.deadline_at ? String(g.deadline_at) : null,
      next_report_at: g.next_report_at ? String(g.next_report_at) : null,
      submitted_at: g.submitted_at ? String(g.submitted_at) : null,
      decision_at: g.decision_at ? String(g.decision_at) : null,
      stage: (g.stage as GrantStage) || "research",
      lead_writer_id: leadId,
      lead_writer_name: leadId
        ? (byProfileId.get(leadId)?.fullName ?? "Team Member")
        : null,
      program_notes: String(g.program_notes ?? ""),
      submission_reference: String(g.submission_reference ?? ""),
      eligibility_checklist: normalizeGrantEligibilityChecklist(g.eligibility_checklist),
      risk_flags: normalizeGrantRiskFlags(g.risk_flags),
      evidence: evidenceByGrantId.get(gId) ?? [],
      comments: commentsByGrantId.get(gId) ?? [],
      created_at: String(g.created_at),
    };
  });

  const participantsByOrgId: Record<string, ParticipantLabel[]> = {};
  for (const [orgId, list] of byOrgId.entries()) {
    participantsByOrgId[orgId] = list;
  }

  return {
    organisations,
    grants,
    participantsByOrgId,
    vaultDocsByOrgId,
  };
}

export async function getPortalTimeWorkspace(
  supabase: SupabaseClient,
  role: PortalRole,
  userId: string
): Promise<{
  organisations: Array<{ id: string; name: string }>;
  tasks: Array<{ id: string; organisation_id: string; title: string; status: string }>;
  timeEntries: PortalTimeEntryRow[];
  ownPayouts: PortalPayoutRow[];
}> {
  const [
    { data: orgRows },
    { data: taskRows },
    { data: timeRows },
    { data: payoutRows },
  ] = await Promise.all([
    supabase
      .from("organisations")
      .select("id, name")
      .is("deleted_at", null)
      .order("name", { ascending: true }),
    supabase
      .from("tasks")
      .select("id, organisation_id, title, status")
      .is("deleted_at", null)
      .order("created_at", { ascending: false })
      .limit(400),
    supabase
      .from("time_entries")
      .select(
        "id, contractor_profile_id, organisation_id, task_id, work_date, duration_minutes, notes, status, review_notes, submitted_at, reviewed_by, reviewed_at, payout_id, created_at"
      )
      .is("deleted_at", null)
      .order("work_date", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(500),
    role === "contractor"
      ? supabase
          .from("payouts")
          .select(
            "id, contractor_profile_id, currency_code, amount_minor, period_start, period_end, status, paid_at, reference_note, created_at"
          )
          .eq("contractor_profile_id", userId)
          .is("deleted_at", null)
          .order("created_at", { ascending: false })
      : Promise.resolve({ data: [] }),
  ]);

  const organisations = (orgRows ?? []).map((o) => ({
    id: String(o.id),
    name: String(o.name),
  }));
  const orgMap = new Map(organisations.map((o) => [o.id, o.name]));
  const taskMap = new Map(
    (taskRows ?? []).map((t) => [String(t.id), String(t.title)])
  );
  const { byProfileId } = await loadAuthorizedOrgParticipants(
    supabase,
    organisations.map((o) => o.id)
  );

  const timeEntries: PortalTimeEntryRow[] = (timeRows ?? []).map((row) => {
    const cId = String(row.contractor_profile_id);
    const rId = row.reviewed_by ? String(row.reviewed_by) : null;
    const tId = row.task_id ? String(row.task_id) : null;
    return {
      id: String(row.id),
      contractor_profile_id: cId,
      contractor_name:
        byProfileId.get(cId)?.fullName ??
        (cId === userId ? "You" : "Contractor"),
      organisation_id: String(row.organisation_id),
      organisation_name: orgMap.get(String(row.organisation_id)) ?? "Organisation",
      task_id: tId,
      task_title: tId ? (taskMap.get(tId) ?? "Task") : null,
      work_date: String(row.work_date),
      duration_minutes: Number(row.duration_minutes ?? 0),
      notes: String(row.notes ?? ""),
      status: row.status as TimeEntryStatus,
      review_notes: String(row.review_notes ?? ""),
      submitted_at: row.submitted_at ? String(row.submitted_at) : null,
      reviewed_by: rId,
      reviewed_by_name: rId
        ? (byProfileId.get(rId)?.fullName ?? "Reviewer")
        : null,
      reviewed_at: row.reviewed_at ? String(row.reviewed_at) : null,
      payout_id: row.payout_id ? String(row.payout_id) : null,
      created_at: String(row.created_at),
    };
  });

  const ownPayouts: PortalPayoutRow[] = (payoutRows ?? []).map((p) => ({
    id: String(p.id),
    contractor_profile_id: String(p.contractor_profile_id),
    contractor_name: "You",
    currency_code: toCurrency(p.currency_code),
    amount_minor: Number(p.amount_minor ?? 0),
    period_start: p.period_start ? String(p.period_start) : null,
    period_end: p.period_end ? String(p.period_end) : null,
    status: p.status as PayoutStatus,
    paid_at: p.paid_at ? String(p.paid_at) : null,
    reference_note: String(p.reference_note ?? ""),
    created_at: String(p.created_at),
  }));

  return {
    organisations,
    tasks: (taskRows ?? []).map((t) => ({
      id: String(t.id),
      organisation_id: String(t.organisation_id),
      title: String(t.title),
      status: String(t.status),
    })),
    timeEntries,
    ownPayouts,
  };
}

export async function getPortalBillingWorkspace(
  supabase: SupabaseClient,
  role: PortalRole
): Promise<{
  organisations: Array<{ id: string; name: string }>;
  invoices: PortalInvoiceRow[];
  payouts: PortalPayoutRow[];
  contractorsForPayouts: AdminContractorPayoutSummary[];
}> {
  const [{ data: orgRows }, { data: invoiceRows }, { data: itemRows }] =
    await Promise.all([
      supabase
        .from("organisations")
        .select("id, name")
        .is("deleted_at", null)
        .order("name", { ascending: true }),
      supabase
        .from("invoices")
        .select(
          "id, organisation_id, invoice_number, currency_code, subtotal_minor, total_minor, status, issued_at, due_at, paid_at, notes, payment_reference, created_at"
        )
        .is("deleted_at", null)
        .order("created_at", { ascending: false })
        .limit(300),
      supabase
        .from("invoice_items")
        .select(
          "id, invoice_id, description, quantity_hundredths, unit_amount_minor, line_total_minor"
        )
        .is("deleted_at", null)
        .order("created_at", { ascending: true })
        .limit(1200),
    ]);

  const organisations = (orgRows ?? []).map((o) => ({
    id: String(o.id),
    name: String(o.name),
  }));
  const orgMap = new Map(organisations.map((o) => [o.id, o.name]));

  const itemsByInvoiceId = new Map<string, PortalInvoiceItemRow[]>();
  for (const item of itemRows ?? []) {
    const invId = String(item.invoice_id);
    const list = itemsByInvoiceId.get(invId) ?? [];
    list.push({
      id: String(item.id),
      invoice_id: invId,
      description: String(item.description),
      quantity_hundredths: Number(item.quantity_hundredths ?? 100),
      unit_amount_minor: Number(item.unit_amount_minor ?? 0),
      line_total_minor: Number(item.line_total_minor ?? 0),
    });
    itemsByInvoiceId.set(invId, list);
  }

  const invoices: PortalInvoiceRow[] = (invoiceRows ?? []).map((inv) => {
    const id = String(inv.id);
    return {
      id,
      organisation_id: String(inv.organisation_id),
      organisation_name: orgMap.get(String(inv.organisation_id)) ?? "Organisation",
      invoice_number: String(inv.invoice_number),
      currency_code: toCurrency(inv.currency_code),
      subtotal_minor: Number(inv.subtotal_minor ?? 0),
      total_minor: Number(inv.total_minor ?? 0),
      status: inv.status as InvoiceStatus,
      issued_at: inv.issued_at ? String(inv.issued_at) : null,
      due_at: inv.due_at ? String(inv.due_at) : null,
      paid_at: inv.paid_at ? String(inv.paid_at) : null,
      notes: String(inv.notes ?? ""),
      payment_reference: String(inv.payment_reference ?? ""),
      items: itemsByInvoiceId.get(id) ?? [],
      created_at: String(inv.created_at),
    };
  });

  if (role !== "admin") {
    return {
      organisations,
      invoices,
      payouts: [],
      contractorsForPayouts: [],
    };
  }

  // Admin-only: payouts, contractor rates & approved unlinked hours
  const [
    { data: payoutRows },
    { data: contractorRows },
    { data: profileRows },
    { data: adminRecords },
    { data: approvedTimeRows },
  ] = await Promise.all([
    supabase
      .from("payouts")
      .select(
        "id, contractor_profile_id, currency_code, amount_minor, period_start, period_end, status, paid_at, reference_note, created_at"
      )
      .is("deleted_at", null)
      .order("created_at", { ascending: false })
      .limit(300),
    supabase
      .from("contractors")
      .select("id, profile_id, status")
      .is("deleted_at", null)
      .neq("status", "offboarded"),
    supabase
      .from("profiles")
      .select("id, full_name")
      .eq("role", "contractor")
      .is("deleted_at", null),
    supabase
      .from("contractor_admin_records")
      .select("contractor_id, hourly_rate_minor, currency_code")
      .is("deleted_at", null),
    supabase
      .from("time_entries")
      .select("id, contractor_profile_id, organisation_id, work_date, duration_minutes")
      .eq("status", "approved")
      .is("payout_id", null)
      .is("deleted_at", null)
      .order("work_date", { ascending: true })
      .limit(500),
  ]);

  const nameByProfile = new Map(
    (profileRows ?? []).map((p) => [String(p.id), String(p.full_name)])
  );
  const rateByContractorId = new Map(
    (adminRecords ?? []).map((r) => [
      String(r.contractor_id),
      {
        hourly_rate_minor:
          r.hourly_rate_minor !== null ? Number(r.hourly_rate_minor) : null,
        currency_code: r.currency_code ? toCurrency(r.currency_code) : null,
      },
    ])
  );

  const unlinkedByProfile = new Map<
    string,
    AdminContractorPayoutSummary["unlinkedApprovedEntries"]
  >();
  for (const te of approvedTimeRows ?? []) {
    const pId = String(te.contractor_profile_id);
    const list = unlinkedByProfile.get(pId) ?? [];
    list.push({
      id: String(te.id),
      organisation_name: orgMap.get(String(te.organisation_id)) ?? "Organisation",
      work_date: String(te.work_date),
      duration_minutes: Number(te.duration_minutes ?? 0),
    });
    unlinkedByProfile.set(pId, list);
  }

  const contractorsForPayouts: AdminContractorPayoutSummary[] = (
    contractorRows ?? []
  ).map((c) => {
    const cId = String(c.id);
    const pId = String(c.profile_id);
    const rateInfo = rateByContractorId.get(cId);
    return {
      contractor_id: cId,
      contractor_profile_id: pId,
      full_name: nameByProfile.get(pId) ?? "Contractor",
      status: String(c.status),
      hourly_rate_minor: rateInfo?.hourly_rate_minor ?? null,
      currency_code: rateInfo?.currency_code ?? null,
      unlinkedApprovedEntries: unlinkedByProfile.get(pId) ?? [],
    };
  });

  const payouts: PortalPayoutRow[] = (payoutRows ?? []).map((p) => {
    const pId = String(p.contractor_profile_id);
    return {
      id: String(p.id),
      contractor_profile_id: pId,
      contractor_name: nameByProfile.get(pId) ?? "Contractor",
      currency_code: toCurrency(p.currency_code),
      amount_minor: Number(p.amount_minor ?? 0),
      period_start: p.period_start ? String(p.period_start) : null,
      period_end: p.period_end ? String(p.period_end) : null,
      status: p.status as PayoutStatus,
      paid_at: p.paid_at ? String(p.paid_at) : null,
      reference_note: String(p.reference_note ?? ""),
      created_at: String(p.created_at),
    };
  });

  return {
    organisations,
    invoices,
    payouts,
    contractorsForPayouts,
  };
}

export async function getPortalInvoiceDetail(
  supabase: SupabaseClient,
  invoiceId: string
): Promise<{
  invoice: PortalInvoiceRow;
  organisation: { id: string; name: string; country: string; timezone: string } | null;
} | null> {
  const { data: inv } = await supabase
    .from("invoices")
    .select(
      "id, organisation_id, invoice_number, currency_code, subtotal_minor, total_minor, status, issued_at, due_at, paid_at, notes, payment_reference, created_at"
    )
    .eq("id", invoiceId)
    .is("deleted_at", null)
    .maybeSingle();

  if (!inv) return null;

  const [{ data: org }, { data: items }] = await Promise.all([
    supabase
      .from("organisations")
      .select("id, name, country, timezone")
      .eq("id", inv.organisation_id)
      .is("deleted_at", null)
      .maybeSingle(),
    supabase
      .from("invoice_items")
      .select(
        "id, invoice_id, description, quantity_hundredths, unit_amount_minor, line_total_minor"
      )
      .eq("invoice_id", invoiceId)
      .is("deleted_at", null)
      .order("created_at", { ascending: true }),
  ]);

  return {
    invoice: {
      id: String(inv.id),
      organisation_id: String(inv.organisation_id),
      organisation_name: org ? String(org.name) : "Client Organisation",
      invoice_number: String(inv.invoice_number),
      currency_code: toCurrency(inv.currency_code),
      subtotal_minor: Number(inv.subtotal_minor ?? 0),
      total_minor: Number(inv.total_minor ?? 0),
      status: inv.status as InvoiceStatus,
      issued_at: inv.issued_at ? String(inv.issued_at) : null,
      due_at: inv.due_at ? String(inv.due_at) : null,
      paid_at: inv.paid_at ? String(inv.paid_at) : null,
      notes: String(inv.notes ?? ""),
      payment_reference: String(inv.payment_reference ?? ""),
      items: (items ?? []).map((it) => ({
        id: String(it.id),
        invoice_id: String(it.invoice_id),
        description: String(it.description),
        quantity_hundredths: Number(it.quantity_hundredths ?? 100),
        unit_amount_minor: Number(it.unit_amount_minor ?? 0),
        line_total_minor: Number(it.line_total_minor ?? 0),
      })),
      created_at: String(inv.created_at),
    },
    organisation: org
      ? {
          id: String(org.id),
          name: String(org.name),
          country: String(org.country),
          timezone: String(org.timezone),
        }
      : null,
  };
}
