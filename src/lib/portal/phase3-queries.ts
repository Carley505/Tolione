import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import type { PortalRole } from "@/lib/auth/session-rules";
import {
  normalizeOnboardingChecklist,
  type ContractorApplicationStatus,
  type ContractorStatus,
  type ContractorTrack,
  type LeadStage,
  type OnboardingChecklistItem,
  type OrganisationStatus,
  type ServicePillar,
} from "@/lib/validations/portal-phase3";
import type { CurrencyCode } from "@/lib/formatters";

export interface PortalLeadRow {
  id: string;
  organisation_name: string;
  contact_name: string;
  email: string;
  phone: string | null;
  country: string;
  timezone: string | null;
  organisation_type: string;
  services_interested: string[];
  message: string;
  stage: LeadStage;
  source: string;
  created_at: string;
  converted_organisation_id: string | null;
  converted_at: string | null;
}

export interface PortalOrganisationRow {
  id: string;
  name: string;
  country: string;
  timezone: string;
  fiscal_year_end: string | null;
  services: ServicePillar[];
  onboarding_checklist: OnboardingChecklistItem[];
  status: OrganisationStatus;
  created_at: string;
  updated_at: string;
}

export interface PortalContactRow {
  id: string;
  organisation_id: string;
  full_name: string;
  email: string;
  phone: string | null;
  title: string | null;
  is_primary: boolean;
}

export interface PortalMembershipRow {
  id: string;
  profile_id: string;
  membership_role: string;
  is_active: boolean;
  profile_name: string;
  profile_email: string;
}

export interface PortalAssignmentRow {
  id: string;
  profile_id: string;
  organisation_id: string;
  assignment_role: "staff" | "contractor" | "reviewer";
  is_active: boolean;
  profile_name: string;
  profile_email: string;
  profile_role: string;
}

export interface PortalTeamOption {
  id: string;
  full_name: string;
  email: string;
  role: "staff" | "contractor";
}

export interface PortalContractorApplicationRow {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  country: string;
  timezone: string | null;
  primary_track: ContractorTrack;
  years_experience: string | null;
  skills: string[];
  availability: string;
  portfolio_url: string | null;
  cover_note: string;
  status: ContractorApplicationStatus;
  created_at: string;
  converted_contractor_id: string | null;
  converted_at: string | null;
}

export interface PortalContractorRow {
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
  profile_name: string | null;
  profile_email: string | null;
  profile_timezone: string | null;
  is_active: boolean | null;
  offboarded_at: string | null;
  hourly_rate_minor: number | null;
  currency_code: CurrencyCode | null;
}

export interface PortalOverviewMetrics {
  leadsNewCount: number;
  leadsOpenCount: number;
  organisationsCount: number;
  organisationsOnboardingCount: number;
  contractorAppsPendingCount: number;
  contractorsActiveCount: number;
  recentLeads: Array<{
    id: string;
    organisation_name: string;
    contact_name: string;
    stage: LeadStage;
    created_at: string;
  }>;
  organisations: Array<{
    id: string;
    name: string;
    country: string;
    timezone: string;
    status: OrganisationStatus;
    checklistDone: number;
    checklistTotal: number;
  }>;
  ownContractor: {
    id: string;
    primary_track: ContractorTrack;
    status: ContractorStatus;
    agreement_signed: boolean;
    confidentiality_signed: boolean;
    skills: string[];
    availability: string;
  } | null;
}

