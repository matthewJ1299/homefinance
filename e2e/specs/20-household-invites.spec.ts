import { test, expect } from "../fixtures/test";
import { uniqueEmail } from "../helpers/env";

test.describe("Household invites", () => {
  test("an owner makes a link, sees it listed, and revokes it", async ({ page, asMatt }) => {
    void asMatt;
    const email = uniqueEmail("invitee");
    await page.goto("/settings?section=house");
    await page.getByRole("button", { name: "Invite someone" }).click();

    await page.getByLabel("Their email (optional)").fill("not-an-email");
    await page.getByRole("button", { name: "Make a link" }).click();
    await expect(page.getByText(/doesn.t look like an email/)).toBeVisible();

    await page.getByLabel("Their email (optional)").fill(email);
    await page.getByRole("button", { name: "Make a link" }).click();

    const link = page.getByLabel("Invite link for one person");
    await expect(link).toBeVisible();
    const origin = new URL(page.url()).origin;
    expect((await link.inputValue()).startsWith(`${origin}/register?invite=`)).toBe(true);
    await expect(page.getByText(/works once and lasts 7 days/)).toBeVisible();
    await expect(page.getByText(/we approve them before they can get in/)).toBeVisible();

    // The link is shown once: a reload keeps the invite and loses the link.
    await page.reload();
    const revoke = page.getByRole("button", { name: `Revoke invite for ${email}` });
    await expect(revoke).toBeVisible();
    await expect(link).toHaveCount(0);

    await revoke.click();
    await expect(page.getByText(/Invite revoked/)).toBeVisible();
    await page.reload();
    await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible();
    await expect(revoke).toHaveCount(0);
  });

  test("a member sees who is in the house but cannot invite or rename", async ({
    page,
    asSydney,
  }) => {
    void asSydney;
    await page.goto("/settings?section=house");
    await expect(page.getByRole("heading", { name: /Who.s in it/ })).toBeVisible();
    await expect(page.getByText(/can invite them/)).toBeVisible();
    await expect(page.getByRole("button", { name: "Invite someone" })).toHaveCount(0);
    await expect(page.getByLabel("House name")).toHaveCount(0);
  });
});
