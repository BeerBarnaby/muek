import { test, expect } from "@playwright/test";
test("edit, duplicate, undo, reload and export", async ({ page }) => {
  await page.goto("/");
  const input = page.locator("textarea");
  await input.fill("กี่ น้ำ\nแบบทดสอบ");
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  await click("ทำสำเนาหน้า");
  await expect(page.getByText("หน้า 2 / 2")).toBeVisible();
  await click("เลิกทำ");
  await expect(page.getByText("หน้า 1 / 1")).toBeVisible();
  await expect(page.getByRole("status").first()).toContainText(
    "บันทึกในเครื่องแล้ว",
  );
  await page.reload();
  await expect(input).toHaveValue("กี่ น้ำ\nแบบทดสอบ");
  await click("ส่งออก");
  const event = page.waitForEvent("download");
  await click("PNG · หน้า 1");
  expect((await event).suggestedFilename()).toMatch(/\.png$/);
});