export async function getPortalOverviewMetrics(
  supabase: SupabaseClient,
  role: PortalRole,
  profileId: string
): Promise<PortalOverviewMetrics> {
  const { data: orgData } = await supabase
    .from("organisations")
    .select("id, name, country, timezone, status, onboarding_checklist")
    .order("name", { ascending: true });

  const organisations = (orgData ?? []).map((row) => {
    const checklist = normalizeOnboardingChecklist(row.onboarding_checklist);
    return {
      id: String(row.id),
      name: String(row.name),
      country: String(row.country),
      timezone: String(row.timezone),
      status: row.status as OrganisationStatus,
      checklistDone: checklist.filter((item) => item.completed).length,
      checklistTotal: checklist.length,
    };
  });

  let leadsNewCount = 0;
  let leadsOpenCount = 0;
  let contractorAppsPendingCount = 0;
  let contractorsActiveCount = 0;
  let recentLeads: PortalOverviewMetrics["recentLeads"] = [];

  if (role === "admin") {
    const [{ data: leads }, { count: appsPending }, { count: activeCtrs }] =
      await Promise.all([
        supabase
          .from("leads")
          .select("id, organisation_name, contact_name, stage, created_at")
          .is("deleted_at", null)
          .order("created_at", { ascending: false }),
        supabase
          .from("contractor_applications")
          .select("id", { count: "exact", head: true })
          .is("deleted_at", null)
          .in("status", ["submitted", "reviewing", "interview"]),
        supabase
          .from("contractors")
          .select("id", { count: "exact", head: true })
          .is("deleted_at", null)
          .in("status", ["invited", "onboarding", "active"]),
      ]);

    const leadRows = leads ?? [];
    leadsNewCount = leadRows.filter((l) => l.stage === "new").length;
    leadsOpenCount = leadRows.filter(
      (l) => l.stage === "new" || l.stage === "contacted" || l.stage === "proposal"
    ).length;
    recentLeads = leadRows.slice(0, 5).map((l) => ({
      id: String(l.id),
      organisation_name: String(l.organisation_name),
      contact_name: String(l.contact_name),
      stage: l.stage as LeadStage,
      created_at: String(l.created_at),
    }));
    contractorAppsPendingCount = appsPending ?? 0;
    contractorsActiveCount = activeCtrs ?? 0;
  } else if (role === "staff") {
    const { count } = await supabase
      .from("contractors")
      .select("id", { count: "exact", head: true });
    contractorsActiveCount = count ?? 0;
  }

  let ownContractor: PortalOverviewMetrics["ownContractor"] = null;
  if (role === "contractor") {
    const { data: ownCtr } = await supabase
      .from("contractors")
      .select("id, primary_track, status, agreement_signed, confidentiality_signed, skills, availability")
      .eq("profile_id", profileId)
      .maybeSingle();

    if (ownCtr) {
      ownContractor = {
        id: String(ownCtr.id),
        primary_track: ownCtr.primary_track as ContractorTrack,
        status: ownCtr.status as ContractorStatus,
        agreement_signed: Boolean(ownCtr.agreement_signed),
        confidentiality_signed: Boolean(ownCtr.confidentiality_signed),
        skills: Array.isArray(ownCtr.skills) ? ownCtr.skills.map(String) : [],
        availability: String(ownCtr.availability ?? ""),
      };
    }
  }

  return {
    leadsNewCount,
    leadsOpenCount,
    organisationsCount: organisations.length,
    organisationsOnboardingCount: organisations.filter((o) => o.status === "onboarding").length,
    contractorAppsPendingCount,
    contractorsActiveCount,
    recentLeads,
    organisations,
    ownContractor,
  };
}

export async function getPortalLeadsList(supabase: SupabaseClient): Promise<PortalLeadRow[]> {
  const { data } = await supabase
    .from("leads")
    .select(
      "id, organisation_name, contact_name, email, phone, country, timezone, organisation_type, services_interested, message, stage, source, created_at, converted_organisation_id, converted_at"
    )
    .is("deleted_at", null)
    .order("created_at", { ascending: false });

  return (data ?? []).map((row) => ({
    id: String(row.id),
    organisation_name: String(row.organisation_name),
    contact_name: String(row.contact_name),
    email: String(row.email),
    phone: row.phone ? String(row.phone) : null,
    country: String(row.country),
    timezone: row.timezone ? String(row.timezone) : null,
    organisation_type: String(row.organisation_type),
    services_interested: Array.isArray(row.services_interested)
      ? row.services_interested.map(String)
      : [],
    message: String(row.message),
    stage: row.stage as LeadStage,
    source: String(row.source),
    created_at: String(row.created_at),
    converted_organisation_id: row.converted_organisation_id
      ? String(row.converted_organisation_id)
      : null,
    converted_at: row.converted_at ? String(row.converted_at) : null,
  }));
}

