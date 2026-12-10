import { createHmac, randomBytes, randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { expect, test, type Page } from "@playwright/test";

function loadEnvLocal(): Record<string, string> {
  const envPath = path.resolve(process.cwd(), ".env.local");
  const result: Record<string, string> = {};
  if (!fs.existsSync(envPath)) return result;

  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIdx = trimmed.indexOf("=");
    if (eqIdx <= 0) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    let val = trimmed.slice(eqIdx + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    result[key] = val;
  }
  return result;
}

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

async function assertCleanA11yAndLayout(page: Page) {
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  const hasOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth
  );
  expect(hasOverflow).toBe(false);

  const axeResults = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(axeResults.violations).toEqual([]);
}

async function signInAdminWithFreshTotp(
  page: Page,
  email: string,
  password: string
): Promise<void> {
  await page.goto("/portal/login", { waitUntil: "networkidle" });
  await page.getByLabel(/work email/i).fill(email);
  await page.getByLabel(/password/i).fill(password);
  await page.getByRole("button", { name: /^sign in$/i }).click();

  await expect(page).toHaveURL(/\/portal\/mfa/);
  const secretCode = page.locator("code").first();
  await expect(secretCode).toBeVisible({ timeout: 15000 });
  const rawSecret = (await secretCode.textContent())?.trim() ?? "";

  const totp = generateTotpCode(rawSecret);
  await page.getByLabel(/6-digit verification code/i).fill(totp);
  await page.getByRole("button", { name: /verify & enter portal/i }).click();
  await expect(page).toHaveURL(/\/portal$/, { timeout: 15000 });
}

const VIEWPORTS = [
  { name: "mobile-375", width: 375, height: 812 },
  { name: "tablet-768", width: 768, height: 1024 },
  { name: "desktop-1440", width: 1440, height: 900 },
] as const;

