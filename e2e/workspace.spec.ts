import { test, expect } from "@playwright/test";
import { jsPDF } from "jspdf";
test("organize, recolor and remove a folder without deleting books", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const btn = (name: string) => page.getByRole("button", { name, exact: true });
  await btn("สร้างโฟลเดอร์").click();
  await page.getByLabel("ชื่อโฟลเดอร์").fill("เรียน");
  await btn("ม่วง").click();
  await btn("บันทึก").click();
  await btn("จัดการสมุด บันทึกถึงตัวเอง").click();
  await page.getByLabel("ย้ายไปที่").selectOption({ label: "เรียน" });
  await btn("บันทึก").click();
  await expect(page.locator(".folderOpen")).toContainText("1 เล่ม");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.reload();
  await page.locator(".folderOpen").click();
  await expect(btn("เปิด บันทึกถึงตัวเอง")).toBeVisible();
  await btn("แก้ไขโฟลเดอร์").click();
  await expect(btn("ม่วง")).toHaveAttribute("aria-pressed", "true");
  page.once("dialog", (d) => d.accept());
  await btn("ลบโฟลเดอร์").click();
  await expect(page.locator(".folderOpen")).toHaveCount(0);
  await expect(btn("เปิด บันทึกถึงตัวเอง")).toBeVisible();
});
test("import PNG + PDF + PNG in sequence and append multiple images", async ({
  page,
}) => {
  test.setTimeout(65000);
  await page.goto("/");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const photo = async (name: string, color: string) => ({
    name,
    mimeType: "image/png",
    buffer: Buffer.from(
      await page.evaluate((color) => {
        const c = document.createElement("canvas");
        c.width = 80;
        c.height = 100;
        const ctx = c.getContext("2d")!;
        ctx.fillStyle = color;
        ctx.fillRect(0, 0, 80, 100);
        return c.toDataURL().split(",")[1];
      }, color),
      "base64",
    ),
  });
  const red = await photo("first.png", "red"),
    blue = await photo("last.png", "blue");
  const pdf = new jsPDF();
  pdf.text("Page A", 10, 20);
  pdf.addPage();
  pdf.text("Page B", 10, 20);
  const pick = page.waitForEvent("filechooser");
  await button("นำเข้าไฟล์").click();
  const chooser = await pick;
  expect(chooser.isMultiple()).toBe(true);
  await chooser.setFiles([
    red,
    {
      name: "middle.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from(pdf.output("arraybuffer")),
    },
    blue,
  ]);
  await expect(button("หน้า 1 / 4")).toBeVisible({ timeout: 20000 });
  const pixel = () =>
    page
      .locator(".sheet canvas")
      .first()
      .evaluate((canvas: HTMLCanvasElement) =>
        Array.from(
          canvas.getContext("2d")!.getImageData(10, 10, 1, 1).data,
        ).slice(0, 3),
      );
  await expect.poll(pixel).toEqual([255, 0, 0]);
  for (let i = 0; i < 3; i++) await button("หน้าถัดไป").click();
  await expect.poll(pixel).toEqual([0, 0, 255]);
  await page.getByLabel("เลือกรูปแทรก").setInputFiles([red, blue]);
  await expect(button("หน้า 5 / 6")).toBeVisible();
  await button("สมุดของฉัน").click();
  await expect(
    page.locator(".bookCard").filter({ hasText: "first" }),
  ).toContainText("6 หน้า");
  await page.reload();
  await button("เปิด first").click();
  await expect(button("หน้า 1 / 6")).toBeVisible();
});

test("drag into a folder and back to root", async ({ page }) => {
  await page.goto("/");
  const btn = (name: string) => page.getByRole("button", { name, exact: true });
  await btn("สร้างโฟลเดอร์").click();
  await page.getByLabel("ชื่อโฟลเดอร์").fill("เรียน");
  await btn("บันทึก").click();
  const book = btn("เปิด บันทึกถึงตัวเอง"),
    dir = page.locator(".folderOpen");
  await expect(dir).toBeVisible();
  await book.dragTo(dir);
  await expect(dir).toContainText("1 เล่ม");
  await expect(book).toHaveCount(0);
  await dir.click();
  await book.dragTo(btn("สมุดของฉัน"));
  await expect(book).toHaveCount(0);
  await btn("สมุดของฉัน").click();
  await expect(dir).toContainText("0 เล่ม");
  await page.reload();
  await expect(book).toBeVisible();
});
