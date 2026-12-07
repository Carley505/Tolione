import type { SupabaseClient } from "@supabase/supabase-js";
import { formatMoneyMinor, type CurrencyCode } from "@/lib/formatters";
import { writeAuditEntry } from "@/lib/portal/audit";
import { loadAuthorizedOrgParticipants } from "@/lib/portal/notifications";
import { PortalActionError } from "@/lib/portal/phase3-errors";
import type { PortalActor } from "@/lib/portal/phase3-leads";
import { sanitizeCsvCell } from "@/lib/portal/phase4-governance";
import {
  formatMinutesAsHours,
  GRANT_STAGES,
  type GrantStage,
  type ReportType,
} from "@/lib/validations/portal-phase5";

export interface ReportFilterOptions {
  organisationId?: string;
  from?: string;
  to?: string;
}

export interface DeadlineOrgSummary {
  organisation_id: string;
  organisation_name: string;
  totalTasks: number;
  doneOnTime: number;
  doneLate: number;
  overdueOpen: number;
  upcomingOpen: number;
  noDueDate: number;
  onTimeRatePercent: number | null;
}

export interface HoursBreakdownRow {
  key: string;
  organisation_id: string;
  organisation_name: string;
  contractor_profile_id: string;
  contractor_name: string;
  draftMinutes: number;
  submittedMinutes: number;
  approvedMinutes: number;
  rejectedMinutes: number;
  totalMinutes: number;
}

export interface GrantCurrencyTotals {
  currency_code: CurrencyCode;
  pipelineMinor: number;
  awardedMinor: number;
  declinedMinor: number;
  totalCount: number;
}

export interface GrantReportRow {
  id: string;
  organisation_id: string;
  organisation_name: string;
  funder_name: string;
  opportunity_title: string;
  stage: GrantStage;
  currency_code: CurrencyCode;
  amount_minor: number | null;
  deadline_at: string | null;
  next_report_at: string | null;
}

export interface PortalReportsWorkspaceData {
  organisations: Array<{ id: string; name: string }>;
  deadlines: {
    totals: {
      totalTasks: number;
      doneOnTime: number;
      doneLate: number;
      overdueOpen: number;
      upcomingOpen: number;
      onTimeRatePercent: number | null;
    };
    byOrganisation: DeadlineOrgSummary[];
  };
  hours: {
    totals: {
      draftMinutes: number;
      submittedMinutes: number;
      approvedMinutes: number;
      rejectedMinutes: number;
      totalMinutes: number;
    };
    rows: HoursBreakdownRow[];
  };
  grants: {
    stageCounts: Record<GrantStage, number>;
    decidedCount: number;
    awardedCount: number;
    declinedCount: number;
    winRatePercent: number | null;
    byCurrency: GrantCurrencyTotals[];
    rows: GrantReportRow[];
  };
}