test.describe("Phase 6 Hardening, Admin Settings CMS & Governance DSAR", () => {
  test.describe.configure({ mode: "serial" });

  const runId = randomUUID().slice(0, 8);
  const screenshotDir = path.resolve(
    process.cwd(),
    "test-results",
    "phase6-screenshots"
  );

  let serviceClient: SupabaseClient | null = null;
  let adminUserId = "";
  let responsiveAdminUserId = "";
  let adminEmail = "";
  let adminPassword = "";
  let responsiveAdminEmail = "";
  let responsiveAdminPassword = "";
  let leadId = "";
  let leadEmail = "";
  let invitedStaffEmail = "";
  let createdPostSlug = "";

  test.beforeAll(async () => {
    fs.mkdirSync(screenshotDir, { recursive: true });
    const localEnv = loadEnvLocal();
    const url =
      process.env.NEXT_PUBLIC_SUPABASE_URL ||
      localEnv.NEXT_PUBLIC_SUPABASE_URL ||
      localEnv.SUPABASE_URL;
    const serviceKey =
      process.env.SUPABASE_SERVICE_ROLE_KEY || localEnv.SUPABASE_SERVICE_ROLE_KEY;

    if (!url || !serviceKey) {
      throw new Error("Missing Supabase env vars for Phase 6 Playwright suite.");
    }

    serviceClient = createClient(url, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const provision = async (tag: string, fullName: string) => {
      const email = `p6e2e-${tag}-${runId}@tolione-test.invalid`;
      const password = `TGS!${randomBytes(16).toString("hex")}a1`;
      const res = await serviceClient!.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
      });
      if (res.error || !res.data.user) {
        throw new Error(`Failed creating E2E user: ${res.error?.message}`);
      }
      await serviceClient!.from("profiles").insert({
        id: res.data.user.id,
        email,
        full_name: fullName,
        role: "admin",
        timezone: "UTC",
        is_active: true,
      });
      return { userId: res.data.user.id, email, password };
    };

    const a1 = await provision("admin", "Fictional Phase6 Admin");
    adminUserId = a1.userId;
    adminEmail = a1.email;
    adminPassword = a1.password;

    const a2 = await provision("resp", "Fictional Phase6 Responsive");
    responsiveAdminUserId = a2.userId;
    responsiveAdminEmail = a2.email;
    responsiveAdminPassword = a2.password;

    leadEmail = `p6e2e-dsar-${runId}@tolione-test.invalid`;
    const { data: leadRow } = await serviceClient
      .from("leads")
      .insert({
        organisation_name: `Fictional Phase6 DSAR NGO ${runId}`,
        contact_name: `Jordan Erasure ${runId}`,
        email: leadEmail,
        phone: "+254700000999",
        country: "Kenya",
        organisation_type: "Nonprofit",
        services_interested: ["grants"],
        message: "Phase 6 E2E privacy test enquiry.",
        stage: "new",
        source: "playwright_p6",
      })
      .select("id")
      .single();
    leadId = leadRow!.id;
  });

  test.afterAll(async () => {
    if (!serviceClient) return;

    if (createdPostSlug) {
      await serviceClient.from("posts").delete().eq("slug", createdPostSlug);
    }
    if (leadId) {
      await serviceClient.from("leads").delete().eq("id", leadId);
    }
    if (invitedStaffEmail) {
      const { data: invitedProfile } = await serviceClient
        .from("profiles")
        .select("id")
        .ilike("email", invitedStaffEmail)
        .maybeSingle();
      if (invitedProfile?.id) {
        await serviceClient.auth.admin.deleteUser(invitedProfile.id);
      }
    }
    for (const uId of [adminUserId, responsiveAdminUserId]) {
      if (uId) await serviceClient.auth.admin.deleteUser(uId);
    }
  });

  test("serves hardened security headers & robots exclusions on public endpoints", async ({
    request,
  }) => {
    const homeRes = await request.get("/");
    expect(homeRes.status()).toBe(200);
    const headers = homeRes.headers();
    expect(headers["x-frame-options"]).toBe("DENY");
    expect(headers["x-content-type-options"]).toBe("nosniff");
    expect(headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
    expect(headers["content-security-policy"]).toContain("frame-ancestors 'none'");

    const robotsRes = await request.get("/robots.txt");
    expect(robotsRes.status()).toBe(200);
    const robotsText = await robotsRes.text();
    expect(robotsText).toContain("/portal/");
    expect(robotsText).toContain("/auth/");
    expect(robotsText).toContain("/api/");
  });

  test("Admin Settings invites staff, publishes live Resources post, and executes DSAR privacy actions", async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await signInAdminWithFreshTotp(page, adminEmail, adminPassword);

    // 1. Navigate to Settings via portal nav
    await page.getByRole("link", { name: /^settings$/i }).click();
    await expect(page).toHaveURL(/\/portal\/settings$/);
    await expect(
      page.getByRole("heading", { name: /portal settings & website cms/i })
    ).toBeVisible();

    // 2. Invite Staff member
    invitedStaffEmail = `p6e2e-staff-${runId}@tolione-test.invalid`;
    await page.getByLabel(/full name/i).fill(`Fictional Staff ${runId}`);
    await page.getByLabel(/work email/i).fill(invitedStaffEmail);
    await page.getByLabel(/^role$/i).selectOption("staff");
    await page.getByRole("button", { name: /send portal invite/i }).click();

    await expect(page.getByText(/team invite ready/i)).toBeVisible({ timeout: 15000 });
    await expect(
      page.getByRole("region", { name: /portal users directory/i }).getByText(invitedStaffEmail)
    ).toBeVisible();

    // 3. Switch to Resources CMS tab and publish a new guide
    createdPostSlug = `p6-e2e-reserve-guide-${runId}`;
    const postTitle = `Phase 6 E2E Reserve Guide ${runId}`;
    await page.getByRole("tab", { name: /resources & blog cms/i }).click();
    await page.getByLabel(/^title$/i).fill(postTitle);
    await page.getByLabel(/url slug/i).fill(createdPostSlug);
    await page
      .getByLabel(/short summary/i)
      .fill("Automated E2E verification guide demonstrating live public CMS sync.");
    await page.getByLabel(/^category$/i).selectOption("Governance");
    await page.getByLabel(/format type/i).selectOption("Guide");
    await page
      .getByLabel(/body sections/i)
      .fill("## Cash Reserve Checklist\nKeep operating reserves transparent.\n\n- Monthly review");
    await page.getByRole("button", { name: /publish resource/i }).click();

    await expect(page.getByText(new RegExp(`published.*${runId}`, "i"))).toBeVisible({
      timeout: 15000,
    });
    await expect(page.getByText(`/resources/${createdPostSlug}`)).toBeVisible();

    // 4. Verify live public sync on /resources and /resources/[slug]
    await page.goto("/resources", { waitUntil: "networkidle" });
    await expect(page.getByText(postTitle)).toBeVisible({ timeout: 15000 });

    await page.goto(`/resources/${createdPostSlug}`, { waitUntil: "networkidle" });
    await expect(page.getByRole("heading", { name: postTitle })).toBeVisible();
    await expect(page.getByText("Cash Reserve Checklist")).toBeVisible();
    await assertCleanA11yAndLayout(page);

    // 5. Navigate to Governance & test DSAR export + Lead PII Erasure
    await page.goto("/portal/governance", { waitUntil: "networkidle" });
    await expect(
      page.getByRole("heading", { name: /internal governance & audit trail/i })
    ).toBeVisible();

    await page.getByLabel(/subject email/i).fill(leadEmail);
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("button", { name: /download dsar bundle/i }).click(),
    ]);
    expect(download.suggestedFilename()).toContain("tolione-privacy-export-");
    const downloadPath = await download.path();
    expect(downloadPath).toBeTruthy();
    const jsonContent = fs.readFileSync(downloadPath!, "utf8");
    expect(jsonContent).toContain(leadEmail);

    await page.getByLabel(/submission type/i).selectOption("lead");
    await page.getByLabel(/record to redact/i).selectOption(leadId);
    await page
      .getByLabel(/audit justification/i)
      .fill(`Playwright E2E DSAR test ${runId}`);
    await page.getByRole("button", { name: /erase submission pii/i }).click();
    await page.getByRole("button", { name: /confirm permanent redaction/i }).click();

    await expect(page.getByText(/erased pii on lead enquiry/i)).toBeVisible({
      timeout: 15000,
    });
  });

  test("passes WCAG 2.2 AA and zero horizontal overflow on Settings & Governance across 375/768/1440", async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await signInAdminWithFreshTotp(page, responsiveAdminEmail, responsiveAdminPassword);

    for (const vp of VIEWPORTS) {
      await page.setViewportSize({ width: vp.width, height: vp.height });

      await page.goto("/portal/settings", { waitUntil: "networkidle" });
      await assertCleanA11yAndLayout(page);
      await page.screenshot({
        path: path.join(screenshotDir, `settings-users-${vp.name}.png`),
        fullPage: false,
      });

      await page.getByRole("tab", { name: /resources & blog cms/i }).click();
      await assertCleanA11yAndLayout(page);
      await page.screenshot({
        path: path.join(screenshotDir, `settings-cms-${vp.name}.png`),
        fullPage: false,
      });

      await page.goto("/portal/governance", { waitUntil: "networkidle" });
      await assertCleanA11yAndLayout(page);
      await page.screenshot({
        path: path.join(screenshotDir, `governance-dsar-${vp.name}.png`),
        fullPage: false,
      });
    }

    await page.getByRole("button", { name: /sign out/i }).click();
    await expect(page).toHaveURL(/\/portal\/login\?reason=signed_out/);
  });
});
