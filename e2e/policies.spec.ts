import { test, expect } from "@playwright/test";
test("policies and credits are accessible without sign in", async ({
  page,
  context,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const calls: string[] = [];
  page.on("request", (r) => {
    if (/accounts\.google\.com|\/api\/auth\/start/.test(r.url()))
      calls.push(r.url());
  });
  await page.goto("/");
  const nav = page.getByRole("navigation", { name: "ข้อมูลและข้อตกลง" });
  await expect(nav.getByRole("link")).toHaveCount(6);
  const opened = page.waitForEvent("popup");
  await nav.getByText("คุกกี้", { exact: true }).click();
  const tab = await opened;
  await expect(tab.locator("#cookies")).toContainText("__Host-muek-id");
  for (const id of [
    "privacy",
    "cookies",
    "terms",
    "community",
    "licenses",
    "contact",
  ]) {
    await expect(tab.locator("#" + id)).toBeVisible();
  }
  await expect(tab.locator('a[href^="mailto:"]')).toHaveCount(1);
  expect(
    await tab.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  for (const link of await tab.locator("#licenses a").all()) {
    const res = await tab.request.get(
      new URL((await link.getAttribute("href"))!, tab.url()).href,
    );
    expect(res.ok()).toBeTruthy();
  }
  await page.getByLabel("ตั้งค่าบัญชี").click();
  await expect(page.getByText("คุกกี้และความเป็นส่วนตัว")).toBeVisible();
  expect(calls).toEqual([]);
  expect(
    (await context.cookies()).filter((c) => c.name.startsWith("__Host-muek")),
  ).toEqual([]);
});
