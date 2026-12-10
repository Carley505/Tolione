import { createHmac, randomBytes, randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import nextConfig from "../../../next.config";
import robots from "@/app/robots";
import { uploadDocumentToVault } from "@/lib/portal/phase4-documents";
import {
  resolveInitialDocumentScanStatus,
  validateFileMagicBytes,
  validateUploadFile,
} from "@/lib/portal/phase4-storage";
import {
  exportSubjectPrivacyBundle,
  erasePublicSubmissionPii,
} from "@/lib/portal/phase6-privacy";
import {
  createPostRecord,
  inviteAdminOrStaffUser,
  listPortalUsersDirectory,
  updatePortalUserAccess,
  updatePostRecord,
} from "@/lib/portal/phase6-settings";
import { parseMarkdownToResourceSections } from "@/lib/resources";
import { checkDurableRateLimit } from "@/lib/spam";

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
    friendlyName: "Phase 6 Integration Test",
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

describe("Phase 6 Unit Security & CMS Parsers", () => {
  it("enforces defensive HTTP headers and blocks crawler access to /portal/ and /auth/", async () => {
    const headersFn = nextConfig.headers;
    expect(typeof headersFn).toBe("function");
    const headerRules = await headersFn!();
    const globalRule = headerRules.find((r) => r.source === "/(.*)");
    expect(globalRule).toBeDefined();

    const headerMap = new Map(globalRule!.headers.map((h) => [h.key, h.value]));
    expect(headerMap.get("X-Frame-Options")).toBe("DENY");
    expect(headerMap.get("X-Content-Type-Options")).toBe("nosniff");
    expect(headerMap.get("Referrer-Policy")).toBe("strict-origin-when-cross-origin");
    expect(headerMap.get("Strict-Transport-Security")).toContain("max-age=");
    expect(headerMap.get("Content-Security-Policy")).toContain("frame-ancestors 'none'");
    expect(headerMap.get("Content-Security-Policy")).not.toContain("upgrade-insecure-requests");

    const robotsRules = robots();
    const rule = Array.isArray(robotsRules.rules) ? robotsRules.rules[0] : robotsRules.rules;
    expect(rule?.disallow).toEqual(expect.arrayContaining(["/api/", "/portal/", "/auth/"]));
  });

  it("rejects executable binaries disguised as PDF, PNG, DOCX, or CSV uploads", () => {
    const peExecutable = Buffer.from([0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00, 0x00, 0x00]);
    const fakePdf = validateUploadFile({
      fileName: "grant-budget.pdf",
      mimeType: "application/pdf",
      byteSize: peExecutable.byteLength,
      fileBuffer: peExecutable,
    });
    expect(fakePdf.ok).toBe(false);

    const fakeCsv = validateUploadFile({
      fileName: "ledger.csv",
      mimeType: "text/csv",
      byteSize: peExecutable.byteLength,
      fileBuffer: peExecutable,
    });
    expect(fakeCsv.ok).toBe(false);

    const elfBytes = Buffer.from([0x7f, 0x45, 0x4c, 0x46, 0x02, 0x01, 0x01, 0x00]);
    expect(validateFileMagicBytes(elfBytes, "text/plain").ok).toBe(false);

    const realPdf = Buffer.from("%PDF-1.7\n1 0 obj\n<<>>\nendobj", "utf8");
    expect(
      validateUploadFile({
        fileName: "board-resolution.pdf",
        mimeType: "application/pdf",
        byteSize: realPdf.byteLength,
        fileBuffer: realPdf,
      }).ok
    ).toBe(true);

    const pngBytes = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
    expect(validateFileMagicBytes(pngBytes, "image/png").ok).toBe(true);

    const webpBytes = Buffer.from("RIFF\x24\x00\x00\x00WEBPVP8 ", "latin1");
    expect(validateFileMagicBytes(webpBytes, "image/webp").ok).toBe(true);
  });

  it("resolves scan status safely from MALWARE_SCAN_DEFAULT_STATUS and parses Markdown sections cleanly", () => {
    const prev = process.env.MALWARE_SCAN_DEFAULT_STATUS;
    try {
      process.env.MALWARE_SCAN_DEFAULT_STATUS = "pending_scan";
      expect(resolveInitialDocumentScanStatus()).toBe("pending_scan");
      process.env.MALWARE_SCAN_DEFAULT_STATUS = "clean";
      expect(resolveInitialDocumentScanStatus()).toBe("clean");
    } finally {
      if (prev === undefined) delete process.env.MALWARE_SCAN_DEFAULT_STATUS;
      else process.env.MALWARE_SCAN_DEFAULT_STATUS = prev;
    }

    const sections = parseMarkdownToResourceSections(
      "## Check Reserves\nMaintain 3 months operating reserve.\n\n- Verify cash balance\n- Confirm restricted grants",
      "Fallback"
    );
    expect(sections).toHaveLength(1);
    expect(sections[0]?.heading).toBe("Check Reserves");
    expect(sections[0]?.paragraphs).toEqual(["Maintain 3 months operating reserve."]);
    expect(sections[0]?.bullets).toEqual([
      "Verify cash balance",
      "Confirm restricted grants",
    ]);
  });

  it("blocks deactivating or demoting the last active administrator account", async () => {
    const mockQuery = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      is: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({
        data: { id: "admin-1", role: "admin", is_active: true },
        error: null,
      }),
    };

    const countQuery = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      is: vi.fn().mockImplementationOnce(() => countQuery).mockResolvedValue({ count: 1 }),
    };

    let call = 0;
    const mockSupabase = {
      from: vi.fn(() => {
        call += 1;
        return call === 1 ? mockQuery : countQuery;
      }),
    } as unknown as SupabaseClient;

    await expect(
      updatePortalUserAccess({
        supabase: mockSupabase,
        actor: { id: "admin-1", role: "admin" },
        targetUserId: "admin-1",
        input: { isActive: false },
        ipAddress: "127.0.0.1",
      })
    ).rejects.toThrow(/last active administrator/i);
  });
});