export async function getPortalClientsList(
  supabase: SupabaseClient
): Promise<PortalOrganisationRow[]> {
  const { data } = await supabase
    .from("organisations")
    .select(
      "id, name, country, timezone, fiscal_year_end, services, onboarding_checklist, status, created_at, updated_at"
    )
    .is("deleted_at", null)
    .order("name", { ascending: true });

  return (data ?? []).map((row) => ({
    id: String(row.id),
    name: String(row.name),
    country: String(row.country),
    timezone: String(row.timezone),
    fiscal_year_end: row.fiscal_year_end ? String(row.fiscal_year_end) : null,
    services: Array.isArray(row.services) ? (row.services as ServicePillar[]) : [],
    onboarding_checklist: normalizeOnboardingChecklist(row.onboarding_checklist),
    status: row.status as OrganisationStatus,
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  }));
}

export async function getPortalClientDetail(
  supabase: SupabaseClient,
  orgId: string,
  role: PortalRole
) {
  const { data: org } = await supabase
    .from("organisations")
    .select(
      "id, name, country, timezone, fiscal_year_end, services, onboarding_checklist, status, created_at, updated_at"
    )
    .eq("id", orgId)
    .is("deleted_at", null)
    .maybeSingle();

  if (!org) {
    return null;
  }

  const organisation: PortalOrganisationRow = {
    id: String(org.id),
    name: String(org.name),
    country: String(org.country),
    timezone: String(org.timezone),
    fiscal_year_end: org.fiscal_year_end ? String(org.fiscal_year_end) : null,
    services: Array.isArray(org.services) ? (org.services as ServicePillar[]) : [],
    onboarding_checklist: normalizeOnboardingChecklist(org.onboarding_checklist),
    status: org.status as OrganisationStatus,
    created_at: String(org.created_at),
    updated_at: String(org.updated_at),
  };

  const [{ data: contactsData }, notesRes] = await Promise.all([
    supabase
      .from("contacts")
      .select("id, organisation_id, full_name, email, phone, title, is_primary")
      .eq("organisation_id", orgId)
      .is("deleted_at", null)
      .order("is_primary", { ascending: false })
      .order("full_name", { ascending: true }),
    role === "admin" || role === "staff"
      ? supabase
          .from("organisation_admin_notes")
          .select("internal_notes, updated_at")
          .eq("organisation_id", orgId)
          .maybeSingle()
      : Promise.resolve({ data: null }),
  ]);

  const contacts: PortalContactRow[] = (contactsData ?? []).map((c) => ({
    id: String(c.id),
    organisation_id: String(c.organisation_id),
    full_name: String(c.full_name),
    email: String(c.email),
    phone: c.phone ? String(c.phone) : null,
    title: c.title ? String(c.title) : null,
    is_primary: Boolean(c.is_primary),
  }));

  let memberships: PortalMembershipRow[] = [];
  let assignments: PortalAssignmentRow[] = [];
  let teamOptions: PortalTeamOption[] = [];

  if (role === "admin") {
    const [{ data: memberRows }, { data: assignmentRows }, { data: profileRows }] =
      await Promise.all([
        supabase
          .from("memberships")
          .select("id, profile_id, membership_role, is_active")
          .eq("organisation_id", orgId)
          .is("deleted_at", null),
        supabase
          .from("assignments")
          .select("id, profile_id, organisation_id, assignment_role, is_active")
          .eq("organisation_id", orgId)
          .is("deleted_at", null),
        supabase
          .from("profiles")
          .select("id, full_name, email, role, is_active, offboarded_at")
          .is("deleted_at", null)
          .order("full_name", { ascending: true }),
      ]);

    const profileMap = new Map<
      string,
      { full_name: string; email: string; role: string; is_active: boolean; offboarded_at: string | null }
    >();
    for (const p of profileRows ?? []) {
      profileMap.set(String(p.id), {
        full_name: String(p.full_name),
        email: String(p.email),
        role: String(p.role),
        is_active: Boolean(p.is_active),
        offboarded_at: p.offboarded_at ? String(p.offboarded_at) : null,
      });
    }

    memberships = (memberRows ?? []).map((m) => {
      const p = profileMap.get(String(m.profile_id));
      return {
        id: String(m.id),
        profile_id: String(m.profile_id),
        membership_role: String(m.membership_role),
        is_active: Boolean(m.is_active),
        profile_name: p?.full_name ?? "Client User",
        profile_email: p?.email ?? "",
      };
    });

    assignments = (assignmentRows ?? []).map((a) => {
      const p = profileMap.get(String(a.profile_id));
      return {
        id: String(a.id),
        profile_id: String(a.profile_id),
        organisation_id: String(a.organisation_id),
        assignment_role: a.assignment_role as "staff" | "contractor" | "reviewer",
        is_active: Boolean(a.is_active),
        profile_name: p?.full_name ?? "Team Member",
        profile_email: p?.email ?? "",
        profile_role: p?.role ?? "staff",
      };
    });

    teamOptions = (profileRows ?? [])
      .filter(
        (p) =>
          Boolean(p.is_active) &&
          p.offboarded_at === null &&
          (p.role === "staff" || p.role === "contractor")
      )
      .map((p) => ({
        id: String(p.id),
        full_name: String(p.full_name),
        email: String(p.email),
        role: p.role as "staff" | "contractor",
      }));
  }

  return {
    organisation,
    internalNotes: notesRes.data?.internal_notes
      ? String(notesRes.data.internal_notes)
      : "",
    contacts,
    memberships,
    assignments,
    teamOptions,
  };
}

