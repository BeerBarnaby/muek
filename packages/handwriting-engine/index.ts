import { hands, written } from "./hands";
export { hands };
import { split, tokens } from "../thai-processing";
const Shape = require("./shape.cjs");
export type Point = number[];
export type Sample = Point[][];
export type Bank = Record<string, Sample[]>;
export function validate(data: any): Bank {
  if (
    !data ||
    Object.getPrototypeOf(data) !== Object.prototype ||
    !Object.entries(data).every(
      ([k, v]) =>
        split(k).length === 1 &&
        k.length < 64 &&
        Array.isArray(v) &&
        v.length <= 6 &&
        v.every(
          (p) =>
            Array.isArray(p) &&
            p.length &&
            p.length < 100 &&
            p.every(
              (a) =>
                Array.isArray(a) &&
                a.length &&
                a.every(
                  (pt) =>
                    Array.isArray(pt) &&
                    pt.length >= 2 &&
                    pt.length <= 6 &&
                    pt.every(Number.isFinite) &&
                    Math.abs(pt[0]) < 2000 &&
                    Math.abs(pt[1]) < 2000 &&
                    (pt.length < 3 || (pt[2] >= 0 && pt[2] <= 1)),
                ),
            ),
        ),
    )
  )
    throw Error("ไฟล์ลายมือไม่ถูกต้อง");
  return data;
}
const cache = new WeakMap();
export function model(set: Sample[]) {
  if (!cache.has(set)) cache.set(set, Shape.fit(set));
  return cache.get(set);
}
export function random(seed: number) {
  return () =>
    (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296 - 0.5;
}
export function sampleIndex(
  length: number,
  previous: number | undefined,
  r: number,
) {
  let v = Math.floor((r + 0.5) * length);
  return length > 1 && v === previous ? (v + 1) % length : v;
}
export function pen(
  c: CanvasRenderingContext2D,
  paths: Sample,
  w: number,
  reference = paths,
  pressure = true,
) {
  c.lineCap = c.lineJoin = "round";
  paths.forEach((path, j) => {
    let [x, y] = path[0],
      source = reference[j];
    if (path.length === 1) {
      c.beginPath();
      c.arc(x, y, w / 2, 0, Math.PI * 2);
      c.fill();
      return;
    }
    for (let i = 1; i < path.length; i++) {
      let [a, b] = path[i - 1],
        [u, v] = path[i],
        last = i === path.length - 1,
        ex = last ? u : (a + u) / 2,
        ey = last ? v : (b + v) / 2;
      let ix = Math.round((i * (source.length - 1)) / (path.length - 1)),
        pt = source[ix],
        back = source[Math.max(0, ix - 1)],
        force = pt[2] ?? 0.5;
      let dt = pt[3] - back[3],
        speed = dt > 0 ? Math.hypot(pt[0] - back[0], pt[1] - back[1]) / dt : 1;
      let modulation = 1 + 0.05 * Math.tanh(1 - speed);
      c.beginPath();
      c.moveTo(x, y);
      c.lineWidth = w * (pressure ? (0.64 + 0.72 * force) * modulation : 1);
      c.quadraticCurveTo(a, b, ex, ey);
      c.stroke();
      x = ex;
      y = ey;
    }
  });
}
export const recommended = [
  ...hands,
  "Playpen Sans Thai",
  "Kodchasan",
  "Charmonman",
  "Srisakdi",
  "Itim",
  "Sriracha",
  "Charm",
  "Pattaya",
  "Mali",
] as const;
export type Box = {
  photo?: { data: Blob; ratio: number; name: string };
  font?: (typeof recommended)[number];
  id: string;
  text: string;
  x: number;
  y: number;
  width: number;
  angle: number;
  fs: number;
  step: number;
  tracking: number;
  ink: string;
  alpha: number;
  weight: number;
  slant: number;
  flow: number;
  seed: number;
  ml: boolean;
  pressure: boolean;
  tool: string;
  hidden: boolean;
};
export function raster(b: Box, bank: Bank, available = Infinity) {
  const canvas = document.createElement("canvas"),
    c = canvas.getContext("2d")!,
    fs = b.fs,
    f = b.flow / 100,
    rand = random(b.seed);
  const style = hands.findIndex((name) => name === b.font);
  const font = `${fs}px "${style >= 0 ? "Mali" : b.font || "Mali"}", Mali, sans-serif`;
  c.font = font;
  let x = 5,
    y = fs * 1.15,
    last = new Map(),
    drift = 0,
    items: any[] = [],
    tooWide = false;
  let consumed = 0,
    cut = -1;
  const newline = () => {
    x = 5;
    y += b.step;
    if (cut === -1 && y + fs * 0.47 > available) cut = consumed;
  };
  for (let word of tokens(b.text)) {
    if (word === "\n") {
      newline();
      consumed++;
      continue;
    }
    drift = 0.62 * drift + rand() * 0.65 * f;
    const run = split(word).map((g) => {
      const set = b.font ? undefined : bank[g];
      let p: Sample | undefined,
        source: Sample | undefined,
        l = 0,
        w = c.measureText(g).width;
      const custom = style >= 0 ? written(g, style, rand, f) : undefined;
      if (custom) p = source = custom.paths;
      if (set?.length) {
        const i = sampleIndex(set.length, last.get(g), rand());
        last.set(g, i);
        source = set[i];
        p = source;
        let m = b.ml && model(set);
        if (f && m && m.ids.includes(i))
          p = m.generate(i, random(Math.floor(rand() * 2e9)), f);
      }
      if (p) {
        let r = -Infinity;
        l = Infinity;
        for (const path of p!)
          for (const [a] of path) {
            l = Math.min(l, a);
            r = Math.max(r, a);
          }
        w = ((r - l + 21) * fs) / 180;
      }
      w = Math.max(1, w * (1 + rand() * 0.08 * f + drift * 0.045) + b.tracking);
      return { g, p, l, source, w, drift, weight: custom?.weight ?? 1 };
    });
    if (x > 5 && x + run.reduce((s, t) => s + t.w, 0) > b.width - 4) newline();
    for (let t of run) {
      if (x > 5 && x + t.w > b.width - 4) newline();
      if (t.w > b.width - 8) tooWide = true;
      items.push({ ...t, x, y });
      x += t.w;
      consumed += t.g.length;
    }
  }
  let h = Math.ceil(y + fs * 0.47),
    scale = Math.min(2, 6000 / h, Math.sqrt(12000000 / (b.width * h)));
  canvas.width = Math.ceil(b.width * scale);
  canvas.height = Math.ceil(h * scale);
  c.scale(scale, scale);
  c.font = font;
  c.fillStyle = c.strokeStyle = b.ink;
  let gaussian = () => (rand() + rand() + rand()) * 0.63;
  for (let t of items) {
    c.save();
    c.translate(
      t.x,
      t.y +
        fs *
          (t.drift * 0.05 +
            gaussian() * (style === 0 || style === 1 ? 0.116 : 0.07) * f),
    );
    c.rotate(gaussian() * (style === 0 || style === 1 ? 0.105 : 0.06) * f);
    c.transform(
      1 + gaussian() * 0.08 * f,
      0,
      -b.slant / 100 + t.drift * 0.085 + gaussian() * 0.05 * f,
      1 + gaussian() * (style === 0 || style === 1 ? 0.15 : 0.075) * f,
      0,
      0,
    );
    c.globalAlpha = Math.max(
      0.03,
      Math.min(1, (1 + gaussian() * 0.05 * f) * (b.tool === "ดินสอ" ? 0.72 : 1)),
    );
    if (t.p) {
      c.scale(fs / 180, fs / 180);
      let bend = gaussian() * (style >= 0 ? 4 : 9) * f;
      pen(
        c,
        t.p.map((path: Point[]) =>
          path.map(([a, v]) => [
            a - t.l + 9 + bend * Math.sin((v - 300) / 42),
            v - 300 + bend * 0.45 * Math.cos(a / 37),
          ]),
        ),
        b.weight *
          t.weight *
          (b.tool === "เจล"
            ? 1.3
            : b.tool === "หมึกซึม"
              ? 1.55
              : b.tool === "ดินสอ"
                ? 0.82
                : 1),
        t.source,
        b.pressure,
      );
    } else {
      c.fillText(t.g, 0, 0);
      if (b.weight > 8) {
        c.lineWidth = ((b.weight - 8) * fs) / 260;
        c.strokeText(t.g, 0, 0);
      }
    }
    c.restore();
  }
  return { canvas, h, tooWide, cut };
}
