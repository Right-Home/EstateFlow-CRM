import { expect, test } from "@playwright/test";

test("home page presents the EstateFlow CRM workspace", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle(/EstateFlow CRM/);
  await expect(page.getByRole("heading", { name: /Every deal/i })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Platform modules" })).toBeVisible();
});

test("health endpoint reports service status", async ({ request }) => {
  const response = await request.get("/api/health");
  expect(response.ok()).toBeTruthy();
  expect(await response.json()).toMatchObject({ status: "ok", service: "estateflow-crm" });
});
