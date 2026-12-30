import { type Box, type Bank, raster } from "../handwriting-engine";
import Dexie, { type Table } from "dexie";
export type Sheet = {
  w: number;
  h: number;
  pts: number[];
  asset?: string;
  template: string;
  rotation: number;
  boxes: Box[];
};
export type Folder = { id: string; name: string; color: string };
export type Project = {
  folder?: string;
  color?: string;
  id: string;
  title: string;
  updated: number;
  pages: Sheet[];
  profile: string;
};
export type Profile = { id: string; title: string; bank: Bank };
class Local extends Dexie {
  folders!: Table<Folder, string>;
  projects!: Table<Project, string>;
  profiles!: Table<Profile, string>;
  images!: Table<{ id: string; blob: Blob }, string>;
  constructor() {
    super("muek-studio");
    this.version(1).stores({
      projects: "id,updated",
      profiles: "id",
      images: "id",
    });
    this.version(2).stores({ projects: "id,updated,folder", folders: "id" });
  }
}
export const db = new Local();
export const uid = () => crypto.randomUUID();
export const box = (text = ""): Box => ({
  id: uid(),
  text,
  x: 92,
  y: 78,
  width: 610,
  angle: 0,
  fs: 31,
  step: 52,
  tracking: 0,
  ink: "#284ca5",
  alpha: 100,
  weight: 8,
  slant: 0,
  flow: 60,
  seed: (Math.random() * 1e8) | 0,
  ml: true,
  pressure: true,
  tool: "ลูกลื่น",
  hidden: false,
});
export const sheet = (template = "บรรทัด", text = ""): Sheet => ({
  w: 794,
  h: 1123,
  pts: [595.28, 841.89],
  template,
  rotation: 0,
  boxes: [box(text)],
});
export const project = (
  title: string,
  profile: string,
  pages: Sheet[] = [sheet()],
): Project => ({ id: uid(), title, updated: Date.now(), profile, pages });
export function snap(v: number, guides: number[], tolerance = 6) {
  const closest = guides.reduce(
    (a, b) => (Math.abs(v - b) < Math.abs(v - a) ? b : a),
    Infinity,
  );
  return Math.abs(closest - v) <= tolerance ? closest : v;
}
export function scan(c: CanvasRenderingContext2D, w: number, h: number) {
  let { data } = c.getImageData(0, 0, w, h),
    lines: number[] = [],
    empty: number[] = [],
    start = 0,
    best = 0;
  for (let y = 0; y < h; y++) {
    let dark = 0,
      marks = 0;
    for (let x = 0; x < w; x += 2) {
      let i = (y * w + x) * 4,
        v = (data[i] + data[i + 1] + data[i + 2]) / 3;
      if (v < 237) dark++;
      if (v < 147) marks++;
    }
    if (dark > w * 0.23 && y - (lines.at(-1) ?? -20) > 12) lines.push(y);
    if (marks > w * 0.008) {
      if (y - start > best) {
        best = y - start;
        empty = [start, y];
      }
      start = y + 1;
    }
  }
  if (h - start > best) empty = [start, h];
  return { lines, empty };
}
export async function background(p: Sheet) {
  const a = document.createElement("canvas");
  a.width = p.w * 2;
  a.height = p.h * 2;
  const c = a.getContext("2d")!;
  c.scale(2, 2);
  c.fillStyle = "#fffefa";
  c.fillRect(0, 0, p.w, p.h);
  c.save();
  c.translate(p.w / 2, p.h / 2);
  c.rotate((p.rotation * Math.PI) / 180);
  const [w, h] = p.rotation % 180 === 0 ? [p.w, p.h] : [p.h, p.w];
  c.translate(-w / 2, -h / 2);
  if (p.asset) {
    let row = await db.images.get(p.asset);
    if (!row) throw Error("หาภาพต้นฉบับไม่พบ");
    let i = await createImageBitmap(row.blob);
    c.drawImage(i, 0, 0, w, h);
    i.close();
  } else {
    let grid = p.template === "ตาราง",
      rule = p.template === "บรรทัด";
    c.fillStyle = "#cedcea";
    if (rule || grid)
      for (let y = grid ? 20 : 62; y < h; y += grid ? 20 : 52)
        c.fillRect(0, y, w, 1);
    if (grid) for (let x = 20; x < w; x += 20) c.fillRect(x, 0, 1, h);
    if (rule) {
      c.fillStyle = "#edbdbb";
      c.fillRect(72, 0, 1, h);
    }
    if (p.template === "จุด") {
      c.fillStyle = "#bcc6d2";
      for (let x = 20; x < w; x += 20)
        for (let y = 20; y < h; y += 20) c.fillRect(x, y, 1.7, 1.7);
    }
  }
  c.restore();
  let small = document.createElement("canvas");
  small.width = p.w;
  small.height = p.h;
  let ctx = small.getContext("2d")!;
  ctx.drawImage(a, 0, 0, p.w, p.h);
  return { a, ...scan(ctx, p.w, p.h) };
}
export function blob(c: HTMLCanvasElement, type = "image/png") {
  return new Promise<Blob>((resolve, reject) =>
    c.toBlob((b) => (b ? resolve(b) : reject(Error("สร้างรูปไม่ได้"))), type, 0.96),
  );
}
export async function readFile(file: File, progress: (s: string) => void) {
  if (file.size > 50 * 1024 * 1024) throw Error("ไฟล์ใหญ่เกิน 50 MB");
  let pdf: any,
    rows: { id: string; blob: Blob }[] = [],
    pages: Sheet[] = [];
  if (/\.pdf$/i.test(file.name) || file.type === "application/pdf") {
    const src = "/vendor/pdf.min.mjs";
    if (!Reflect.has(Promise, "withResolvers"))
      Object.defineProperty(Promise, "withResolvers", {
        value: () => {
          let resolve, reject;
          const promise = new Promise((ok, no) => {
            resolve = ok;
            reject = no;
          });
          return { promise, resolve, reject };
        },
      });
    const lib = await import(/* webpackIgnore: true */ src);
    lib.GlobalWorkerOptions.workerSrc = "/vendor/pdf.worker.min.mjs";
    pdf = await lib.getDocument({
      data: new Uint8Array(await file.arrayBuffer()),
      isEvalSupported: false,
    }).promise;
  } else if (!/^image\/(png|jpeg|webp)$/.test(file.type))
    throw Error("รองรับ PDF, PNG, JPG และ WebP");
  try {
    for (let i = 1; i <= (pdf?.numPages || 1); i++) {
      progress("กำลังเปิดหน้า " + i + " / " + (pdf?.numPages || 1));
      const c = document.createElement("canvas"),
        ctx = c.getContext("2d")!;
      let pts;
      if (pdf) {
        let pg = await pdf.getPage(i),
          v = pg.getViewport({ scale: 1 });
        pts = [v.width, v.height];
        let viewport = pg.getViewport({ scale: 2400 / Math.max(...pts) });
        c.width = Math.round(viewport.width);
        c.height = Math.round(viewport.height);
        await pg.render({ canvasContext: ctx, viewport }).promise;
        pg.cleanup();
      } else {
        let img = await createImageBitmap(file);
        const f = Math.min(1, 2600 / Math.max(img.width, img.height));
        c.width = Math.round(img.width * f);
        c.height = Math.round(img.height * f);
        ctx.fillStyle = "white";
        ctx.fillRect(0, 0, c.width, c.height);
        ctx.drawImage(img, 0, 0, c.width, c.height);
        img.close();
        pts = [595, (595 * c.height) / c.width];
      }
      let ratio = c.height / c.width;
      if (ratio < 0.2 || ratio > 5) throw Error("สัดส่วนภาพเกิน 5 ต่อ 1");
      let asset = uid();
      rows.push({ id: asset, blob: await blob(c) });
      let p = sheet("ภาพ");
      p.asset = asset;
      p.h = Math.round(794 * ratio);
      p.pts = pts;
      p.boxes[0].fs = 23;
      p.boxes[0].step = 36;
      pages.push(p);
    }
    await db.images.bulkPut(rows);
    return pages;
  } finally {
    await pdf?.destroy();
  }
}
export function clipped(p: Sheet, b: Box, h: number) {
  let t = (b.angle * Math.PI) / 180;
  return [0, b.width].some((x) =>
    [0, h].some((y) => {
      let u = b.x + x * Math.cos(t) - y * Math.sin(t),
        v = b.y + x * Math.sin(t) + y * Math.cos(t);
      return u < -0.1 || v < -0.1 || u > p.w + 0.1 || v > p.h + 0.1;
    }),
  );
}
// Keep the normalized image in the project so history, copies and deletion share its lifetime.
export async function photoBox(file: File, page: Sheet): Promise<Box> {
  if (!/^image\/(png|jpeg|webp)$/i.test(file.type))
    throw Error("เลือกรูป PNG, JPG หรือ WebP");
  if (file.size > 25 * 1024 * 1024) throw Error("รูปใหญ่เกิน 25 MB");
  const image = await createImageBitmap(file).catch(() => {
    throw Error("อ่านรูปไม่ได้ ลองเลือกไฟล์อื่น");
  });
  try {
    const scale = Math.min(1, 2400 / Math.max(image.width, image.height));
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(image.width * scale));
    c.height = Math.max(1, Math.round(image.height * scale));
    c.getContext("2d")!.drawImage(image, 0, 0, c.width, c.height);
    const ratio = c.height / c.width;
    const width = Math.min(page.w * 0.55, (page.h * 0.46) / ratio);
    const data = await blob(
      c,
      file.type === "image/jpeg" ? "image/jpeg" : "image/png",
    );
    return {
      ...box(),
      photo: { data, ratio, name: file.name },
      width,
      x: (page.w - width) / 2,
      y: (page.h - width * ratio) / 2,
    };
  } finally {
    image.close();
  }
}
export async function flatten(p: Sheet, bank: Bank, preview = false) {
  let { a } = await background(p),
    c = a.getContext("2d")!;
  for (let b of p.boxes)
    if ((b.text || b.photo) && !b.hidden) {
      const text = b.photo ? undefined : raster(b, bank);
      const h = b.photo ? b.width * b.photo.ratio : text!.h;
      const tooWide = text?.tooWide;
      if (!preview && (tooWide || clipped(p, b, h)))
        throw Error(
          b.photo ? "รูปล้นหน้า กรุณาย้ายหรือย่อรูป" : "ข้อความล้นหน้า กรุณาย้ายหรือย่อกล่อง",
        );
      c.save();
      c.translate(b.x, b.y);
      c.rotate((b.angle * Math.PI) / 180);
      c.globalAlpha = b.alpha / 100;
      if (b.photo) {
        const bitmap = await createImageBitmap(b.photo.data);
        try {
          c.drawImage(bitmap, 0, 0, b.width, h);
        } finally {
          bitmap.close();
        }
      } else c.drawImage(text!.canvas, 0, 0, b.width, h);
      c.restore();
    }
  return a;
}
export function download(data: Blob, name: string) {
  let a = document.createElement("a");
  a.href = URL.createObjectURL(data);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
export async function pdfExport(
  p: Project,
  bank: Bank,
  progress: (s: string) => void,
) {
  const { jsPDF } = await import("jspdf");
  let doc: any;
  for (let i = 0; i < p.pages.length; i++) {
    progress("กำลังบันทึกหน้า " + (i + 1) + " / " + p.pages.length);
    let page = p.pages[i],
      [w, h] = page.pts,
      orientation: "landscape" | "portrait" = w > h ? "landscape" : "portrait";
    let a = await flatten(page, bank).catch((e) => {
      throw Error("หน้า " + (i + 1) + " · " + e.message);
    });
    if (i === 0) doc = new jsPDF({ unit: "pt", format: [w, h], orientation });
    else doc.addPage([w, h], orientation);
    doc.addImage(a.toDataURL("image/jpeg", 0.96), "JPEG", 0, 0, w, h);
  }
  return doc.output("blob");
}

export async function readBatch(files: File[], progress: (s: string) => void) {
  const pages: Sheet[] = [];
  for (const [i, file] of files.entries()) {
    try {
      const status = (message: string) =>
        progress(
          i + 1 + " / " + files.length + " · " + file.name + " · " + message,
        );
      status("กำลังนำเข้า");
      const extra = await readFile(file, status);
      if (!extra.length) throw Error("ไม่พบหน้าเอกสาร");
      pages.push(...extra);
    } catch (error) {
      await db.images.bulkDelete(
        pages.flatMap((p) => (p.asset ? [p.asset] : [])),
      );
      throw Error(
        file.name +
          " · " +
          (error instanceof Error ? error.message : "อ่านไฟล์ไม่ได้"),
      );
    }
  }
  return pages;
}
