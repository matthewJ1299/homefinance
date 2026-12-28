import { test, expect } from "../fixtures/test";
import { loginAs, loginAsMatt, signOut, skipWelcomeIfPresent } from "../helpers/auth";
import {
  adminCreateHouseAndOwner,
  openAdminHouses,
  openManageUser,
  openSeededHousehold,
} from "../helpers/admin";
import { E2E, uniqueEmail, uniqueName } from "../helpers/env";

test.describe.configure({ mode: "serial" });

test.describe("Admin portal", () => {
  test.beforeEach(async ({ page }) => {
    await loginAsMatt(page);
    await skipWelcomeIfPresent(page);
  });

  test("Houses list shows seeded household with chips", async ({ page }) => {
    await openAdminHouses(page);
    await expect(page.getByRole("link", { name: E2E.householdName })).toBeVisible();
    await expect(page.getByText("Active").first()).toBeVisible();
  });

  test("Create house from Houses screen is active with core features", async ({ page }) => {
    const name = uniqueName("Admin Create");
    await openAdminHouses(page);
    await page.waitForLoadState("networkidle");
    await page.getByLabel("House name").fill(name);
    await page.getByRole("button", { name: "Create" }).click();
    await expect(page.getByRole("link", { name, exact: true })).toBeVisible({ timeout: 20_000 });
    await page.getByRole("link", { name, exact: true }).click();
    await expect(page.getByText(/active/i).first()).toBeVisible();
    // Core features: mortgage + goals. Matched by the input's name, not by
    // label text -- the "What I owe" description mentions the mortgage, so a
    // hasText filter resolves to two checkboxes.
    await expect(page.locator('input[name="feature_mortgage"]')).toBeChecked();
    await expect(page.locator('input[name="feature_goals"]')).toBeChecked();
  });

  test("House detail can rename and edit entitlements", async ({ page }) => {
    await openSeededHousehold(page);
    const renamed = `${E2E.householdName}`;
    await page.getByLabel("House name").fill(renamed);
    await page.getByRole("button", { name: "Save name" }).click();
    await expect(page.getByText("Name saved.")).toBeVisible();
    await expect(page.getByRole("heading", { name: renamed })).toBeVisible();

    await page.getByRole("button", { name: "Save entitlements" }).click();
    await expect(page.getByText("Entitlements saved.")).toBeVisible();
  });

  test("a generated password is shown once and signs in; suspending locks out", async ({
    page,
  }) => {
    const householdName = uniqueName("Gen House");
    const ownerName = uniqueName("Gen Owner");
    const ownerEmail = uniqueEmail("gen");

    await page.goto("/admin/users");
    await page.waitForLoadState("networkidle");
    await page.getByRole("button", { name: "New house and owner" }).click();
    const sheet = page.getByRole("dialog", { name: "New house and owner" });
    await sheet.getByLabel("House name").fill(householdName);
    await sheet.getByLabel("Owner's name").fill(ownerName);
    await sheet.getByLabel("Owner's email").fill(ownerEmail);
    await sheet.getByRole("button", { name: "Create" }).click();
    const issued = page.locator("dialog[open]").filter({ has: page.locator(".font-mono") });
    const password = (await issued.locator(".font-mono").innerText()).trim();
    await issued.getByRole("button", { name: "Close" }).click();
    await signOut(page);

    await loginAs(page, ownerEmail, password);
    await expect(page).toHaveURL(/\/change-password/);
    await signOut(page);

    await loginAsMatt(page);
    await openAdminHouses(page);
    await page.getByRole("link", { name: householdName, exact: true }).click();
    await page.waitForLoadState("networkidle");
    await page.getByRole("button", { name: `Suspend ${householdName}` }).click();
    await page
      .locator("dialog[open]")
      .getByRole("button", { name: "Suspend", exact: true })
      .click();
    await expect(page.getByRole("button", { name: `Reinstate ${householdName}` })).toBeVisible();
    await expect(page.getByText("House suspended")).toBeVisible();
    await signOut(page);

    await loginAs(page, ownerEmail, password);
    await expect(page).toHaveURL(/\/pending-approval/);
  });

  test("an admin is not offered changes to their own access", async ({
    page,
  }) => {
    await page.goto("/admin/users");
    await page.waitForLoadState("networkidle");
    const sheet = await openManageUser(page, E2E.mattName);
    // Matt is the signed-in admin, so his own access isn't offered at all.
    await expect(sheet.getByText("This is you.")).toBeVisible();
    await expect(sheet.getByRole("button", { name: "Make member" })).toHaveCount(0);
  });

  test("Users: create house + owner, Features + Queries screens load", async ({ page }) => {
    const householdName = uniqueName("Users House");
    const ownerEmail = uniqueEmail("adminuser");
    await adminCreateHouseAndOwner(page, {
      householdName,
      ownerName: uniqueName("Admin Owner"),
      ownerEmail,
      ownerPassword: "AdminCreate1!",
    });
    await expect(page.getByText(ownerEmail)).toBeVisible();

    await page.goto("/admin/features");
    await expect(page.getByRole("heading", { name: /Features|Feature/i })).toBeVisible();
    await expect(page.getByText("AI budget analysis")).toBeVisible();

    await page.goto("/admin/queries");
    await expect(page.getByRole("heading", { name: "Queries" })).toBeVisible();
    // Scoped to main: both words are also admin nav links, so an unscoped
    // getByText matches twice.
    await expect(page.getByRole("main").getByText("Households")).toBeVisible();
    await expect(page.getByRole("main").getByText("Users")).toBeVisible();
  });
});
