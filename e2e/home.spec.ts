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

test("PWA manifest is available with standalone Android display", async ({ request }) => {
  const response = await request.get("/manifest.webmanifest");
  expect(response.ok()).toBeTruthy();
  const manifest = await response.json();
  expect(manifest.name).toBe("EstateFlow CRM");
  expect(manifest.display).toBe("standalone");
  expect(manifest.icons.length).toBeGreaterThan(0);
});

test("service worker and app icons are served", async ({ request }) => {
  const worker = await request.get("/sw.js");
  const icon = await request.get("/icon.svg");
  expect(worker.ok()).toBeTruthy();
  expect(icon.ok()).toBeTruthy();
});