export async function generateReportsWorkspaceData(
  supabase: SupabaseClient,
  actor: PortalActor,
  filters: ReportFilterOptions = {}
): Promise<PortalReportsWorkspaceData> {
  if (actor.role !== "admin" && actor.role !== "staff") {
    throw new PortalActionError(
      "Reports and exports are restricted to administrators and staff.",
      403
    );
  }

  const nowMs = Date.now();
  const fromIso =
    filters.from && filters.from.trim()
      ? `${filters.from.trim()}T00:00:00.000Z`
      : null;
  const toIso =
    filters.to && filters.to.trim()
      ? `${filters.to.trim()}T23:59:59.999Z`
      : null;

  const orgsQuery = supabase
    .from("organisations")
    .select("id, name")
    .is("deleted_at", null)
    .order("name", { ascending: true });

  let tasksQuery = supabase
    .from("tasks")
    .select("id, organisation_id, status, due_at, completed_at, created_at")
    .is("deleted_at", null);

  let timeQuery = supabase
    .from("time_entries")
    .select(
      "id, contractor_profile_id, organisation_id, work_date, duration_minutes, status"
    )
    .is("deleted_at", null);

  let grantsQuery = supabase
    .from("grants")
    .select(
      "id, organisation_id, funder_name, opportunity_title, amount_minor, currency_code, stage, deadline_at, next_report_at, created_at"
    )
    .is("deleted_at", null)
    .order("deadline_at", { ascending: true, nullsFirst: false });

  if (filters.organisationId) {
    tasksQuery = tasksQuery.eq("organisation_id", filters.organisationId);
    timeQuery = timeQuery.eq("organisation_id", filters.organisationId);
    grantsQuery = grantsQuery.eq("organisation_id", filters.organisationId);
  }

  if (filters.from) {
    timeQuery = timeQuery.gte("work_date", filters.from);
    if (fromIso) {
      tasksQuery = tasksQuery.gte("created_at", fromIso);
      grantsQuery = grantsQuery.gte("created_at", fromIso);
    }
  }
  if (filters.to) {
    timeQuery = timeQuery.lte("work_date", filters.to);
    if (toIso) {
      tasksQuery = tasksQuery.lte("created_at", toIso);
      grantsQuery = grantsQuery.lte("created_at", toIso);
    }
  }

  const [{ data: orgRows }, { data: taskRows }, { data: timeRows }, { data: grantRows }] =
    await Promise.all([orgsQuery, tasksQuery, timeQuery, grantsQuery]);

  const organisations = (orgRows ?? []).map((o) => ({
    id: String(o.id),
    name: String(o.name),
  }));
  const orgMap = new Map(organisations.map((o) => [o.id, o.name]));
  const participants = await loadAuthorizedOrgParticipants(
    supabase,
    organisations.map((o) => o.id)
  );

  // 1. Deadlines
  const deadlineByOrgMap = new Map<string, DeadlineOrgSummary>();
  for (const org of organisations) {
    if (filters.organisationId && org.id !== filters.organisationId) continue;
    deadlineByOrgMap.set(org.id, {
      organisation_id: org.id,
      organisation_name: org.name,
      totalTasks: 0,
      doneOnTime: 0,
      doneLate: 0,
      overdueOpen: 0,
      upcomingOpen: 0,
      noDueDate: 0,
      onTimeRatePercent: null,
    });
  }

  for (const task of taskRows ?? []) {
    const orgId = String(task.organisation_id);
    const bucket = deadlineByOrgMap.get(orgId) ?? {
      organisation_id: orgId,
      organisation_name: orgMap.get(orgId) ?? "Organisation",
      totalTasks: 0,
      doneOnTime: 0,
      doneLate: 0,
      overdueOpen: 0,
      upcomingOpen: 0,
      noDueDate: 0,
      onTimeRatePercent: null,
    };
    bucket.totalTasks += 1;

    const dueMs = task.due_at ? new Date(String(task.due_at)).getTime() : null;
    const completedMs = task.completed_at
      ? new Date(String(task.completed_at)).getTime()
      : null;

    if (task.status === "done") {
      if (dueMs !== null) {
        const refMs = completedMs ?? nowMs;
        if (refMs <= dueMs) bucket.doneOnTime += 1;
        else bucket.doneLate += 1;
      } else {
        bucket.doneOnTime += 1;
      }
    } else if (dueMs === null) {
      bucket.noDueDate += 1;
    } else if (dueMs < nowMs) {
      bucket.overdueOpen += 1;
    } else {
      bucket.upcomingOpen += 1;
    }

    deadlineByOrgMap.set(orgId, bucket);
  }

  let totalTasks = 0;
  let totalDoneOnTime = 0;
  let totalDoneLate = 0;
  let totalOverdueOpen = 0;
  let totalUpcomingOpen = 0;

  const deadlineSummaries = Array.from(deadlineByOrgMap.values()).map((row) => {
    const completedTotal = row.doneOnTime + row.doneLate;
    row.onTimeRatePercent =
      completedTotal > 0
        ? Math.round((row.doneOnTime / completedTotal) * 100)
        : null;
    totalTasks += row.totalTasks;
    totalDoneOnTime += row.doneOnTime;
    totalDoneLate += row.doneLate;
    totalOverdueOpen += row.overdueOpen;
    totalUpcomingOpen += row.upcomingOpen;
    return row;
  });

  const overallCompleted = totalDoneOnTime + totalDoneLate;

  // 2. Hours by Client & Contractor
  const hoursMap = new Map<string, HoursBreakdownRow>();
  const hoursTotals = {
    draftMinutes: 0,
    submittedMinutes: 0,
    approvedMinutes: 0,
    rejectedMinutes: 0,
    totalMinutes: 0,
  };

  for (const entry of timeRows ?? []) {
    const orgId = String(entry.organisation_id);
    const contractorId = String(entry.contractor_profile_id);
    const key = `${orgId}:${contractorId}`;
    const minutes = Number(entry.duration_minutes ?? 0);
    const bucket = hoursMap.get(key) ?? {
      key,
      organisation_id: orgId,
      organisation_name: orgMap.get(orgId) ?? "Organisation",
      contractor_profile_id: contractorId,
      contractor_name:
        participants.byProfileId.get(contractorId)?.fullName ?? "Contractor",
      draftMinutes: 0,
      submittedMinutes: 0,
      approvedMinutes: 0,
      rejectedMinutes: 0,
      totalMinutes: 0,
    };

    if (entry.status === "draft") {
      bucket.draftMinutes += minutes;
      hoursTotals.draftMinutes += minutes;
    } else if (entry.status === "submitted") {
      bucket.submittedMinutes += minutes;
      hoursTotals.submittedMinutes += minutes;
    } else if (entry.status === "approved") {
      bucket.approvedMinutes += minutes;
      hoursTotals.approvedMinutes += minutes;
    } else if (entry.status === "rejected") {
      bucket.rejectedMinutes += minutes;
      hoursTotals.rejectedMinutes += minutes;
    }
    bucket.totalMinutes += minutes;
    hoursTotals.totalMinutes += minutes;
    hoursMap.set(key, bucket);
  }

  // 3. Grants Pipeline & Results
  const stageCounts: Record<GrantStage, number> = {
    research: 0,
    eligibility: 0,
    drafting: 0,
    review: 0,
    submitted: 0,
    awarded: 0,
    declined: 0,
  };

  const currencyMap = new Map<CurrencyCode, GrantCurrencyTotals>([
    ["USD", { currency_code: "USD", pipelineMinor: 0, awardedMinor: 0, declinedMinor: 0, totalCount: 0 }],
    ["CAD", { currency_code: "CAD", pipelineMinor: 0, awardedMinor: 0, declinedMinor: 0, totalCount: 0 }],
    ["KES", { currency_code: "KES", pipelineMinor: 0, awardedMinor: 0, declinedMinor: 0, totalCount: 0 }],
  ]);

  const grantReportRows: GrantReportRow[] = (grantRows ?? []).map((g) => {
    const stage = (g.stage as GrantStage) || "research";
    const currency =
      g.currency_code === "CAD" || g.currency_code === "KES"
        ? (g.currency_code as CurrencyCode)
        : "USD";
    const amountMinor = g.amount_minor !== null ? Number(g.amount_minor) : null;

    if (stage in stageCounts) stageCounts[stage] += 1;

    const cBucket = currencyMap.get(currency)!;
    cBucket.totalCount += 1;
    if (amountMinor !== null) {
      if (stage === "awarded") cBucket.awardedMinor += amountMinor;
      else if (stage === "declined") cBucket.declinedMinor += amountMinor;
      else cBucket.pipelineMinor += amountMinor;
    }

    return {
      id: String(g.id),
      organisation_id: String(g.organisation_id),
      organisation_name: orgMap.get(String(g.organisation_id)) ?? "Organisation",
      funder_name: String(g.funder_name),
      opportunity_title: String(g.opportunity_title),
      stage,
      currency_code: currency,
      amount_minor: amountMinor,
      deadline_at: g.deadline_at ? String(g.deadline_at) : null,
      next_report_at: g.next_report_at ? String(g.next_report_at) : null,
    };
  });

  const awardedCount = stageCounts.awarded;
  const declinedCount = stageCounts.declined;
  const decidedCount = awardedCount + declinedCount;

  return {
    organisations,
    deadlines: {
      totals: {
        totalTasks,
        doneOnTime: totalDoneOnTime,
        doneLate: totalDoneLate,
        overdueOpen: totalOverdueOpen,
        upcomingOpen: totalUpcomingOpen,
        onTimeRatePercent:
          overallCompleted > 0
            ? Math.round((totalDoneOnTime / overallCompleted) * 100)
            : null,
      },
      byOrganisation: deadlineSummaries,
    },
    hours: {
      totals: hoursTotals,
      rows: Array.from(hoursMap.values()).sort(
        (a, b) => b.totalMinutes - a.totalMinutes
      ),
    },
    grants: {
      stageCounts,
      decidedCount,
      awardedCount,
      declinedCount,
      winRatePercent:
        decidedCount > 0 ? Math.round((awardedCount / decidedCount) * 100) : null,
      byCurrency: Array.from(currencyMap.values()).filter((c) => c.totalCount > 0),
      rows: grantReportRows,
    },
  };
}

