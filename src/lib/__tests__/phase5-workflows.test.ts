import { createHmac, randomBytes, randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createEngagementRecord, createTaskRecord } from "@/lib/portal/phase4-engagements-tasks";
import { uploadDocumentToVault } from "@/lib/portal/phase4-documents";
import { CLIENT_DOCUMENTS_BUCKET } from "@/lib/portal/phase4-storage";
import {
  createInvoiceRecord,
  createPayoutRecord,
  exportSingleInvoiceCsv,
  updateInvoiceRecord,
  updatePayoutRecord,
} from "@/lib/portal/phase5-billing";
import {
  createGrantEvidenceRecord,
  createGrantRecord,
  updateGrantRecord,
} from "@/lib/portal/phase5-grants";
import {
  getPortalBillingWorkspace,
  getPortalGrantsWorkspace,
  getPortalTimeWorkspace,
} from "@/lib/portal/phase5-queries";
import { exportReportCsv, generateReportsWorkspaceData } from "@/lib/portal/phase5-reports";
import {
  createTimeEntryRecord,
  exportTimeEntriesCsv,
  updateTimeEntryRecord,
} from "@/lib/portal/phase5-time";

vi.mock("server-only", () => ({}));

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
    friendlyName: "Phase 5 Integration Test",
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

  const { error: verifyError } = await client.auth.mfa.verify({
    factorId: enrollData.id,
    challengeId: challengeData.id,
    code: generateTotpCode(enrollData.totp.secret),
  });
  if (verifyError) {
    throw new Error(`MFA verify failed: ${verifyError.message}`);
  }
}

const canRunLiveDbTests = Boolean(SUPABASE_URL && PUBLISHABLE_KEY && SERVICE_ROLE_KEY);

