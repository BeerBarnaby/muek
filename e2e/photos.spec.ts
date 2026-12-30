import { test, expect } from "@playwright/test";
test("images stay in the current notebook and deletions can be restored", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page
    .getByRole("button", { name: "เปิด บันทึกถึงตัวเอง", exact: true })
    .click();
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const text = page.locator('textarea[aria-label="ข้อความ"]');
  await text.fill("เก็บข้อความนี้ไว้");
  await text.press("Backspace");
  const original = await text.inputValue();
  const file = {
    name: "sample.png",
    mimeType: "image/png",
    buffer: Buffer.from(
      await page.evaluate(() => {
        const c = document.createElement("canvas");
        c.width = 100;
        c.height = 50;
        const ctx = c.getContext("2d")!;
        ctx.fillStyle = "red";
        ctx.fillRect(0, 0, 100, 50);
        return c.toDataURL().split(",")[1];
      }),
      "base64",
    ),
  };
  const chooser = page.waitForEvent("filechooser");
  await button("เพิ่มรูป").click();
  await (await chooser).setFiles(file);
  await expect(button("ลบรูป")).toBeVisible();
  await expect(
    page.getByText("บันทึกในเครื่องแล้ว", { exact: false }).first(),
  ).toBeVisible();
  await page.reload();
  await page
    .getByRole("button", { name: "เปิด บันทึกถึงตัวเอง", exact: true })
    .click();
  await expect(text).toHaveValue(original);
  await button("ชั้นงาน").click();
  await page.getByText(/2 · รูป · sample/).click();
  await page.keyboard.press("Delete");
  await button("กู้คืน").click();
  await expect(page.getByText(/2 · รูป · sample/)).toBeVisible();
  await button("ลบชั้น 2").click();
  await expect(page.getByText(/2 · รูป · sample/)).toHaveCount(0);
  await button("กระดาษ").click();
  await page.getByLabel("เลือกไฟล์แทรกหน้า").setInputFiles(file);
  await expect(button("หน้า 2 / 2")).toBeVisible();
  await button("ลบหน้า").click();
  await expect(button("หน้า 1 / 1")).toBeVisible();
  await button("กู้คืน").click();
  await expect(button("หน้า 2 / 2")).toBeVisible();
  await button("หน้าก่อน").click();
  await expect(text).toHaveValue(original);
});
