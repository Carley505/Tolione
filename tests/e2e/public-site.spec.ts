import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const VIEWPORTS = [
  { name: "mobile-375", width: 375, height: 812 },
  { name: "tablet-768", width: 768, height: 1024 },
  { name: "desktop-1440", width: 1440, height: 900 },
] as const;

const PUBLIC_ROUTES = [
  "/",
  "/services",
  "/who-we-serve",
  "/clients",
  "/about",
  "/careers",
  "/resources",
  "/resources/grant-readiness-before-you-write",
  "/resources/how-to-build-your-first-grant-budget",
  "/contact",
  "/privacy",
  "/terms",
] as const;

for (const viewport of VIEWPORTS) {
  test.describe(`Responsive & Accessibility (${viewport.name})`, () => {
    test.use({ viewport: { width: viewport.width, height: viewport.height } });

    for (const route of PUBLIC_ROUTES) {
      test(`renders ${route} cleanly without horizontal overflow or WCAG 2.2 AA violations`, async ({
        page,
      }) => {
        const consoleErrors: string[] = [];
        page.on("console", (msg) => {
          if (msg.type() === "error") {
            consoleErrors.push(msg.text());
          }
        });
        page.on("pageerror", (err) => {
          consoleErrors.push(err.message);
        });

        const response = await page.goto(route, { waitUntil: "networkidle" });
        expect(response?.status()).toBe(200);

        await expect(page.locator("h1")).toBeVisible();
        await expect(page.locator("main")).toBeVisible();
        await expect(page.locator("footer")).toBeVisible();

        const hasHorizontalOverflow = await page.evaluate(
          () =>
            document.documentElement.scrollWidth >
            document.documentElement.clientWidth
        );
        expect(hasHorizontalOverflow).toBe(false);

        const axeResults = await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
          .analyze();

        expect(axeResults.violations).toEqual([]);
        expect(consoleErrors).toEqual([]);
      });
    }
  });
}

test.describe("Interactive public site flows", () => {
  test("mobile navigation drawer opens and closes via button and Escape", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/", { waitUntil: "networkidle" });

    const menuButton = page.getByRole("button", {
      name: /open navigation menu/i,
    });
    await expect(menuButton).toBeVisible();
    await menuButton.click();

    const drawer = page.locator("#mobile-nav-drawer");
    await expect(drawer).toBeVisible();
    await expect(
      drawer.getByRole("link", { name: "Services" })
    ).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(drawer).toBeHidden();
  });

  test("resources filter toggles categories cleanly", async ({ page }) => {
    await page.goto("/resources", { waitUntil: "networkidle" });

    await page.getByRole("button", { name: "Bookkeeping" }).click();
    await expect(
      page.getByText("Restricted Fund Tracking Basics for Small Nonprofits")
    ).toBeVisible();
    await expect(
      page.getByText("Grant Readiness: Five Operational Checks Before You Draft")
    ).toBeHidden();

    await page.getByRole("button", { name: "All" }).click();
    await expect(
      page.getByText("Grant Readiness: Five Operational Checks Before You Draft")
    ).toBeVisible();
  });

  test("contact discovery-call form validates and handles submission", async ({
    page,
  }) => {
    await page.goto("/contact", { waitUntil: "networkidle" });

    // Submit empty to verify accessible validation errors
    await page
      .getByRole("button", { name: /request discovery call/i })
      .click();
    await expect(page.getByText("Please enter your name")).toBeVisible();

    // Intercept API response so E2E verifies client payload and success UX without mutating live DB
    let capturedPayload: Record<string, unknown> = {};
    let wasCalled = false;
    await page.route("**/api/leads", async (route) => {
      wasCalled = true;
      capturedPayload = (route.request().postDataJSON() ?? {}) as Record<
        string,
        unknown
      >;
      await route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify({
          ok: true,
          id: "00000000-0000-4000-8000-000000000001",
          emailSent: true,
        }),
      });
    });

    await page.getByLabel(/your name/i).fill("Amina Ochieng");
    await page.getByLabel(/organisation name/i).fill("Lakeview Community Care");
    await page.getByLabel(/work email/i).fill("amina@lakeview-example.org");
    await page.getByLabel(/country/i).fill("Kenya");
    await page.getByLabel(/annual budget range/i).selectOption("100k_to_500k");
    await page
      .getByLabel(/what are your top priorities/i)
      .fill(
        "Need monthly bookkeeping reconciliations and Q3 grant calendar support."
      );
    await page.getByLabel(/i acknowledge that my contact details/i).check();

    await page
      .getByRole("button", { name: /request discovery call/i })
      .click();

    await expect(
      page.getByText("Discovery call request received")
    ).toBeVisible();
    expect(wasCalled).toBe(true);
    expect(capturedPayload.organisationName).toBe("Lakeview Community Care");
    expect(capturedPayload.annualBudgetRange).toBe("100k_to_500k");
    expect(capturedPayload.formToken).toBeTruthy();
  });

  test("careers contractor application form validates and handles submission", async ({
    page,
  }) => {
    await page.goto("/careers", { waitUntil: "networkidle" });

    let capturedPayload: Record<string, unknown> = {};
    let wasCalled = false;
    await page.route("**/api/contractor-applications", async (route) => {
      wasCalled = true;
      capturedPayload = (route.request().postDataJSON() ?? {}) as Record<
        string,
        unknown
      >;
      await route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify({
          ok: true,
          id: "00000000-0000-4000-8000-000000000002",
          emailSent: true,
        }),
      });
    });

    await page.getByLabel(/full name/i).fill("Peter Kamau");
    await page.getByLabel(/email address/i).fill("peter@example.org");
    await page.getByLabel(/country/i).fill("Kenya");
    await page
      .getByLabel(/tell us about your background/i)
      .fill(
        "Three years preparing grant budgets and monthly QuickBooks reconciliations for local NGOs."
      );
    await page.getByLabel(/i acknowledge that my application details/i).check();

    await page.getByRole("button", { name: /submit application/i }).click();

    await expect(page.getByText("Application submitted")).toBeVisible();
    expect(wasCalled).toBe(true);
    expect(capturedPayload.fullName).toBe("Peter Kamau");
    expect(capturedPayload.formToken).toBeTruthy();
  });
});