export async function exportReportCsv(params: {
  supabase: SupabaseClient;
  actor: PortalActor;
  reportType: ReportType;
  filters: ReportFilterOptions;
  ipAddress: string | null;
}) {
  const { supabase, actor, reportType, filters, ipAddress } = params;
  const data = await generateReportsWorkspaceData(supabase, actor, filters);

  let lines: string[] = [];
  if (reportType === "deadlines") {
    const header = [
      "organisation",
      "total_tasks",
      "completed_on_time",
      "completed_late",
      "overdue_open",
      "upcoming_open",
      "no_due_date",
      "on_time_rate_percent",
    ];
    lines = [
      header.map(sanitizeCsvCell).join(","),
      ...data.deadlines.byOrganisation.map((r) =>
        [
          r.organisation_name,
          r.totalTasks,
          r.doneOnTime,
          r.doneLate,
          r.overdueOpen,
          r.upcomingOpen,
          r.noDueDate,
          r.onTimeRatePercent ?? "N/A",
        ]
          .map(sanitizeCsvCell)
          .join(",")
      ),
    ];
  } else if (reportType === "hours") {
    const header = [
      "organisation",
      "contractor",
      "approved_hours",
      "submitted_hours",
      "draft_hours",
      "rejected_hours",
      "total_hours",
    ];
    lines = [
      header.map(sanitizeCsvCell).join(","),
      ...data.hours.rows.map((r) =>
        [
          r.organisation_name,
          r.contractor_name,
          formatMinutesAsHours(r.approvedMinutes),
          formatMinutesAsHours(r.submittedMinutes),
          formatMinutesAsHours(r.draftMinutes),
          formatMinutesAsHours(r.rejectedMinutes),
          formatMinutesAsHours(r.totalMinutes),
        ]
          .map(sanitizeCsvCell)
          .join(",")
      ),
    ];
  } else {
    const header = [
      "organisation",
      "funder_name",
      "opportunity_title",
      "stage",
      "currency",
      "amount",
      "deadline_at_utc",
      "next_report_at_utc",
    ];
    lines = [
      header.map(sanitizeCsvCell).join(","),
      ...data.grants.rows.map((r) =>
        [
          r.organisation_name,
          r.funder_name,
          r.opportunity_title,
          r.stage,
          r.currency_code,
          r.amount_minor !== null
            ? formatMoneyMinor(r.amount_minor, r.currency_code)
            : "",
          r.deadline_at ?? "",
          r.next_report_at ?? "",
        ]
          .map(sanitizeCsvCell)
          .join(",")
      ),
    ];
  }

  await writeAuditEntry({
    actorId: actor.id,
    actorRole: actor.role,
    action: `${reportType}_report_exported`,
    entityType: "report",
    entityId: null,
    metadata: {
      reportType,
      filters,
      stageSummary: reportType === "grants" ? GRANT_STAGES.length : undefined,
    },
    ipAddress,
  });

  return lines.join("\r\n");
}