export async function getPortalContractorsHub(
  supabase: SupabaseClient,
  role: PortalRole
): Promise<{
  contractors: PortalContractorRow[];
  applications: PortalContractorApplicationRow[];
}> {
  const { data: ctrData } = await supabase
    .from("contractors")
    .select(
      "id, profile_id, primary_track, skills, availability, agreement_signed, confidentiality_signed, status, created_at, updated_at"
    )
    .is("deleted_at", null)
    .order("created_at", { ascending: false });

  const ctrRows = ctrData ?? [];
  const profileMap = new Map<
    string,
    {
      full_name: string;
      email: string;
      timezone: string;
      is_active: boolean;
      offboarded_at: string | null;
    }
  >();
  const adminRecMap = new Map<
    string,
    { hourly_rate_minor: number | null; currency_code: CurrencyCode | null }
  >();
  let applications: PortalContractorApplicationRow[] = [];

  if (role === "admin") {
    const [{ data: profileRows }, { data: adminRecRows }, { data: appRows }] =
      await Promise.all([
        supabase
          .from("profiles")
          .select("id, full_name, email, timezone, is_active, offboarded_at")
          .eq("role", "contractor")
          .is("deleted_at", null),
        supabase
          .from("contractor_admin_records")
          .select("contractor_id, hourly_rate_minor, currency_code")
          .is("deleted_at", null),
        supabase
          .from("contractor_applications")
          .select(
            "id, full_name, email, phone, country, timezone, primary_track, years_experience, skills, availability, portfolio_url, cover_note, status, created_at, converted_contractor_id, converted_at"
          )
          .is("deleted_at", null)
          .order("created_at", { ascending: false }),
      ]);

    for (const p of profileRows ?? []) {
      profileMap.set(String(p.id), {
        full_name: String(p.full_name),
        email: String(p.email),
        timezone: String(p.timezone),
        is_active: Boolean(p.is_active),
        offboarded_at: p.offboarded_at ? String(p.offboarded_at) : null,
      });
    }

    for (const r of adminRecRows ?? []) {
      adminRecMap.set(String(r.contractor_id), {
        hourly_rate_minor:
          typeof r.hourly_rate_minor === "number" ? r.hourly_rate_minor : null,
        currency_code: r.currency_code ? (r.currency_code as CurrencyCode) : null,
      });
    }

    applications = (appRows ?? []).map((a) => ({
      id: String(a.id),
      full_name: String(a.full_name),
      email: String(a.email),
      phone: a.phone ? String(a.phone) : null,
      country: String(a.country),
      timezone: a.timezone ? String(a.timezone) : null,
      primary_track: a.primary_track as ContractorTrack,
      years_experience: a.years_experience ? String(a.years_experience) : null,
      skills: Array.isArray(a.skills) ? a.skills.map(String) : [],
      availability: String(a.availability),
      portfolio_url: a.portfolio_url ? String(a.portfolio_url) : null,
      cover_note: String(a.cover_note),
      status: a.status as ContractorApplicationStatus,
      created_at: String(a.created_at),
      converted_contractor_id: a.converted_contractor_id
        ? String(a.converted_contractor_id)
        : null,
      converted_at: a.converted_at ? String(a.converted_at) : null,
    }));
  }

  const contractors: PortalContractorRow[] = ctrRows.map((c) => {
    const p = profileMap.get(String(c.profile_id));
    const rec = adminRecMap.get(String(c.id));
    return {
      id: String(c.id),
      profile_id: String(c.profile_id),
      primary_track: c.primary_track as ContractorTrack,
      skills: Array.isArray(c.skills) ? c.skills.map(String) : [],
      availability: String(c.availability ?? ""),
      agreement_signed: Boolean(c.agreement_signed),
      confidentiality_signed: Boolean(c.confidentiality_signed),
      status: c.status as ContractorStatus,
      created_at: String(c.created_at),
      updated_at: String(c.updated_at),
      profile_name: p?.full_name ?? null,
      profile_email: p?.email ?? null,
      profile_timezone: p?.timezone ?? null,
      is_active: p ? p.is_active : null,
      offboarded_at: p?.offboarded_at ?? null,
      hourly_rate_minor: rec?.hourly_rate_minor ?? null,
      currency_code: rec?.currency_code ?? null,
    };
  });

  return { contractors, applications };
}