const canRunLiveDbTests = Boolean(SUPABASE_URL && PUBLISHABLE_KEY && SERVICE_ROLE_KEY);

describe.skipIf(!canRunLiveDbTests)(
  "Phase 6 Live Hardening, Settings CMS & Privacy Governance",
  () => {
    const runId = randomUUID().slice(0, 8);
    const password = `Tolione-P6-${randomBytes(8).toString("hex")}!`;

    let serviceClient: SupabaseClient;
    let adminClient: SupabaseClient;
    let staffClient: SupabaseClient;

    const createdUserIds: string[] = [];
    const createdOrgIds: string[] = [];
    const createdLeadIds: string[] = [];
    const createdPostIds: string[] = [];
    const rateKeysToCleanup: string[] = [];

    let adminId = "";
    let staffId = "";
    let orgId = "";

    beforeAll(async () => {
      serviceClient = createClient(SUPABASE_URL!, SERVICE_ROLE_KEY!, {
        auth: { persistSession: false, autoRefreshToken: false },
      });

      const provision = async (tag: string, role: "admin" | "staff", fullName: string) => {
        const email = `p6-${tag}-${runId}@tolione-test.invalid`;
        const { data, error } = await serviceClient.auth.admin.createUser({
          email,
          password,
          email_confirm: true,
        });
        if (error || !data.user) {
          throw new Error(`Failed provisioning ${role}: ${error?.message}`);
        }
        createdUserIds.push(data.user.id);
        await serviceClient.from("profiles").insert({
          id: data.user.id,
          email,
          full_name: fullName,
          role,
          timezone: "UTC",
          is_active: true,
        });
        return { id: data.user.id, email };
      };

      const adminUser = await provision("admin", "admin", `Fictional P6 Admin ${runId}`);
      adminId = adminUser.id;
      adminClient = createStatelessAnonClient();
      await adminClient.auth.signInWithPassword({ email: adminUser.email, password });
      await enrollAndVerifyTotp(adminClient);

      const staffUser = await provision("staff", "staff", `Fictional P6 Staff ${runId}`);
      staffId = staffUser.id;
      staffClient = createStatelessAnonClient();
      await staffClient.auth.signInWithPassword({ email: staffUser.email, password });
      await enrollAndVerifyTotp(staffClient);

      const { data: orgRow } = await serviceClient
        .from("organisations")
        .insert({
          name: `Fictional P6 Org ${runId}`,
          country: "Kenya",
          timezone: "Africa/Nairobi",
          services: ["books"],
          status: "active",
        })
        .select("id")
        .single();
      orgId = orgRow!.id;
      createdOrgIds.push(orgId);
    }, 30_000);

    afterAll(async () => {
      if (!serviceClient) return;
      for (const leadId of createdLeadIds) {
        await serviceClient.from("leads").delete().eq("id", leadId);
      }
      for (const postId of createdPostIds) {
        await serviceClient.from("posts").delete().eq("id", postId);
      }
      for (const key of rateKeysToCleanup) {
        await serviceClient.from("api_rate_limits").delete().eq("bucket_key", key);
      }
      for (const oId of createdOrgIds) {
        await serviceClient.from("organisations").delete().eq("id", oId);
      }
      for (const uId of createdUserIds) {
        await serviceClient.auth.admin.deleteUser(uId);
      }
    }, 30_000);

    it("enforces durable Postgres rate limiting and denies direct anon/staff access to api_rate_limits", async () => {
      const rateKey = `p6-rate-test-${runId}`;
      rateKeysToCleanup.push(rateKey);

      const first = await checkDurableRateLimit(rateKey, {
        maxRequests: 2,
        windowMs: 60_000,
      });
      const second = await checkDurableRateLimit(rateKey, {
        maxRequests: 2,
        windowMs: 60_000,
      });
      const third = await checkDurableRateLimit(rateKey, {
        maxRequests: 2,
        windowMs: 60_000,
      });

      expect(first.allowed).toBe(true);
      expect(second.allowed).toBe(true);
      expect(third.allowed).toBe(false);
      expect(third.retryAfterSeconds).toBeGreaterThan(0);

      const anonClient = createStatelessAnonClient();
      const { data: anonData, error: anonErr } = await anonClient
        .from("api_rate_limits")
        .select("*");
      expect(anonErr ?? anonData).toBeTruthy();
      expect(Array.isArray(anonData) ? anonData.length : 0).toBe(0);

      const { error: staffErr } = await staffClient
        .from("api_rate_limits")
        .select("*");
      expect(staffErr).not.toBeNull();
    }, 20_000);

    it("blocks uploading disguised PE executables to the live Document Vault", async () => {
      const fakePdfPayload = Buffer.from([0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00]);
      await expect(
        uploadDocumentToVault({
          supabase: adminClient,
          actor: { id: adminId, role: "admin" },
          organisationId: orgId,
          folderPath: "/Governance",
          title: `Disguised Payload ${runId}`,
          visibility: "staff_and_assigned",
          versionNotes: "Test",
          fileName: "malware.pdf",
          mimeType: "application/pdf",
          fileBuffer: fakePdfPayload,
          origin: "https://tolione.test",
          ipAddress: "127.0.0.1",
        })
      ).rejects.toThrow(/%PDF-/i);
    }, 20_000);

    it("restricts Settings team invites & user toggles to Admin", async () => {
      await expect(
        listPortalUsersDirectory(staffClient, { id: staffId, role: "staff" })
      ).rejects.toThrow(/administrator/i);

      await expect(
        inviteAdminOrStaffUser({
          actor: { id: staffId, role: "staff" },
          input: {
            email: `p6-blocked-${runId}@tolione-test.invalid`,
            fullName: "Blocked Invite",
            role: "staff",
            timezone: "UTC",
          },
          origin: "https://tolione.test",
          ipAddress: "127.0.0.1",
        })
      ).rejects.toThrow(/administrators/i);

      const invitedEmail = `p6-invited-staff-${runId}@tolione-test.invalid`;
      const inviteRes = await inviteAdminOrStaffUser({
        actor: { id: adminId, role: "admin" },
        input: {
          email: invitedEmail,
          fullName: `Fictional P6 Invited Staff ${runId}`,
          role: "staff",
          timezone: "Africa/Nairobi",
        },
        origin: "https://tolione.test",
        ipAddress: "127.0.0.1",
      });
      createdUserIds.push(inviteRes.userId);
      expect(inviteRes.inviteUrl).toContain("/auth/confirm");

      const directory = await listPortalUsersDirectory(adminClient, {
        id: adminId,
        role: "admin",
      });
      expect(directory.some((u) => u.id === inviteRes.userId && u.role === "staff")).toBe(true);

      const deactivated = await updatePortalUserAccess({
        supabase: adminClient,
        actor: { id: adminId, role: "admin" },
        targetUserId: inviteRes.userId,
        input: { isActive: false },
        ipAddress: "127.0.0.1",
      });
      expect(deactivated.is_active).toBe(false);
    }, 30_000);

    it("manages Resources CMS posts and syncs public anon visibility cleanly", async () => {
      const slug = `p6test-post-${runId}`;
      const draftPost = await createPostRecord({
        supabase: adminClient,
        actor: { id: adminId, role: "admin" },
        input: {
          slug,
          title: `Fictional P6 Grant Reserve Guide ${runId}`,
          summary: "Practical nonprofit operating reserve checklist written during verification.",
          category: "Governance",
          kind: "Guide",
          readingTime: "3 min read",
          guideDocumentNote: "",
          bodyMarkdown: "## Why Reserves Matter\nBuild a three-month operating buffer steadily.",
          published: false,
        },
        ipAddress: "127.0.0.1",
      });
      createdPostIds.push(draftPost.id);

      const anonClient = createStatelessAnonClient();
      const { data: anonDraft } = await anonClient
        .from("posts")
        .select("id")
        .eq("slug", slug)
        .maybeSingle();
      expect(anonDraft).toBeNull();

      await updatePostRecord({
        supabase: adminClient,
        actor: { id: adminId, role: "admin" },
        postId: draftPost.id,
        input: { published: true },
        ipAddress: "127.0.0.1",
      });

      const { data: anonPublished } = await anonClient
        .from("posts")
        .select("id, slug, published")
        .eq("slug", slug)
        .maybeSingle();
      expect(anonPublished?.published).toBe(true);
    }, 20_000);

    it("executes Admin DSAR JSON export and public submission PII erasure safely", async () => {
      const subjectEmail = `p6-dsar-${runId}@tolione-test.invalid`;
      const { data: leadRow } = await serviceClient
        .from("leads")
        .insert({
          organisation_name: `Fictional P6 DSAR Org ${runId}`,
          contact_name: "Sammy Erasure Subject",
          email: subjectEmail,
          phone: "+254700000123",
          country: "Kenya",
          organisation_type: "Nonprofit",
          services_interested: ["grants"],
          message: "Please review grant capacity for next quarter.",
          stage: "new",
          source: "vitest_p6",
        })
        .select("id")
        .single();
      createdLeadIds.push(leadRow!.id);

      await expect(
        exportSubjectPrivacyBundle({
          supabase: staffClient,
          actor: { id: staffId, role: "staff" },
          email: subjectEmail,
          ipAddress: "127.0.0.1",
        })
      ).rejects.toThrow(/administrators/i);

      const bundle = await exportSubjectPrivacyBundle({
        supabase: adminClient,
        actor: { id: adminId, role: "admin" },
        email: subjectEmail,
        organisationId: orgId,
        ipAddress: "127.0.0.1",
      });
      expect(Array.isArray(bundle.matchingLeads)).toBe(true);
      expect((bundle.matchingLeads as Array<{ email: string }>)[0]?.email).toBe(subjectEmail);

      const erased = await erasePublicSubmissionPii({
        supabase: adminClient,
        actor: { id: adminId, role: "admin" },
        input: {
          targetType: "lead",
          targetId: leadRow!.id,
          reason: "Automated Phase 6 DSAR erasure verification test.",
        },
        ipAddress: "127.0.0.1",
      });
      expect(erased.anonymizedAt).toBeTruthy();

      const { data: redactedRow } = await serviceClient
        .from("leads")
        .select("contact_name, email, phone, anonymized_at")
        .eq("id", leadRow!.id)
        .single();
      expect(redactedRow?.contact_name).toBe("[ERASED]");
      expect(redactedRow?.phone).toBeNull();
      expect(redactedRow?.anonymized_at).toBeTruthy();
    }, 20_000);
  }
);
