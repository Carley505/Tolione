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
): Promise<string> {
  await page.goto("/portal/login", { waitUntil: "networkidle" });
  await page.getByLabel(/work email/i).fill(email);
  await page.getByLabel(/password/i).fill(password);
  await page.getByRole("button", { name: /^sign in$/i }).click();

  await expect(page).toHaveURL(/\/portal\/mfa/);
  const secretCode = page.locator("code").first();
  await expect(secretCode).toBeVisible({ timeout: 15000 });
  const rawSecret = (await secretCode.textContent())?.trim() ?? "";
  expect(rawSecret.length).toBeGreaterThanOrEqual(16);

  const totp = generateTotpCode(rawSecret);
  await page.getByLabel(/6-digit verification code/i).fill(totp);
  await page.getByRole("button", { name: /verify & enter portal/i }).click();
  await expect(page).toHaveURL(/\/portal$/, { timeout: 15000 });
  return rawSecret;
}

const VIEWPORTS = [
  { name: "mobile-375", width: 375, height: 812 },
  { name: "tablet-768", width: 768, height: 1024 },
  { name: "desktop-1440", width: 1440, height: 900 },
] as const;

test.describe("Phase 3 Portal Interactive Modules & Role Workflows", () => {
  test.describe.configure({ mode: "serial" });

  const runId = randomUUID().slice(0, 8);
  const clientOrgId = randomUUID();
  const leadId = randomUUID();
  const applicationId = randomUUID();

  let serviceClient: SupabaseClient | null = null;
  let adminEmail = "";
  let adminPassword = "";
  let responsiveAdminEmail = "";
  let responsiveAdminPassword = "";
  let clientEmail = "";
  let clientPassword = "";
  let adminUserId = "";
  let responsiveAdminUserId = "";
  let clientUserId = "";

  test.beforeAll(async () => {
    const localEnv = loadEnvLocal();
    const url =
      process.env.NEXT_PUBLIC_SUPABASE_URL ||
      localEnv.NEXT_PUBLIC_SUPABASE_URL ||
      localEnv.SUPABASE_URL;
    const serviceKey =
      process.env.SUPABASE_SERVICE_ROLE_KEY || localEnv.SUPABASE_SERVICE_ROLE_KEY;

    if (!url || !serviceKey) {
      throw new Error("Missing Supabase env vars for Phase 3 Playwright suite.");
    }

    serviceClient = createClient(url, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    await serviceClient.from("organisations").insert({
      id: clientOrgId,
      name: `Fictional Client Org Alpha ${runId}`,
      country: "Canada",
      timezone: "America/Toronto",
      services: ["books"],
      status: "onboarding",
    });

    await serviceClient.from("organisation_admin_notes").insert({
      organisation_id: clientOrgId,
      internal_notes: `SECRET INTERNAL CLIENT NOTE ${runId}`,
    });

    adminEmail = `p3e2e-admin-${runId}@tolione-test.invalid`;
    adminPassword = `TGS!${randomBytes(16).toString("hex")}a1`;
    const adminRes = await serviceClient.auth.admin.createUser({
      email: adminEmail,
      password: adminPassword,
      email_confirm: true,
    });
    if (adminRes.error || !adminRes.data.user) {
      throw new Error(`Failed creating E2E Admin: ${adminRes.error?.message}`);
    }
    adminUserId = adminRes.data.user.id;
    await serviceClient.from("profiles").insert({
      id: adminUserId,
      email: adminEmail,
      full_name: "Fictional Phase3 Admin",
      role: "admin",
      timezone: "UTC",
      is_active: true,
    });

    responsiveAdminEmail = `p3e2e-admin-resp-${runId}@tolione-test.invalid`;
    responsiveAdminPassword = `TGS!${randomBytes(16).toString("hex")}c3`;
    const respAdminRes = await serviceClient.auth.admin.createUser({
      email: responsiveAdminEmail,
      password: responsiveAdminPassword,
      email_confirm: true,
    });
    if (respAdminRes.error || !respAdminRes.data.user) {
      throw new Error(
        `Failed creating E2E Responsive Admin: ${respAdminRes.error?.message}`
      );
    }
    responsiveAdminUserId = respAdminRes.data.user.id;
    await serviceClient.from("profiles").insert({
      id: responsiveAdminUserId,
      email: responsiveAdminEmail,
      full_name: "Fictional Responsive Admin",
      role: "admin",
      timezone: "UTC",
      is_active: true,
    });

    clientEmail = `p3e2e-client-${runId}@tolione-test.invalid`;
    clientPassword = `TGS!${randomBytes(16).toString("hex")}b2`;
    const clientRes = await serviceClient.auth.admin.createUser({
      email: clientEmail,
      password: clientPassword,
      email_confirm: true,
    });
    if (clientRes.error || !clientRes.data.user) {
      throw new Error(`Failed creating E2E Client: ${clientRes.error?.message}`);
    }
    clientUserId = clientRes.data.user.id;
    await serviceClient.from("profiles").insert({
      id: clientUserId,
      email: clientEmail,
      full_name: "Fictional Phase3 Client",
      role: "client",
      timezone: "America/Toronto",
      is_active: true,
    });
    await serviceClient.from("memberships").insert({
      profile_id: clientUserId,
      organisation_id: clientOrgId,
      is_active: true,
    });

    await serviceClient.from("leads").insert({
      id: leadId,
      organisation_name: `Fictional Greenvale Nonprofit ${runId}`,
      contact_name: "Elena Fictional Lead",
      email: `p3e2e-converted-${runId}@tolione-test.invalid`,
      phone: "+1-416-555-0190",
      country: "Canada",
      timezone: "America/Toronto",
      organisation_type: "Charity",
      services_interested: ["books", "grants"],
      message: "Looking for monthly accounting reconciliation and grant calendar tracking.",
      stage: "new",
      source: "website",
    });

    await serviceClient.from("contractor_applications").insert({
      id: applicationId,
      full_name: `Fictional Career Applicant ${runId}`,
      email: `p3e2e-contractor-${runId}@tolione-test.invalid`,
      phone: "+254-711-555-018",
      country: "Kenya",
      timezone: "Africa/Nairobi",
      primary_track: "grants",
      years_experience: "5 years",
      skills: ["Grant research", "Donor reporting"],
      availability: "20 hrs/week",
      portfolio_url: "https://example.org/work",
      cover_note: "Five years supporting East Africa nonprofit grant proposals.",
      status: "submitted",
    });
  });

  test.afterAll(async () => {
    if (!serviceClient) return;

    await serviceClient.from("leads").delete().eq("id", leadId);
    await serviceClient.from("contractor_applications").delete().eq("id", applicationId);

    // Clean up any dynamically created contractors or organisations carrying this runId
    const { data: matchingOrgs } = await serviceClient
      .from("organisations")
      .select("id")
      .ilike("name", `%${runId}%`);
    for (const org of matchingOrgs ?? []) {
      await serviceClient.from("organisations").delete().eq("id", org.id);
    }

    const { data: matchingUsers } = await serviceClient
      .from("profiles")
      .select("id")
      .ilike("email", `%${runId}@tolione-test.invalid`);
    const idsToDelete = new Set<string>([
      ...(adminUserId ? [adminUserId] : []),
      ...(responsiveAdminUserId ? [responsiveAdminUserId] : []),
      ...(clientUserId ? [clientUserId] : []),
      ...(matchingUsers ?? []).map((u) => String(u.id)),
    ]);

    for (const uId of idsToDelete) {
      await serviceClient.from("contractors").delete().eq("profile_id", uId);
      await serviceClient.auth.admin.deleteUser(uId);
    }
  });

  test("restricts Client Member to own read-only organisation and blocks Admin/Staff routes", async ({
    page,
  }) => {
    await page.goto("/portal/login", { waitUntil: "networkidle" });
    await page.getByLabel(/work email/i).fill(clientEmail);
    await page.getByLabel(/password/i).fill(clientPassword);
    await page.getByRole("button", { name: /^sign in$/i }).click();

    await expect(page).toHaveURL(/\/portal$/);

    // Role-based route redirects
    await page.goto("/portal/leads", { waitUntil: "networkidle" });
    await expect(page).toHaveURL(/\/portal$/);

    await page.goto("/portal/contractors", { waitUntil: "networkidle" });
    await expect(page).toHaveURL(/\/portal$/);

    await page.goto("/portal/clients", { waitUntil: "networkidle" });
    await expect(page).toHaveURL(/\/portal\/clients$/);
    await expect(
      page.getByRole("heading", { name: `Fictional Client Org Alpha ${runId}` })
    ).toBeVisible();
    await assertCleanA11yAndLayout(page);

    await page.getByRole("link", { name: /open organisation workspace/i }).click();
    await expect(page).toHaveURL(new RegExp(`/portal/clients/${clientOrgId}$`));
    await expect(page.getByText(`SECRET INTERNAL CLIENT NOTE ${runId}`)).toHaveCount(0);
    await expect(page.getByText(/internal delivery notes/i)).toHaveCount(0);
    await assertCleanA11yAndLayout(page);

    await page.getByRole("button", { name: /sign out/i }).click();
    await expect(page).toHaveURL(/\/portal\/login\?reason=signed_out/);
  });

  test("executes Admin Lead -> Client -> Contractor -> Offboard end-to-end flows with MFA AAL2", async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await signInAdminWithFreshTotp(page, adminEmail, adminPassword);

    // 1. Leads module: search + stage update + Convert to Client
    await page.goto("/portal/leads", { waitUntil: "networkidle" });
    await page.getByLabel("Search leads").fill(runId);
    await expect(
      page.getByRole("heading", { name: `Fictional Greenvale Nonprofit ${runId}` })
    ).toBeVisible();
    await assertCleanA11yAndLayout(page);

    await page
      .getByLabel(`Stage for Fictional Greenvale Nonprofit ${runId}`)
      .selectOption("proposal");
    await expect(page.getByText(/lead stage updated to proposal\./i)).toBeVisible();

    await page.getByRole("button", { name: /convert to client/i }).click();
    await expect(
      page.getByRole("heading", {
        name: new RegExp(`Convert Lead to Client: Fictional Greenvale Nonprofit ${runId}`),
      })
    ).toBeVisible();
    await page.getByRole("button", { name: /create client organisation/i }).click();

    await expect(page.getByText(/converted .* to a client organisation\./i)).toBeVisible({
      timeout: 15000,
    });
    await expect(page.getByRole("button", { name: /copy link/i })).toBeVisible();

    // 2. Client workspace: toggle onboarding checklist & save internal notes
    await page.getByRole("link", { name: /open client workspace/i }).click();
    await expect(page).toHaveURL(/\/portal\/clients\/[0-9a-f-]+$/);
    await expect(
      page.getByRole("heading", { name: `Fictional Greenvale Nonprofit ${runId}` })
    ).toBeVisible();

    const firstChecklistBox = page
      .getByRole("checkbox", { name: /sign engagement agreement/i })
      .first();
    await firstChecklistBox.click();
    await expect(page.getByText(/onboarding checklist updated/i)).toBeVisible();

    await page
      .getByLabel(/delivery & onboarding notes/i)
      .fill(`CONFIDENTIAL ADMIN TEST NOTE ${runId}`);
    await page.getByRole("button", { name: /save internal notes/i }).click();
    await expect(page.getByText(/internal delivery notes saved/i)).toBeVisible();
    await assertCleanA11yAndLayout(page);

    // 3. Contractors module: invite from Website Application -> manage rate/notes -> immediate offboard
    await page.goto("/portal/contractors", { waitUntil: "networkidle" });
    await assertCleanA11yAndLayout(page);

    await page.getByLabel("Search contractors or applications").fill(runId);
    await page.getByRole("tab", { name: /website applications/i }).click();
    await expect(
      page.getByRole("heading", { name: `Fictional Career Applicant ${runId}` })
    ).toBeVisible();

    await page.getByRole("button", { name: /invite & onboard/i }).click();
    await page.getByLabel(/initial hourly rate/i).fill("72.50");
    await page.getByRole("button", { name: /send portal invite/i }).click();

    await expect(
      page.getByText(new RegExp(`Contractor account and onboarding record created`, "i"))
    ).toBeVisible({ timeout: 15000 });
    await expect(page.getByRole("button", { name: /copy link/i })).toBeVisible();

    await page.getByLabel("Search contractors or applications").fill(runId);
    const manageContractorLink = page.getByRole("link", {
      name: /manage contractor record/i,
    });
    await expect(manageContractorLink).toBeVisible({ timeout: 15000 });
    await manageContractorLink.click();
    await expect(page).toHaveURL(/\/portal\/contractors\/[0-9a-f-]+$/);
    await assertCleanA11yAndLayout(page);

    await page.getByLabel(/hourly rate/i).fill("88.25");
    await page.getByLabel(/mentoring notes/i).fill(`Mentoring cadence note ${runId}`);
    await page.getByRole("button", { name: /save admin compensation & notes/i }).click();
    await expect(
      page.getByText(/admin-only hourly rate and internal mentoring\/performance notes saved/i)
    ).toBeVisible();

    await page.getByRole("button", { name: /offboard & revoke access/i }).click();
    await page.getByLabel(/audit reason/i).fill("E2E revocation verification");
    await page.getByRole("button", { name: /confirm immediate offboard/i }).click();
    await expect(page.getByText("Access Revoked", { exact: true })).toBeVisible({
      timeout: 15000,
    });

    await page.getByRole("button", { name: /sign out/i }).click();
    await expect(page).toHaveURL(/\/portal\/login\?reason=signed_out/);
  });

  test("verifies responsive layout and WCAG 2.2 AA across portal modules at 375px, 768px, and 1440px", async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await signInAdminWithFreshTotp(
      page,
      responsiveAdminEmail,
      responsiveAdminPassword
    );

    const screenshotDir = process.env.CAPTURE_PORTAL_SCREENSHOTS_DIR?.trim();
    const routes = [
      { url: "/portal/leads", shot: "portal-leads" },
      { url: "/portal/clients", shot: "portal-clients" },
      { url: "/portal/contractors", shot: "portal-contractors" },
      { url: "/portal/profile", shot: "portal-profile" },
    ] as const;

    for (const viewport of VIEWPORTS) {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      for (const route of routes) {
        await page.goto(route.url, { waitUntil: "networkidle" });
        await assertCleanA11yAndLayout(page);
        if (screenshotDir) {
          fs.mkdirSync(screenshotDir, { recursive: true });
          await page.screenshot({
            path: path.join(screenshotDir, `${route.shot}-${viewport.name}.png`),
            fullPage: true,
          });
        }
      }
    }

    await page.getByRole("button", { name: /sign out/i }).click();
    await expect(page).toHaveURL(/\/portal\/login\?reason=signed_out/);
  });
});
