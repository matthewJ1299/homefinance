import { test, expect } from "../fixtures/test";
import { loginAsMatt, skipWelcomeIfPresent } from "../helpers/auth";
import { goNav } from "../helpers/nav";

test.describe("Settings", () => {
  test.beforeEach(async ({ page }) => {
    await loginAsMatt(page);
    await skipWelcomeIfPresent(page);
  });

  test("grouped sections and setup launcher", async ({ page }) => {
    await goNav(page, "Settings");
    await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible();
    await expect(page.getByText("Household setup")).toBeVisible();
    await expect(page.getByRole("link", { name: "Open setup guide" })).toBeVisible();
    await expect(page.getByLabel("Current password")).toBeVisible();

    const sections = page.getByRole("group", { name: "Settings sections" });
    await sections.getByRole("button", { name: "Money and data" }).click();
    await expect(page.getByRole("heading", { name: "Download your data" })).toBeVisible();
    await expect(page.getByLabel("Current password")).toHaveCount(0);
    await sections.getByRole("button", { name: "House", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Your house" })).toBeVisible();
  });

  test("household section shows who is in it and lets an owner invite", async ({ page }) => {
    await page.goto("/settings?section=house");
    const members = page.getByRole("region", { name: /Who.s in it/ });
    await expect(members.getByRole("listitem").filter({ hasText: "You · Owner" })).toBeVisible();
    await expect(page.getByLabel("House name")).toBeEditable();
    await expect(page.getByRole("button", { name: "Invite someone" })).toBeVisible();
  });

  test("no dead AI/Recon entitlement toggles", async ({ page }) => {
    await page.goto("/settings");
    await expect(page.getByText(/Enable AI analysis/i)).toHaveCount(0);
    await expect(page.getByText(/Enable Recon/i)).toHaveCount(0);
  });
});