describe.skipIf(!canRunLiveDbTests)(
  "Phase 5 Live Workflows (Grants, Time, Invoices/Payouts & Reports)",
  () => {
    const runId = randomUUID().slice(0, 8);
    const password = `Tolione-P5-${randomBytes(8).toString("hex")}!`;

    let serviceClient: SupabaseClient;
    let adminClient: SupabaseClient;
    let staffClient: SupabaseClient;
    let contractorClient: SupabaseClient;
    let clientUserClient: SupabaseClient;

    const createdUserIds: string[] = [];
    const createdOrgIds: string[] = [];
    const uploadedStoragePaths: string[] = [];

    let adminId = "";
    let staffId = "";
    let contractorId = "";
    let clientUserId = "";

    let orgAlphaId = "";
    let orgBetaId = "";
    let taskAlphaId = "";
    let docInternalId = "";
    let docSharedId = "";
    let grantAlphaId = "";
    let timeEntryId = "";
    let invoiceId = "";
    let payoutId = "";

    beforeAll(async () => {
      serviceClient = createClient(SUPABASE_URL!, SERVICE_ROLE_KEY!, {
        auth: { persistSession: false, autoRefreshToken: false },
      });

      const createTestUser = async (
        tag: string,
        role: "admin" | "staff" | "contractor" | "client",
        fullName: string,
        withMfa: boolean
      ) => {
        const email = `p5-${tag}-${runId}@tolione-test.example.org`;
        const { data: userRes, error: userErr } = await serviceClient.auth.admin.createUser({
          email,
          password,
          email_confirm: true,
        });
        if (userErr || !userRes.user) {
          throw new Error(`Failed creating ${role}: ${userErr?.message}`);
        }
        createdUserIds.push(userRes.user.id);

        const { error: profErr } = await serviceClient.from("profiles").insert({
          id: userRes.user.id,
          email,
          full_name: fullName,
          role,
          timezone: "Africa/Nairobi",
          is_active: true,
        });
        if (profErr) throw new Error(`Failed inserting profile: ${profErr.message}`);

        const client = createStatelessAnonClient();
        const { error: signInErr } = await client.auth.signInWithPassword({ email, password });
        if (signInErr) throw new Error(`Sign-in failed for ${role}: ${signInErr.message}`);
        if (withMfa) await enrollAndVerifyTotp(client);

        return { userId: userRes.user.id, client };
      };

      const [adminRes, staffRes, ctrRes, cliRes] = await Promise.all([
        createTestUser("admin", "admin", "Phase5 Owner", true),
        createTestUser("staff", "staff", "Phase5 Staff", true),
        createTestUser("ctr", "contractor", "Phase5 Contractor", false),
        createTestUser("cli", "client", "Phase5 Client", false),
      ]);
      adminId = adminRes.userId;
      adminClient = adminRes.client;

      staffId = staffRes.userId;
      staffClient = staffRes.client;

      contractorId = ctrRes.userId;
      contractorClient = ctrRes.client;

      clientUserId = cliRes.userId;
      clientUserClient = cliRes.client;

      const { data: contractorRow, error: ctrErr } = await serviceClient
        .from("contractors")
        .insert({
          profile_id: contractorId,
          primary_track: "grants",
          skills: ["Grant Drafting", "Budgeting"],
          availability: "25 hrs/week",
          agreement_signed: true,
          confidentiality_signed: true,
          status: "active",
        })
        .select("id")
        .single();
      if (ctrErr || !contractorRow) throw new Error(`Contractor setup failed: ${ctrErr?.message}`);

      // Admin-only hourly rate: $50.00/hr USD
      await serviceClient.from("contractor_admin_records").insert({
        contractor_id: contractorRow.id,
        hourly_rate_minor: 5000,
        currency_code: "USD",
        internal_notes: "Senior grant specialist",
      });

      const [{ data: orgAlpha }, { data: orgBeta }] = await Promise.all([
        serviceClient
          .from("organisations")
          .insert({
            name: `Phase5 Alpha Nonprofit ${runId}`,
            country: "Kenya",
            timezone: "Africa/Nairobi",
            services: ["grants", "books"],
            status: "active",
          })
          .select("id")
          .single(),
        serviceClient
          .from("organisations")
          .insert({
            name: `Phase5 Beta Unassigned ${runId}`,
            country: "Canada",
            timezone: "America/Toronto",
            services: ["grants"],
            status: "active",
          })
          .select("id")
          .single(),
      ]);

      orgAlphaId = String(orgAlpha!.id);
      orgBetaId = String(orgBeta!.id);
      createdOrgIds.push(orgAlphaId, orgBetaId);

      await serviceClient.from("assignments").insert([
        {
          profile_id: staffId,
          organisation_id: orgAlphaId,
          assignment_role: "staff",
          is_active: true,
        },
        {
          profile_id: contractorId,
          organisation_id: orgAlphaId,
          assignment_role: "contractor",
          is_active: true,
        },
      ]);

      await serviceClient.from("memberships").insert({
        profile_id: clientUserId,
        organisation_id: orgAlphaId,
        membership_role: "member",
        is_active: true,
      });

      // Seed task + internal/shared vault docs for Alpha
      const eng = await createEngagementRecord({
        supabase: staffClient,
        actor: { id: staffId, role: "staff" },
        input: {
          organisationId: orgAlphaId,
          title: `Grant Cycle ${runId}`,
          servicePillar: "grants",
          engagementModel: "project",
          status: "active",
          notes: "",
        },
        ipAddress: "127.0.0.1",
      });

      const task = await createTaskRecord({
        supabase: staffClient,
        actor: { id: staffId, role: "staff" },
        input: {
          organisationId: orgAlphaId,
          engagementId: eng.engagement.id,
          title: "Draft community grant budget",
          description: "",
          assigneeId: contractorId,
          status: "in_progress",
          visibility: "internal",
        },
        origin: "https://tolione.test",
        ipAddress: "127.0.0.1",
      });
      taskAlphaId = task.id;

      const internalUpload = await uploadDocumentToVault({
        supabase: adminClient,
        actor: { id: adminId, role: "admin" },
        organisationId: orgAlphaId,
        folderPath: "/internal",
        title: "Board Risk Confidential Memo",
        visibility: "admin_only",
        versionNotes: "Secret admin check",
        fileName: "secret-risk.txt",
        mimeType: "text/plain",
        fileBuffer: Buffer.from("Confidential executive memo"),
        origin: "https://tolione.test",
        ipAddress: "127.0.0.1",
      });
      docInternalId = internalUpload.id;
      uploadedStoragePaths.push(internalUpload.storage_path);

      const sharedUpload = await uploadDocumentToVault({
        supabase: adminClient,
        actor: { id: adminId, role: "admin" },
        organisationId: orgAlphaId,
        folderPath: "/grants",
        title: "FY25 Audited Program Outcomes",
        visibility: "client_shared",
        versionNotes: "Public grant evidence",
        fileName: "outcomes.txt",
        mimeType: "text/plain",
        fileBuffer: Buffer.from("Served 420 households cleanly"),
        origin: "https://tolione.test",
        ipAddress: "127.0.0.1",
      });
      docSharedId = sharedUpload.id;
      uploadedStoragePaths.push(sharedUpload.storage_path);
    }, 60_000);

    afterAll(async () => {
      if (uploadedStoragePaths.length > 0) {
        await serviceClient.storage.from(CLIENT_DOCUMENTS_BUCKET).remove(uploadedStoragePaths);
      }
      if (createdOrgIds.length > 0) {
        await serviceClient
          .from("payouts")
          .delete()
          .in("contractor_profile_id", createdUserIds);
        await serviceClient.from("organisations").delete().in("id", createdOrgIds);
      }
      for (const uid of createdUserIds) {
        await serviceClient.auth.admin.deleteUser(uid);
      }
    }, 60_000);

    it("manages grants across stages, links same-org evidence, and hides restricted doc metadata from clients", async () => {
      const grant = await createGrantRecord({
        supabase: staffClient,
        actor: { id: staffId, role: "staff" },
        input: {
          organisationId: orgAlphaId,
          funderName: "East Africa Foundation",
          opportunityTitle: `Education Expansion ${runId}`,
          amountMinor: 2500000, // $25,000.00
          currencyCode: "USD",
          deadlineAt: "2027-02-15T17:00:00.000Z",
          nextReportAt: "2027-08-15T17:00:00.000Z",
          stage: "eligibility",
          leadWriterId: staffId,
          programNotes: "Verify matching funds early",
          submissionReference: "",
        },
        origin: "https://tolione.test",
        ipAddress: "127.0.0.1",
      });
      grantAlphaId = grant.id;

      // Staff cannot create grants on unassigned Beta org
      await expect(
        createGrantRecord({
          supabase: staffClient,
          actor: { id: staffId, role: "staff" },
          input: {
            organisationId: orgBetaId,
            funderName: "Beta Funder",
            opportunityTitle: "Blocked Grant",
            amountMinor: 1000,
            currencyCode: "CAD",
            stage: "research",
            programNotes: "",
            submissionReference: "",
          },
          origin: "https://tolione.test",
          ipAddress: "127.0.0.1",
        })
      ).rejects.toThrow();

      // Admin links both an admin_only doc and a client_shared doc to grant evidence
      await createGrantEvidenceRecord({
        supabase: adminClient,
        actor: { id: adminId, role: "admin" },
        grantId: grantAlphaId,
        input: {
          claimText: "Internal legal risk note",
          sourceReference: "Legal memo section 1",
          documentId: docInternalId,
        },
        ipAddress: "127.0.0.1",
      });

      await createGrantEvidenceRecord({
        supabase: adminClient,
        actor: { id: adminId, role: "admin" },
        grantId: grantAlphaId,
        input: {
          claimText: "420 households served cleanly in FY25",
          sourceReference: "Audited Outcomes Report p.3",
          documentId: docSharedId,
        },
        ipAddress: "127.0.0.1",
      });

      const updated = await updateGrantRecord({
        supabase: staffClient,
        actor: { id: staffId, role: "staff" },
        grantId: grantAlphaId,
        input: { stage: "awarded" },
        origin: "https://tolione.test",
        ipAddress: "127.0.0.1",
      });
      expect(updated.stage).toBe("awarded");
      expect(updated.decision_at).toBeTruthy();

      // Client reads grant workspace: sees shared document title/accessibility, but NEVER admin_only title
      const clientWorkspace = await getPortalGrantsWorkspace(clientUserClient, "client");
      const alphaGrant = clientWorkspace.grants.find((g) => g.id === grantAlphaId);
      expect(alphaGrant).toBeDefined();
      const internalEv = alphaGrant!.evidence.find(
        (ev) => ev.claim_text === "Internal legal risk note"
      );
      const sharedEv = alphaGrant!.evidence.find(
        (ev) => ev.claim_text === "420 households served cleanly in FY25"
      );
      expect(internalEv?.document_accessible).toBe(false);
      expect(internalEv?.document_title).toBeNull();
      expect(sharedEv?.document_accessible).toBe(true);
      expect(sharedEv?.document_title).toBe("FY25 Audited Program Outcomes");
    }, 30_000);

    it("runs contractor time log -> submit -> Staff approval & CSV export without rate leakage", async () => {
      // Contractor logs 90 mins draft, submits, and Staff approves
      const created = await createTimeEntryRecord({
        supabase: contractorClient,
        actor: { id: contractorId, role: "contractor" },
        input: {
          organisationId: orgAlphaId,
          taskId: taskAlphaId,
          workDate: "2026-12-05",
          durationMinutes: 90,
          notes: "Drafted budget lines and reconciled equipment quotes",
          status: "draft",
        },
        origin: "https://tolione.test",
        ipAddress: "127.0.0.1",
      });
      timeEntryId = created.id;

      // Contractor submits draft
      const submitted = await updateTimeEntryRecord({
        supabase: contractorClient,
        actor: { id: contractorId, role: "contractor" },
        timeEntryId,
        input: { status: "submitted" },
        origin: "https://tolione.test",
        ipAddress: "127.0.0.1",
      });
      expect("status" in submitted && submitted.status).toBe("submitted");

      // Contractor cannot self-approve
      await expect(
        updateTimeEntryRecord({
          supabase: contractorClient,
          actor: { id: contractorId, role: "contractor" },
          timeEntryId,
          input: { status: "approved" },
          origin: "https://tolione.test",
          ipAddress: "127.0.0.1",
        })
      ).rejects.toThrow();

      // Staff approves contractor submission on assigned org Alpha
      const approved = await updateTimeEntryRecord({
        supabase: staffClient,
        actor: { id: staffId, role: "staff" },
        timeEntryId,
        input: { status: "approved", reviewNotes: "Clear budget documentation." },
        origin: "https://tolione.test",
        ipAddress: "127.0.0.1",
      });
      expect("status" in approved && approved.status).toBe("approved");

      // Client has zero visibility on time_entries
      await expect(
        exportTimeEntriesCsv({
          supabase: clientUserClient,
          actor: { id: clientUserId, role: "client" },
          filters: {},
          ipAddress: "127.0.0.1",
        })
      ).rejects.toThrow();

      const csv = await exportTimeEntriesCsv({
        supabase: contractorClient,
        actor: { id: contractorId, role: "contractor" },
        filters: {},
        ipAddress: "127.0.0.1",
      });
      expect(csv).toContain("1.50");
      expect(csv).not.toContain("5000"); // hourly rate never leaks
    }, 30_000);

    it("creates invoices, hides drafts from clients, prevents payout double-pay & frees hours on cancel", async () => {
      // Admin creates draft invoice first: 2.50 hrs * $100.00 = $250.00 USD
      const invRes = await createInvoiceRecord({
        supabase: adminClient,
        actor: { id: adminId, role: "admin" },
        input: {
          organisationId: orgAlphaId,
          invoiceNumber: `INV-${runId}-1`,
          currencyCode: "USD",
          status: "draft",
          dueAt: "2027-01-15T23:59:59.000Z",
          notes: "Net 15 EFT/wire",
          items: [
            {
              description: "Grant readiness & budget prep",
              quantityHundredths: 250,
              unitAmountMinor: 10000,
            },
          ],
        },
        origin: "https://tolione.test",
        ipAddress: "127.0.0.1",
      });
      invoiceId = invRes.invoice.id;
      expect(invRes.invoice.total_minor).toBe(25000);

      // Client does NOT see draft invoice; Staff sees zero invoices
      const [clientDraftView, staffInvRes] = await Promise.all([
        getPortalBillingWorkspace(clientUserClient, "client"),
        staffClient.from("invoices").select("id"),
      ]);
      expect(clientDraftView.invoices.some((i) => i.id === invoiceId)).toBe(false);
      expect(staffInvRes.data).toEqual([]);

      // Admin sends invoice -> Client sees & exports CSV
      await updateInvoiceRecord({
        supabase: adminClient,
        actor: { id: adminId, role: "admin" },
        invoiceId,
        input: { status: "sent" },
        origin: "https://tolione.test",
        ipAddress: "127.0.0.1",
      });

      const clientSentView = await getPortalBillingWorkspace(clientUserClient, "client");
      expect(clientSentView.invoices.some((i) => i.id === invoiceId)).toBe(true);

      const invCsv = await exportSingleInvoiceCsv({
        supabase: clientUserClient,
        actor: { id: clientUserId, role: "client" },
        invoiceId,
        ipAddress: "127.0.0.1",
      });
      expect(invCsv.csv).toContain(`INV-${runId}-1`);
      expect(invCsv.csv).toContain("$250.00");

      // Admin generates contractor payout from the 90-min approved time entry (90m * $50/hr = $75.00 = 7500)
      const payout = await createPayoutRecord({
        supabase: adminClient,
        actor: { id: adminId, role: "admin" },
        input: {
          contractorProfileId: contractorId,
          currencyCode: "USD",
          periodStart: "2026-12-01",
          periodEnd: "2026-12-31",
          status: "paid",
          referenceNote: "EFT-P5-CONFIRMED",
          timeEntryIds: [timeEntryId],
        },
        origin: "https://tolione.test",
        ipAddress: "127.0.0.1",
      });
      payoutId = payout.id;
      expect(payout.amount_minor).toBe(7500);

      // Attempting a second payout with same timeEntryId MUST fail (409)
      await expect(
        createPayoutRecord({
          supabase: adminClient,
          actor: { id: adminId, role: "admin" },
          input: {
            contractorProfileId: contractorId,
            currencyCode: "USD",
            status: "pending",
            referenceNote: "",
            timeEntryIds: [timeEntryId],
          },
          origin: "https://tolione.test",
          ipAddress: "127.0.0.1",
        })
      ).rejects.toThrow();

      // Contractor sees own payout status cleanly
      const contractorTimeView = await getPortalTimeWorkspace(
        contractorClient,
        "contractor",
        contractorId
      );
      expect(contractorTimeView.ownPayouts.some((p) => p.id === payoutId && p.status === "paid")).toBe(true);

      // Cancelling payout frees approved hours for future payout
      await updatePayoutRecord({
        supabase: adminClient,
        actor: { id: adminId, role: "admin" },
        payoutId,
        input: { status: "cancelled" },
        origin: "https://tolione.test",
        ipAddress: "127.0.0.1",
      });

      const { data: freedRow } = await serviceClient
        .from("time_entries")
        .select("payout_id")
        .eq("id", timeEntryId)
        .single();
      expect(freedRow?.payout_id).toBeNull();
    }, 30_000);

    it("produces role-scoped reports & sanitized CSV exports while blocking contractors/clients", async () => {
      await expect(
        generateReportsWorkspaceData(contractorClient, {
          id: contractorId,
          role: "contractor",
        })
      ).rejects.toThrow();

      const staffReport = await generateReportsWorkspaceData(
        staffClient,
        { id: staffId, role: "staff" },
        {}
      );
      // Staff sees Alpha metrics, never Beta unassigned metrics
      expect(
        staffReport.deadlines.byOrganisation.some((o) => o.organisation_id === orgAlphaId)
      ).toBe(true);
      expect(
        staffReport.deadlines.byOrganisation.some((o) => o.organisation_id === orgBetaId)
      ).toBe(false);
      expect(staffReport.hours.totals.approvedMinutes).toBeGreaterThanOrEqual(90);
      expect(staffReport.grants.awardedCount).toBeGreaterThanOrEqual(1);

      const grantReportCsv = await exportReportCsv({
        supabase: adminClient,
        actor: { id: adminId, role: "admin" },
        reportType: "grants",
        filters: { organisationId: orgAlphaId },
        ipAddress: "127.0.0.1",
      });
      expect(grantReportCsv).toContain("East Africa Foundation");
    }, 30_000);
  }
);
