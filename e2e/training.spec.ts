import { test, expect } from "@playwright/test";
test("licenses and personal samples", async ({ page, request }) => {
  const html = await (await request.get("/font-licenses.html")).text();
  const links = [...html.matchAll(/href="(\/vendor\/[^"]+-LICENSE.txt)"/g)];
  expect(links).toHaveLength(9);
  for (const [, url] of links)
    expect(await (await request.get(url)).text()).toMatch(
      /SIL OPEN FONT LICENSE Version 1.1/i,
    );
  await page.goto("/");
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  await click("เปิด บันทึกถึงตัวเอง");
  await click("ใช้ลายมือของฉัน");
  await page.getByRole("button", { name: /สอนลายมือ/ }).click();
  await click("ชุดของฉัน");
  await page.getByLabel("คำที่อยากฝึก").fill("กี่กี่A");
  await click("เริ่มฝึก");
  await expect(page.locator(".glyphs button")).toHaveCount(2);
  const pad = page.locator(".pad");
  await pad.click();
  await click("เก็บแล้วไปต่อ");
  await expect(page.getByText(/เส้นสั้นเกินไป/)).toBeVisible();
  await click("ล้างกระดาน");
  await pad.scrollIntoViewIfNeeded();
  const { x, y } = (await pad.boundingBox())!;
  await page.mouse.move(x + 50, y + 60);
  await page.mouse.down();
  await page.mouse.move(x + 85, y + 40, { steps: 8 });
  await page.mouse.up();
  await page.getByLabel(/แสดงตัวจาง/).check();
  await click("เก็บแล้วไปต่อ");
  await expect(page.getByText(/เขียน “A” · 0/)).toBeVisible();
  await click("ในคลัง");
  await expect(page.getByLabel("ลบตัวอย่าง 1")).toBeVisible();
});
