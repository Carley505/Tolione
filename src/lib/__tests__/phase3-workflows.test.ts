import { createHmac, randomBytes, randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import {
  assignProfileToOrganisation,
  upsertOrganisationAdminNotes,
  updateClientOrganisation,
} from "@/lib/portal/phase3-clients";
import {
  inviteAndOnboardContractor,
  offboardContractorRecord,
  updateContractorRecord,
  updateOwnPortalProfile,
  upsertContractorAdminRecord,
} from "@/lib/portal/phase3-contractors";
import { PortalActionError } from "@/lib/portal/phase3-errors";
import { convertLeadToClient, updateLeadRecord } from "@/lib/portal/phase3-leads";
import { createDefaultOnboardingChecklist } from "@/lib/validations/portal-phase3";

function loadEnvLocalIfMissing(): void {
  const envPath = path.resolve(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  const raw = fs.readFileSync(envPath, "utf8");
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIndex = trimmed.indexOf("=");
    if (eqIndex <= 0) continue;
    const key = trimmed.slice(0, eqIndex).trim();
    let value = trimmed.slice(eqIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = value;
    }
  }
}

loadEnvLocalIfMissing();

const SUPABASE_URL =
  process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || process.env.SUPABASE_URL?.trim();
const PUBLISHABLE_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();
const SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

function decodeBase32(secret: string): Buffer {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  const cleaned = secret.toUpperCase().replace(/[^A-Z2-7]/g, "");
  let bits = 0;
  let value = 0;
  const output: number[] = [];

  for (const ch of cleaned) {
    const idx = alphabet.indexOf(ch);
    if (idx < 0) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      output.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(output);
}

function generateTotpCode(secret: string, nowMs = Date.now()): string {
  const counter = Math.floor(nowMs / 1000 / 30);
  const counterBuf = Buffer.alloc(8);
  counterBuf.writeUInt32BE(Math.floor(counter / 0x100000000), 0);
  counterBuf.writeUInt32BE(counter >>> 0, 4);

  const hmac = createHmac("sha1", decodeBase32(secret)).update(counterBuf).digest();
  const offset = hmac[hmac.length - 1]! & 0x0f;
  const binary =
    ((hmac[offset]! & 0x7f) << 24) |
    ((hmac[offset + 1]! & 0xff) << 16) |
    ((hmac[offset + 2]! & 0xff) << 8) |
    (hmac[offset + 3]! & 0xff);

  return String(binary % 1_000_000).padStart(6, "0");
}

function createStatelessAnonClient(): SupabaseClient {
  return createClient(SUPABASE_URL!, PUBLISHABLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

async function enrollAndVerifyTotp(client: SupabaseClient): Promise<void> {
  const { data: enrollData, error: enrollError } = await client.auth.mfa.enroll({
    factorType: "totp",
    friendlyName: "Phase 3 Workflow Test",
  });
  if (enrollError || !enrollData) {
    throw new Error(`MFA enroll failed: ${enrollError?.message}`);
  }

  const { data: challengeData, error: challengeError } = await client.auth.mfa.challenge({
    factorId: enrollData.id,
  });
  if (challengeError || !challengeData) {
    throw new Error(`MFA challenge failed: ${challengeError?.message}`);
  }

  const code = generateTotpCode(enrollData.totp.secret);
  const { error: verifyError } = await client.auth.mfa.verify({
    factorId: enrollData.id,
    challengeId: challengeData.id,
    code,
  });
  if (verifyError) {
    throw new Error(`MFA verify failed: ${verifyError.message}`);
  }
}

describe("Phase 3 Live Leads -> Clients -> Contractors Workflows & Security Boundaries", () => {
  const runId = randomUUID().slice(0, 8);
  const leadId = randomUUID();
  const applicationId = randomUUID();

  const createdUserIds: string[] = [];
  const createdOrgIds: string[] = [];
  const createdContractorIds: string[] = [];

  let serviceClient: SupabaseClient;
  let adminClient: SupabaseClient;
  let staffClient: SupabaseClient;

  let adminId = "";
  let staffId = "";
  let convertedOrgId = "";
  let clientUserEmail = "";
  let contractorId = "";
  let contractorUserId = "";
  let contractorEmail = "";
  let contractorClient: SupabaseClient;

  async function createAuthenticatedUser(params: {
    label: string;
    role: "admin" | "staff";
    fullName: string;
  }): Promise<{ userId: string; client: SupabaseClient }> {
    const email = `p3-${params.label}-${runId}@tolione-test.invalid`;
    const password = `TGS!${randomBytes(18).toString("hex")}a1`;

    const { data, error } = await serviceClient.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });
    if (error || !data.user) {
      throw new Error(`Failed creating test user (${params.label}): ${error?.message}`);
    }

    const userId = data.user.id;
    createdUserIds.push(userId);

    const { error: profileError } = await serviceClient.from("profiles").insert({
      id: userId,
      email,
      full_name: params.fullName,
      role: params.role,
      timezone: "UTC",
      is_active: true,
    });
    if (profileError) {
      throw new Error(`Failed inserting profile (${params.label}): ${profileError.message}`);
    }

    const client = createStatelessAnonClient();
    const { error: signInError } = await client.auth.signInWithPassword({ email, password });
    if (signInError) {
      throw new Error(`Failed signing in (${params.label}): ${signInError.message}`);
    }
    await enrollAndVerifyTotp(client);
    return { userId, client };
  }

  beforeAll(async () => {
    if (!SUPABASE_URL || !PUBLISHABLE_KEY || !SERVICE_ROLE_KEY) {
      throw new Error("Missing Supabase env vars for Phase 3 integration suite.");
    }

    // Prevent outbound test emails to fictional .invalid addresses while preserving inviteUrl generation.
    vi.stubEnv("RESEND_API_KEY", "");

    serviceClient = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const [adminRes, staffRes] = await Promise.all([
      createAuthenticatedUser({
        label: "admin",
        role: "admin",
        fullName: "Fictional Phase3 Admin",
      }),
      createAuthenticatedUser({
        label: "staff",
        role: "staff",
        fullName: "Fictional Phase3 Staff",
      }),
    ]);

    adminId = adminRes.userId;
    adminClient = adminRes.client;
    staffId = staffRes.userId;
    staffClient = staffRes.client;

    const { error: leadInsertErr } = await serviceClient.from("leads").insert({
      id: leadId,
      organisation_name: `Fictional Meadowlands Relief ${runId}`,
      contact_name: "Nadia Fictional",
      email: `p3-client-${runId}@tolione-test.invalid`,
      phone: "+1-416-555-0144",
      country: "Canada",
      timezone: "America/Toronto",
      organisation_type: "Nonprofit",
      services_interested: ["books", "grants"],
      message: "Need quarterly bookkeeping cleanup and grant compliance calendar.",
      stage: "new",
      source: "website",
    });
    if (leadInsertErr) {
      throw new Error(`Failed seeding lead: ${leadInsertErr.message}`);
    }

    const { error: appInsertErr } = await serviceClient
      .from("contractor_applications")
      .insert({
        id: applicationId,
        full_name: "Samuel Fictional Specialist",
        email: `p3-contractor-${runId}@tolione-test.invalid`,
        phone: "+254-700-555-019",
        country: "Kenya",
        timezone: "Africa/Nairobi",
        primary_track: "grants",
        years_experience: "6 years",
        skills: ["Grant compliance", "Budgeting"],
        availability: "25 hrs/week",
        portfolio_url: "https://example.org/portfolio",
        cover_note: "Extensive East Africa & North America nonprofit grant reporting experience.",
        status: "submitted",
      });
    if (appInsertErr) {
      throw new Error(`Failed seeding contractor application: ${appInsertErr.message}`);
    }
  });

  afterAll(async () => {
    vi.unstubAllEnvs();
    if (!serviceClient) return;

    await serviceClient.from("leads").delete().eq("id", leadId);
    await serviceClient.from("contractor_applications").delete().eq("id", applicationId);

    for (const cId of createdContractorIds) {
      await serviceClient.from("contractors").delete().eq("id", cId);
    }
    for (const oId of createdOrgIds) {
      await serviceClient.from("organisations").delete().eq("id", oId);
    }
    for (const uId of createdUserIds) {
      const { error } = await serviceClient.auth.admin.deleteUser(uId);
      if (error) {
        throw new Error(`Failed cleaning up user ${uId}: ${error.message}`);
      }
    }
  });

  it("blocks Staff from leads and allows Admin to advance stages and convert a Lead atomically into a Client", async () => {
    // Staff RLS check on leads
    const { data: staffLeads } = await staffClient.from("leads").select("id");
    expect(staffLeads).toEqual([]);

    await expect(
      updateLeadRecord({
        supabase: staffClient,
        actor: { id: staffId, role: "staff" },
        leadId,
        input: { stage: "contacted" },
        ipAddress: "127.0.0.1",
      })
    ).rejects.toThrow(PortalActionError);

    // Admin advances lead stage
    const updatedLead = await updateLeadRecord({
      supabase: adminClient,
      actor: { id: adminId, role: "admin" },
      leadId,
      input: { stage: "proposal" },
      ipAddress: "127.0.0.1",
    });
    expect(updatedLead.stage).toBe("proposal");

    // Admin converts lead -> Client org + Contact + Notes + Invite
    clientUserEmail = `p3-client-${runId}@tolione-test.invalid`;
    const converted = await convertLeadToClient({
      supabase: adminClient,
      actor: { id: adminId, role: "admin" },
      leadId,
      input: {
        organisationName: `Fictional Meadowlands Relief ${runId}`,
        country: "Canada",
        timezone: "America/Toronto",
        fiscalYearEnd: "December 31",
        services: ["books", "grants"],
        internalNotes: "CONFIDENTIAL INTERNAL NOTE: Sensitive donor transition.",
        contactName: "Nadia Fictional",
        contactEmail: clientUserEmail,
        contactPhone: "+1-416-555-0144",
        contactTitle: "Finance Director",
        invitePrimaryContact: true,
      },
      origin: "https://tolione.example.invalid",
      ipAddress: "127.0.0.1",
    });

    convertedOrgId = converted.organisationId;
    createdOrgIds.push(convertedOrgId);
    expect(converted.invite?.userId).toBeTruthy();
    expect(converted.invite?.inviteUrl).toContain("/auth/confirm?token_hash=");
    if (converted.invite?.userId) {
      createdUserIds.push(converted.invite.userId);
    }

    // Duplicate conversion must reject cleanly with 409
    await expect(
      convertLeadToClient({
        supabase: adminClient,
        actor: { id: adminId, role: "admin" },
        leadId,
        input: {
          organisationName: "Duplicate Org",
          country: "Canada",
          timezone: "UTC",
          services: ["books"],
          contactName: "Nadia Fictional",
          contactEmail: clientUserEmail,
          invitePrimaryContact: false,
        },
        origin: "https://tolione.example.invalid",
        ipAddress: null,
      })
    ).rejects.toMatchObject({ status: 409 });

    // Invited client verifies single-use invite token -> accesses own org & contacts, blocked from internal notes
    const tokenHash = new URL(converted.invite!.inviteUrl).searchParams.get("token_hash");
    expect(tokenHash).toBeTruthy();

    const clientUserClient = createStatelessAnonClient();
    const { error: otpErr } = await clientUserClient.auth.verifyOtp({
      token_hash: tokenHash!,
      type: "invite",
    });
    expect(otpErr).toBeNull();

    const { data: ownOrg } = await clientUserClient
      .from("organisations")
      .select("id, name, status")
      .eq("id", convertedOrgId)
      .single();
    expect(ownOrg?.name).toBe(`Fictional Meadowlands Relief ${runId}`);

    const { data: clientVisibleNotes } = await clientUserClient
      .from("organisation_admin_notes")
      .select("internal_notes")
      .eq("organisation_id", convertedOrgId);
    expect(clientVisibleNotes).toEqual([]);
  }, 30_000);

  it("allows assigned Staff to update Client onboarding checklist and notes without delete rights", async () => {
    const assignment = await assignProfileToOrganisation({
      supabase: adminClient,
      actor: { id: adminId, role: "admin" },
      organisationId: convertedOrgId,
      input: { profileId: staffId, assignmentRole: "staff" },
      ipAddress: null,
    });
    expect(assignment.is_active).toBe(true);

    const checklist = createDefaultOnboardingChecklist();
    checklist[0]!.completed = true;
    checklist[0]!.updatedAt = new Date().toISOString();

    const updatedOrg = await updateClientOrganisation({
      supabase: staffClient,
      actor: { id: staffId, role: "staff" },
      organisationId: convertedOrgId,
      input: { onboardingChecklist: checklist, status: "active" },
      ipAddress: null,
    });
    expect(updatedOrg.status).toBe("active");

    const updatedNotes = await upsertOrganisationAdminNotes({
      supabase: staffClient,
      actor: { id: staffId, role: "staff" },
      organisationId: convertedOrgId,
      internalNotes: "Staff onboarding kickoff summary.",
      ipAddress: null,
    });
    expect(updatedNotes.internal_notes).toContain("Staff onboarding kickoff summary");

    await expect(
      updateClientOrganisation({
        supabase: staffClient,
        actor: { id: staffId, role: "staff" },
        organisationId: convertedOrgId,
        input: { softDelete: true },
        ipAddress: null,
      })
    ).rejects.toMatchObject({ status: 403 });
  }, 30_000);

  it("enforces admin-only contractor rates/notes, self-service skills updates, and instant offboarding revocation", async () => {
    contractorEmail = `p3-contractor-${runId}@tolione-test.invalid`;

    const invited = await inviteAndOnboardContractor({
      supabase: adminClient,
      actor: { id: adminId, role: "admin" },
      input: {
        email: contractorEmail,
        fullName: "Samuel Fictional Specialist",
        timezone: "Africa/Nairobi",
        primaryTrack: "grants",
        skills: ["Grant compliance", "Budgeting"],
        availability: "25 hrs/week",
        applicationId,
        hourlyRateMinor: 7500,
        currencyCode: "CAD",
        internalNotes: "Top-scoring grant compliance candidate.",
      },
      origin: "https://tolione.example.invalid",
      ipAddress: "127.0.0.1",
    });

    contractorId = invited.contractor.id;
    contractorUserId = invited.invite.userId;
    createdContractorIds.push(contractorId);
    createdUserIds.push(contractorUserId);

    // Admin updates contractor agreements + admin-only mentoring/performance notes
    const updatedCtr = await updateContractorRecord({
      supabase: adminClient,
      actor: { id: adminId, role: "admin" },
      contractorId,
      input: {
        agreementSigned: true,
        confidentialitySigned: true,
        status: "active",
      },
      ipAddress: null,
    });
    expect(updatedCtr.status).toBe("active");

    const savedAdminRec = await upsertContractorAdminRecord({
      supabase: adminClient,
      actor: { id: adminId, role: "admin" },
      contractorId,
      input: {
        hourlyRateMinor: 8550,
        currencyCode: "CAD",
        internalNotes: "Cleared reference checks.",
        mentoringNotes: "Weekly check-ins scheduled.",
        performanceNotes: "Exceeds donor narrative quality bar.",
      },
      ipAddress: null,
    });
    expect(savedAdminRec.hourly_rate_minor).toBe(8550);

    // Admin assigns contractor to converted client org
    await assignProfileToOrganisation({
      supabase: adminClient,
      actor: { id: adminId, role: "admin" },
      organisationId: convertedOrgId,
      input: { profileId: contractorUserId, assignmentRole: "contractor" },
      ipAddress: null,
    });

    // Staff must be blocked from contractor_admin_records by RLS
    const { data: staffAdminRecs } = await staffClient
      .from("contractor_admin_records")
      .select("hourly_rate_minor, mentoring_notes");
    expect(staffAdminRecs).toEqual([]);

    // Contractor accepts invite link, enrolls TOTP MFA, updates own skills/availability, and cannot see rates
    const ctrTokenHash = new URL(invited.invite.inviteUrl).searchParams.get("token_hash");
    expect(ctrTokenHash).toBeTruthy();

    contractorClient = createStatelessAnonClient();
    const { error: ctrOtpErr } = await contractorClient.auth.verifyOtp({
      token_hash: ctrTokenHash!,
      type: "invite",
    });
    expect(ctrOtpErr).toBeNull();
    await enrollAndVerifyTotp(contractorClient);

    const { data: ctrVisibleRates } = await contractorClient
      .from("contractor_admin_records")
      .select("hourly_rate_minor, internal_notes");
    expect(ctrVisibleRates).toEqual([]);

    const { data: ctrAssignedOrgs } = await contractorClient
      .from("organisations")
      .select("id")
      .eq("id", convertedOrgId);
    expect(ctrAssignedOrgs).toHaveLength(1);

    await updateOwnPortalProfile({
      supabase: contractorClient,
      actor: { id: contractorUserId, role: "contractor" },
      input: {
        fullName: "Samuel Fictional Specialist",
        timezone: "Africa/Nairobi",
        skills: ["Grant compliance", "IFRS for nonprofits"],
        availability: "30 hrs/week",
      },
      ipAddress: null,
    });

    // One-click Offboard immediately revokes DB access, assignments, and Auth ban
    const offboarded = await offboardContractorRecord({
      supabase: adminClient,
      actor: { id: adminId, role: "admin" },
      contractorId,
      input: { reason: "Project closed" },
      ipAddress: "127.0.0.1",
    });
    expect(offboarded.contractorId).toBe(contractorId);

    const { data: postOffboardOrgs } = await contractorClient
      .from("organisations")
      .select("id");
    expect(postOffboardOrgs).toEqual([]);

    const { data: postOffboardProfile } = await contractorClient
      .from("profiles")
      .select("id");
    expect(postOffboardProfile).toEqual([]);

    const { data: auditRows } = await serviceClient
      .from("audit_log")
      .select("action")
      .eq("entity_id", contractorId);
    const actions = (auditRows ?? []).map((r) => r.action);
    expect(actions).toContain("contractor_invited");
    expect(actions).toContain("contractor_offboarded");
  }, 30_000);
});
