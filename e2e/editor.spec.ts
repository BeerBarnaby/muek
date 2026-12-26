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

test("Thai presets persist and change both exported formats", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator("textarea").fill("วันนี้มีความสุข กี่ น้ำ 123");
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  const png = new Set<string>(),
    pdf = new Set<string>();
  for (const family of ["Itim", "Sriracha", "Charm", "Pattaya"]) {
    await click(family);
    await expect(page.getByRole("button", { name: family })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    for (const format of ["PNG", "PDF"]) {
      await click("ส่งออก");
      const event = page.waitForEvent("download");
      await click(format === "PNG" ? "PNG · หน้า 1" : "PDF · ทั้งหมด 1 หน้า");
      const file = await event;
      const bytes = (await import("node:fs")).readFileSync(await file.path());
      if (format === "PNG") png.add(bytes.toString("base64"));
      else {
        const start = bytes.indexOf(Buffer.from([255, 216, 255]));
        expect(start).toBeGreaterThan(0);
        pdf.add(
          bytes
            .subarray(start, bytes.indexOf(Buffer.from([255, 217]), start) + 2)
            .toString("base64"),
        );
      }
    }
  }
  expect(png.size).toBe(4);
  expect(pdf.size).toBe(4);
  await page.reload();
  await expect(page.getByRole("button", { name: "Pattaya" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await click("ใช้ลายมือของฉัน");
  await expect(page.getByLabel("โปรไฟล์ลายมือ")).toBeVisible();
});
