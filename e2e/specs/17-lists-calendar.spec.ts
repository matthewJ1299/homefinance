import { test, expect } from "../fixtures/test";
import { loginAsMatt, skipWelcomeIfPresent } from "../helpers/auth";
import { addListItemOnFirstList, createCalendarEvent } from "../helpers/finance";
import { uniqueName } from "../helpers/env";
import { goNav } from "../helpers/nav";

test.describe.configure({ mode: "serial" });

test.describe("Lists + Calendar", () => {
  test.beforeEach(async ({ page }) => {
    await loginAsMatt(page);
    await skipWelcomeIfPresent(page);
    await page.goto("/dashboard");
    await skipWelcomeIfPresent(page);
  });

  test("add item to an existing list", async ({ page }) => {
    const label = uniqueName("E2E Milk");
    await addListItemOnFirstList(page, label);
  });

  test("create list from Settings", async ({ page }) => {
    const name = uniqueName("E2E List");
    await goNav(page, "Settings");
    await page.getByRole("button", { name: "House", exact: true }).click();
    await page.locator("summary").filter({ hasText: /^Lists$/ }).click();
    const nameField = page.getByPlaceholder("e.g. Shopping");
    await expect(nameField).toBeVisible({ timeout: 15_000 });
    await nameField.fill(name);
    await page.getByRole("button", { name: "Add list" }).click();
    await expect(page.getByText("List created.").first()).toBeVisible({ timeout: 20_000 });
  });

  test("choose which list is on Home", async ({ page }) => {
    const name = uniqueName("E2E Home list");
    await goNav(page, "Lists");
    await page.getByRole("button", { name: "New list" }).click();
    await page.getByLabel("Name", { exact: true }).fill(name);
    await page.getByRole("button", { name: "Create list" }).click();
    await expect(page.getByText(name).first()).toBeVisible();
    await page.goto("/dashboard");
    await expect(page.getByText(name)).toHaveCount(0);

    await page.goto("/lists");
    const card = page.getByRole("heading", { name }).locator("xpath=..");
    if ((await card.getByRole("button", { name: "Show on Home" }).count()) === 0) {
      await card.getByRole("button", { name }).click();
    }
    await card.getByRole("button", { name: "Show on Home" }).click();
    await expect(card.getByText("On your Home")).toBeVisible();
    await expect(page.getByText("This list is now on your Home.").first()).toBeVisible();

    await page.goto("/dashboard");
    await expect(page.getByText(name).first()).toBeVisible();
  });

  test("create a calendar event", async ({ page }) => {
    const name = uniqueName("E2E Event");
    await createCalendarEvent(page, name);
  });
});
