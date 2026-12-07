import { createHmac, randomBytes, randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

function loadEnvLocalIfMissing(): void {
  const envPath = path.resolve(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) {
    return;
  }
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

  const hmac = createHmac("sha1", decodeBase32(secret))
    .update(counterBuf)
    .digest();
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
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

async function enrollAndVerifyTotp(client: SupabaseClient): Promise<void> {
  const { data: enrollData, error: enrollError } = await client.auth.mfa.enroll({
    factorType: "totp",
    friendlyName: "RLS Integration Verifier",
  });
  if (enrollError || !enrollData) {
    throw new Error(`MFA enroll failed: ${enrollError?.message}`);
  }

  const { data: challengeData, error: challengeError } =
    await client.auth.mfa.challenge({ factorId: enrollData.id });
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

describe("Phase 2 Live Cross-Role RLS, MFA, Offboarding & Storage Isolation", () => {
  const runId = randomUUID().slice(0, 8);
  const orgAId = randomUUID();
  const orgBId = randomUUID();
  const taskASharedId = randomUUID();
  const taskAInternalId = randomUUID();
  const taskBId = randomUUID();
  const invoiceASentId = randomUUID();
  const invoiceADraftId = randomUUID();
  const invoiceBId = randomUUID();
  const payout1Id = randomUUID();
  const payout2Id = randomUUID();
  const docASharedPath = `${orgAId}/fictional-shared-${runId}.txt`;
  const docAAdminPath = `${orgAId}/fictional-admin-${runId}.txt`;
  const docBSharedPath = `${orgBId}/fictional-orgb-${runId}.txt`;
  const publishedPostSlug = `rls-probe-published-${runId}`;
  const draftPostSlug = `rls-probe-draft-${runId}`;

  const createdUserIds: string[] = [];

  let serviceClient: SupabaseClient;
  let anonClient: SupabaseClient;
  let adminClient: SupabaseClient;
  let staffClient: SupabaseClient;
  let clientAClient: SupabaseClient;
  let clientBClient: SupabaseClient;
  let contractor1Client: SupabaseClient;
  let contractor2Client: SupabaseClient;

  let adminId = "";
  let staffId = "";
  let clientAId = "";
  let clientBId = "";
  let contractor1Id = "";
  let contractor1RowId = "";
  let contractor2Id = "";
  let contractor2RowId = "";
  let auditProbeId = "";

  async function createAuthenticatedFixtureUser(params: {
    label: string;
    role: "admin" | "staff" | "contractor" | "client";
    fullName: string;
  }): Promise<{ userId: string; client: SupabaseClient }> {
    const email = `rls-${params.label}-${runId}@tolione-test.invalid`;
    const password = `TGS!${randomBytes(18).toString("hex")}a1`;

    const { data, error } = await serviceClient.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });
    if (error || !data.user) {
      throw new Error(
        `Failed creating fixture user (${params.label}): ${error?.message}`
      );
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
    const { error: signInError } = await client.auth.signInWithPassword({
      email,
      password,
    });
    if (signInError) {
      throw new Error(`Failed signing in fixture (${params.label}): ${signInError.message}`);
    }

    return { userId, client };
  }

  beforeAll(async () => {
    if (!SUPABASE_URL || !PUBLISHABLE_KEY || !SERVICE_ROLE_KEY) {
      throw new Error(
        "Supabase credentials missing. Ensure .env.local defines NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, and SUPABASE_SERVICE_ROLE_KEY."
      );
    }

    serviceClient = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    anonClient = createStatelessAnonClient();

    const admin = await createAuthenticatedFixtureUser({
      label: "admin",
      role: "admin",
      fullName: "Fictional Admin Tester",
    });
    adminId = admin.userId;
    adminClient = admin.client;

    const staff = await createAuthenticatedFixtureUser({
      label: "staff",
      role: "staff",
      fullName: "Fictional Staff Tester",
    });
    staffId = staff.userId;
    staffClient = staff.client;

    const clientA = await createAuthenticatedFixtureUser({
      label: "clienta",
      role: "client",
      fullName: "Fictional Client A",
    });
    clientAId = clientA.userId;
    clientAClient = clientA.client;

    const clientB = await createAuthenticatedFixtureUser({
      label: "clientb",
      role: "client",
      fullName: "Fictional Client B",
    });
    clientBId = clientB.userId;
    clientBClient = clientB.client;

    const contractor1 = await createAuthenticatedFixtureUser({
      label: "ctr1",
      role: "contractor",
      fullName: "Fictional Contractor One",
    });
    contractor1Id = contractor1.userId;
    contractor1Client = contractor1.client;

    const contractor2 = await createAuthenticatedFixtureUser({
      label: "ctr2",
      role: "contractor",
      fullName: "Fictional Contractor Two",
    });
    contractor2Id = contractor2.userId;
    contractor2Client = contractor2.client;

    // Seed two strictly isolated fictional organisations
    const { error: orgErr } = await serviceClient.from("organisations").insert([
      {
        id: orgAId,
        name: `Fictional Org A ${runId}`,
        country: "Canada",
        timezone: "America/Toronto",
        services: ["books", "grants"],
        status: "active",
      },
      {
        id: orgBId,
        name: `Fictional Org B ${runId}`,
        country: "Kenya",
        timezone: "Africa/Nairobi",
        services: ["management"],
        status: "active",
      },
    ]);
    if (orgErr) throw new Error(`Org seed error: ${orgErr.message}`);

    await serviceClient.from("organisation_admin_notes").insert([
      { organisation_id: orgAId, internal_notes: `Org A secret note ${runId}` },
      { organisation_id: orgBId, internal_notes: `Org B secret note ${runId}` },
    ]);

    await serviceClient.from("memberships").insert([
      { profile_id: clientAId, organisation_id: orgAId, is_active: true },
      { profile_id: clientBId, organisation_id: orgBId, is_active: true },
    ]);

    await serviceClient.from("assignments").insert([
      { profile_id: staffId, organisation_id: orgAId, assignment_role: "staff", is_active: true },
      { profile_id: contractor1Id, organisation_id: orgAId, assignment_role: "contractor", is_active: true },
      { profile_id: contractor2Id, organisation_id: orgBId, assignment_role: "contractor", is_active: true },
    ]);

    const { data: ctrRows, error: ctrErr } = await serviceClient
      .from("contractors")
      .insert([
        { profile_id: contractor1Id, primary_track: "grants", status: "active" },
        { profile_id: contractor2Id, primary_track: "bookkeeping", status: "active" },
      ])
      .select("id, profile_id");
    if (ctrErr || !ctrRows) throw new Error(`Contractor seed error: ${ctrErr?.message}`);

    contractor1RowId = ctrRows.find((r) => r.profile_id === contractor1Id)!.id;
    contractor2RowId = ctrRows.find((r) => r.profile_id === contractor2Id)!.id;

    await serviceClient.from("contractor_admin_records").insert([
      {
        contractor_id: contractor1RowId,
        hourly_rate_minor: 8500,
        currency_code: "USD",
        internal_notes: "Admin confidential mentoring note 1",
      },
      {
        contractor_id: contractor2RowId,
        hourly_rate_minor: 9500,
        currency_code: "CAD",
        internal_notes: "Admin confidential mentoring note 2",
      },
    ]);

    await serviceClient.from("tasks").insert([
      {
        id: taskASharedId,
        organisation_id: orgAId,
        title: `Org A Shared Task ${runId}`,
        assignee_id: contractor1Id,
        visibility: "client_shared",
      },
      {
        id: taskAInternalId,
        organisation_id: orgAId,
        title: `Org A Internal Task ${runId}`,
        assignee_id: contractor1Id,
        visibility: "internal",
      },
      {
        id: taskBId,
        organisation_id: orgBId,
        title: `Org B Task ${runId}`,
        assignee_id: contractor2Id,
        visibility: "client_shared",
      },
    ]);

    await serviceClient.from("invoices").insert([
      {
        id: invoiceASentId,
        organisation_id: orgAId,
        invoice_number: `INV-A-SENT-${runId}`,
        currency_code: "CAD",
        subtotal_minor: 150000,
        total_minor: 150000,
        status: "sent",
      },
      {
        id: invoiceADraftId,
        organisation_id: orgAId,
        invoice_number: `INV-A-DRAFT-${runId}`,
        currency_code: "CAD",
        subtotal_minor: 95000,
        total_minor: 95000,
        status: "draft",
      },
      {
        id: invoiceBId,
        organisation_id: orgBId,
        invoice_number: `INV-B-SENT-${runId}`,
        currency_code: "USD",
        subtotal_minor: 200000,
        total_minor: 200000,
        status: "sent",
      },
    ]);

    await serviceClient.from("payouts").insert([
      {
        id: payout1Id,
        contractor_profile_id: contractor1Id,
        currency_code: "USD",
        amount_minor: 120000,
        status: "pending",
      },
      {
        id: payout2Id,
        contractor_profile_id: contractor2Id,
        currency_code: "CAD",
        amount_minor: 180000,
        status: "paid",
      },
    ]);

    // Upload private storage test files & matching documents metadata
    const sampleBytes = Buffer.from(`Tolione GS fictional storage payload ${runId}`, "utf8");
    const uploadResults = await Promise.all([
      serviceClient.storage
        .from("client-documents")
        .upload(docASharedPath, sampleBytes, { contentType: "text/plain", upsert: true }),
      serviceClient.storage
        .from("client-documents")
        .upload(docAAdminPath, sampleBytes, { contentType: "text/plain", upsert: true }),
      serviceClient.storage
        .from("client-documents")
        .upload(docBSharedPath, sampleBytes, { contentType: "text/plain", upsert: true }),
    ]);
    for (const res of uploadResults) {
      if (res.error) throw new Error(`Storage seed error: ${res.error.message}`);
    }

    await serviceClient.from("documents").insert([
      {
        organisation_id: orgAId,
        title: "Org A Client Shared Doc",
        storage_path: docASharedPath,
        mime_type: "text/plain",
        byte_size: sampleBytes.byteLength,
        visibility: "client_shared",
        uploaded_by: staffId,
      },
      {
        organisation_id: orgAId,
        title: "Org A Admin Only Doc",
        storage_path: docAAdminPath,
        mime_type: "text/plain",
        byte_size: sampleBytes.byteLength,
        visibility: "admin_only",
        uploaded_by: adminId,
      },
      {
        organisation_id: orgBId,
        title: "Org B Client Shared Doc",
        storage_path: docBSharedPath,
        mime_type: "text/plain",
        byte_size: sampleBytes.byteLength,
        visibility: "client_shared",
        uploaded_by: adminId,
      },
    ]);

    await serviceClient.from("posts").insert([
      {
        slug: publishedPostSlug,
        title: `Published Probe ${runId}`,
        summary: "Public published summary",
        category: "Grants",
        kind: "Guide",
        body_markdown: "Public markdown",
        published: true,
        published_at: new Date().toISOString(),
        author_profile_id: adminId,
      },
      {
        slug: draftPostSlug,
        title: `Draft Probe ${runId}`,
        summary: "Draft internal summary",
        category: "Governance",
        kind: "Article",
        body_markdown: "Internal draft markdown",
        published: false,
        author_profile_id: adminId,
      },
    ]);

    const { data: auditRow, error: auditErr } = await serviceClient
      .from("audit_log")
      .insert({
        actor_id: null,
        actor_role: "system",
        action: "rls_test_immutability_probe",
        entity_type: "rls_test",
        metadata: { runId },
      })
      .select("id")
      .single();
    if (auditErr || !auditRow) throw new Error(`Audit seed error: ${auditErr?.message}`);
    auditProbeId = auditRow.id;
  }, 30_000);

  afterAll(async () => {
    if (!serviceClient) return;

    await serviceClient.storage
      .from("client-documents")
      .remove([docASharedPath, docAAdminPath, docBSharedPath]);

    await serviceClient
      .from("posts")
      .delete()
      .in("slug", [publishedPostSlug, draftPostSlug]);

    await serviceClient
      .from("organisations")
      .delete()
      .in("id", [orgAId, orgBId]);

    for (const userId of createdUserIds) {
      const { error } = await serviceClient.auth.admin.deleteUser(userId);
      if (error) {
        throw new Error(`Failed cleaning up test user ${userId}: ${error.message}`);
      }
    }
  }, 30_000);

  it("blocks unauthenticated anon from private tables and draft posts while allowing published posts", async () => {
    const [{ data: orgs }, { data: leads }, { data: profiles }, { data: pubPosts }, { data: draftPosts }] =
      await Promise.all([
        anonClient.from("organisations").select("id").in("id", [orgAId, orgBId]),
        anonClient.from("leads").select("id").limit(5),
        anonClient.from("profiles").select("id").limit(5),
        anonClient.from("posts").select("slug").eq("slug", publishedPostSlug),
        anonClient.from("posts").select("slug").eq("slug", draftPostSlug),
      ]);

    expect(orgs ?? []).toHaveLength(0);
    expect(leads ?? []).toHaveLength(0);
    expect(profiles ?? []).toHaveLength(0);
    expect(pubPosts?.map((p) => p.slug)).toEqual([publishedPostSlug]);
    expect(draftPosts ?? []).toHaveLength(0);
  }, 20_000);

  it("enforces Client A vs Client B isolation and hides internal/draft/admin records", async () => {
    const [
      { data: aOrgs },
      { data: aTasks },
      { data: aInvoices },
      { data: aAdminNotes },
      { data: aCtrRecords },
      { data: bOrgs },
    ] = await Promise.all([
      clientAClient.from("organisations").select("id").in("id", [orgAId, orgBId]),
      clientAClient.from("tasks").select("id").in("id", [taskASharedId, taskAInternalId, taskBId]),
      clientAClient.from("invoices").select("id, status").in("id", [invoiceASentId, invoiceADraftId, invoiceBId]),
      clientAClient.from("organisation_admin_notes").select("organisation_id"),
      clientAClient.from("contractor_admin_records").select("contractor_id"),
      clientBClient.from("organisations").select("id").in("id", [orgAId, orgBId]),
    ]);

    expect(aOrgs?.map((o) => o.id)).toEqual([orgAId]);
    expect(aTasks?.map((t) => t.id)).toEqual([taskASharedId]);
    expect(aInvoices?.map((i) => i.id)).toEqual([invoiceASentId]);
    expect(aAdminNotes ?? []).toHaveLength(0);
    expect(aCtrRecords ?? []).toHaveLength(0);
    expect(bOrgs?.map((o) => o.id)).toEqual([orgBId]);
  }, 20_000);

  it("isolates Contractor 1 from Org B, Contractor 2, invoices, and contractor_admin_records", async () => {
    const [
      { data: c1Orgs },
      { data: c1Tasks },
      { data: c1Payouts },
      { data: c1Invoices },
      { data: c1OwnAdminRecord },
      { data: c2Orgs },
    ] = await Promise.all([
      contractor1Client.from("organisations").select("id").in("id", [orgAId, orgBId]),
      contractor1Client.from("tasks").select("id").in("id", [taskASharedId, taskAInternalId, taskBId]),
      contractor1Client.from("payouts").select("id").in("id", [payout1Id, payout2Id]),
      contractor1Client.from("invoices").select("id").in("id", [invoiceASentId, invoiceBId]),
      contractor1Client.from("contractor_admin_records").select("*").eq("contractor_id", contractor1RowId),
      contractor2Client.from("organisations").select("id").in("id", [orgAId, orgBId]),
    ]);

    expect(c1Orgs?.map((o) => o.id)).toEqual([orgAId]);
    expect(c1Tasks?.map((t) => t.id).sort()).toEqual([taskASharedId, taskAInternalId].sort());
    expect(c1Payouts?.map((p) => p.id)).toEqual([payout1Id]);
    expect(c1Invoices ?? []).toHaveLength(0);
    expect(c1OwnAdminRecord ?? []).toHaveLength(0);
    expect(c2Orgs?.map((o) => o.id)).toEqual([orgBId]);

    // Contractor 1 can insert own time entry on assigned Org A, but not Org B or under Contractor 2
    const okEntry = await contractor1Client
      .from("time_entries")
      .insert({
        contractor_profile_id: contractor1Id,
        organisation_id: orgAId,
        task_id: taskASharedId,
        work_date: "2026-12-07",
        duration_minutes: 90,
        status: "submitted",
      })
      .select("id")
      .single();
    expect(okEntry.error).toBeNull();
    expect(okEntry.data?.id).toBeTruthy();

    const forbiddenOrgEntry = await contractor1Client.from("time_entries").insert({
      contractor_profile_id: contractor1Id,
      organisation_id: orgBId,
      work_date: "2026-12-07",
      duration_minutes: 60,
      status: "submitted",
    });
    expect(forbiddenOrgEntry.error).not.toBeNull();

    const impersonatedEntry = await contractor1Client.from("time_entries").insert({
      contractor_profile_id: contractor2Id,
      organisation_id: orgBId,
      work_date: "2026-12-07",
      duration_minutes: 60,
      status: "submitted",
    });
    expect(impersonatedEntry.error).not.toBeNull();
  }, 20_000);

  it("blocks Admin and Staff at aal1 via RLS until TOTP MFA (aal2) is completed", async () => {
    // At aal1 right after password sign-in, RLS MUST return zero rows for Admin & Staff
    const [{ data: adminAal1Orgs }, { data: adminAal1Records }, { data: staffAal1Orgs }] =
      await Promise.all([
        adminClient.from("organisations").select("id").in("id", [orgAId, orgBId]),
        adminClient.from("contractor_admin_records").select("contractor_id").in("contractor_id", [contractor1RowId]),
        staffClient.from("organisations").select("id").in("id", [orgAId, orgBId]),
      ]);

    expect(adminAal1Orgs ?? []).toHaveLength(0);
    expect(adminAal1Records ?? []).toHaveLength(0);
    expect(staffAal1Orgs ?? []).toHaveLength(0);

    // Upgrade both sessions to genuine aal2 via RFC 6238 TOTP enrollment + verification
    await Promise.all([
      enrollAndVerifyTotp(adminClient),
      enrollAndVerifyTotp(staffClient),
    ]);

    const [
      { data: adminAal2Orgs },
      { data: adminAal2Records },
      { data: adminAal2Audit },
      { data: staffAal2Orgs },
      { data: staffAal2Docs },
      { data: staffAal2AdminRecords },
    ] = await Promise.all([
      adminClient.from("organisations").select("id").in("id", [orgAId, orgBId]),
      adminClient.from("contractor_admin_records").select("contractor_id").in("contractor_id", [contractor1RowId, contractor2RowId]),
      adminClient.from("audit_log").select("id").eq("id", auditProbeId),
      staffClient.from("organisations").select("id").in("id", [orgAId, orgBId]),
      staffClient.from("documents").select("storage_path, visibility").eq("organisation_id", orgAId),
      staffClient.from("contractor_admin_records").select("contractor_id"),
    ]);

    expect(adminAal2Orgs?.map((o) => o.id).sort()).toEqual([orgAId, orgBId].sort());
    expect(adminAal2Records?.map((r) => r.contractor_id).sort()).toEqual(
      [contractor1RowId, contractor2RowId].sort()
    );
    expect(adminAal2Audit?.map((a) => a.id)).toEqual([auditProbeId]);

    // Staff at aal2 only sees assigned Org A, excludes admin_only docs, and still never sees contractor_admin_records
    expect(staffAal2Orgs?.map((o) => o.id)).toEqual([orgAId]);
    expect(staffAal2Docs?.map((d) => d.storage_path)).toEqual([docASharedPath]);
    expect(staffAal2AdminRecords ?? []).toHaveLength(0);
  }, 30_000);

  it("enforces private storage bucket access by organisation and document visibility", async () => {
    const [clientSharedDownload, clientAdminDownload, otherOrgDownload, anonDownload] =
      await Promise.all([
        clientAClient.storage.from("client-documents").download(docASharedPath),
        clientAClient.storage.from("client-documents").download(docAAdminPath),
        clientAClient.storage.from("client-documents").download(docBSharedPath),
        anonClient.storage.from("client-documents").download(docASharedPath),
      ]);

    expect(clientSharedDownload.error).toBeNull();
    expect(clientSharedDownload.data).not.toBeNull();

    expect(clientAdminDownload.error).not.toBeNull();
    expect(clientAdminDownload.data).toBeNull();

    expect(otherOrgDownload.error).not.toBeNull();
    expect(otherOrgDownload.data).toBeNull();

    expect(anonDownload.error).not.toBeNull();
    expect(anonDownload.data).toBeNull();
  }, 20_000);

  it("immediately revokes access when a contractor is offboarded mid-session", async () => {
    const beforeOffboard = await contractor1Client
      .from("organisations")
      .select("id")
      .eq("id", orgAId);
    expect(beforeOffboard.data?.map((o) => o.id)).toEqual([orgAId]);

    // Admin offboards contractor1 in Postgres while contractor1 still holds an active JWT
    await Promise.all([
      serviceClient
        .from("profiles")
        .update({ is_active: false, offboarded_at: new Date().toISOString() })
        .eq("id", contractor1Id),
      serviceClient
        .from("contractors")
        .update({ status: "offboarded" })
        .eq("id", contractor1RowId),
    ]);

    const [{ data: afterOrgs }, { data: afterTasks }, { data: afterPayouts }, afterStorage] =
      await Promise.all([
        contractor1Client.from("organisations").select("id").eq("id", orgAId),
        contractor1Client.from("tasks").select("id").eq("id", taskASharedId),
        contractor1Client.from("payouts").select("id").eq("id", payout1Id),
        contractor1Client.storage.from("client-documents").download(docASharedPath),
      ]);

    expect(afterOrgs ?? []).toHaveLength(0);
    expect(afterTasks ?? []).toHaveLength(0);
    expect(afterPayouts ?? []).toHaveLength(0);
    expect(afterStorage.error).not.toBeNull();
    expect(afterStorage.data).toBeNull();
  }, 20_000);

  it("prevents updating or deleting append-only audit_log entries", async () => {
    const updateAttempt = await serviceClient
      .from("audit_log")
      .update({ action: "tampered_action" })
      .eq("id", auditProbeId);

    const deleteAttempt = await serviceClient
      .from("audit_log")
      .delete()
      .eq("id", auditProbeId);

    expect(updateAttempt.error?.message).toContain("audit_log is append-only");
    expect(deleteAttempt.error?.message).toContain("audit_log is append-only");
  }, 20_000);
});