export async function getPortalContractorDetail(
  supabase: SupabaseClient,
  contractorId: string
) {
  const { data: ctr } = await supabase
    .from("contractors")
    .select(
      "id, profile_id, primary_track, skills, availability, agreement_signed, confidentiality_signed, status, created_at, updated_at"
    )
    .eq("id", contractorId)
    .is("deleted_at", null)
    .maybeSingle();

  if (!ctr) {
    return null;
  }

  const profileId = String(ctr.profile_id);
  const [{ data: profile }, { data: adminRec }, { data: assignmentsData }, { data: orgRows }] =
    await Promise.all([
      supabase
        .from("profiles")
        .select("id, full_name, email, timezone, is_active, offboarded_at")
        .eq("id", profileId)
        .maybeSingle(),
      supabase
        .from("contractor_admin_records")
        .select(
          "contractor_id, hourly_rate_minor, currency_code, internal_notes, mentoring_notes, performance_notes, updated_at"
        )
        .eq("contractor_id", contractorId)
        .maybeSingle(),
      supabase
        .from("assignments")
        .select("id, organisation_id, assignment_role, is_active")
        .eq("profile_id", profileId)
        .is("deleted_at", null),
      supabase
        .from("organisations")
        .select("id, name")
        .is("deleted_at", null),
    ]);

  const orgNameMap = new Map<string, string>();
  for (const o of orgRows ?? []) {
    orgNameMap.set(String(o.id), String(o.name));
  }

  return {
    contractor: {
      id: String(ctr.id),
      profile_id: profileId,
      primary_track: ctr.primary_track as ContractorTrack,
      skills: Array.isArray(ctr.skills) ? ctr.skills.map(String) : [],
      availability: String(ctr.availability ?? ""),
      agreement_signed: Boolean(ctr.agreement_signed),
      confidentiality_signed: Boolean(ctr.confidentiality_signed),
      status: ctr.status as ContractorStatus,
      created_at: String(ctr.created_at),
      updated_at: String(ctr.updated_at),
    },
    profile: profile
      ? {
          id: String(profile.id),
          full_name: String(profile.full_name),
          email: String(profile.email),
          timezone: String(profile.timezone),
          is_active: Boolean(profile.is_active),
          offboarded_at: profile.offboarded_at ? String(profile.offboarded_at) : null,
        }
      : null,
    adminRecord: {
      hourly_rate_minor:
        typeof adminRec?.hourly_rate_minor === "number"
          ? adminRec.hourly_rate_minor
          : null,
      currency_code: adminRec?.currency_code
        ? (adminRec.currency_code as CurrencyCode)
        : "USD",
      internal_notes: String(adminRec?.internal_notes ?? ""),
      mentoring_notes: String(adminRec?.mentoring_notes ?? ""),
      performance_notes: String(adminRec?.performance_notes ?? ""),
    },
    assignments: (assignmentsData ?? []).map((a) => ({
      id: String(a.id),
      organisation_id: String(a.organisation_id),
      organisation_name: orgNameMap.get(String(a.organisation_id)) ?? "Organisation",
      assignment_role: String(a.assignment_role),
      is_active: Boolean(a.is_active),
    })),
  };
}
