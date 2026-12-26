import { describe, expect, it } from "vitest";
import { tokens, split, unique } from "../packages/thai-processing";
import { random, validate, sampleIndex } from "../packages/handwriting-engine";
import { sheet, clipped, scan, snap } from "../packages/document-editor";
describe("Thai text and samples", () => {
  it("keeps stacked marks", () => expect(split("กี่น้ำ")).toEqual(["กี่", "น้ำ"]));
  it("preserves words and line breaks", () =>
    expect(tokens("จริง ๆ\r\n\nกี่น้ำ").join("")).toBe("จริง ๆ\n\nกี่น้ำ"));
  it("deduplicates training groups", () =>
    expect(unique("กี่ กี่\nก")).toEqual(["กี่", "ก"]));
  it("reads old samples", () =>
    expect(
      validate({
        ก: [
          [
            [
              [34, 32],
              [9, 7, 0.5],
            ],
          ],
        ],
      }),
    ).toBeTruthy());
  it("reads timing and tilt", () =>
    expect(validate({ ก: [[[[34, 32, 0.55, 873, 9, -20]]]] })).toBeTruthy());
  it("rejects malformed data", () =>
    expect(() => validate({ ก: [[[[0, 2, 1.1]]]] })).toThrow());
  it("replays a seed", () => expect(random(330)()).toBe(random(330)()));
  it("avoids repeated samples", () => {
    let r = random(120),
      i = 0;
    for (let n = 0; n < 500; n++) {
      let j = sampleIndex(6, i, r());
      expect(j).not.toBe(i);
      i = j;
    }
  });
});
describe("editor", () => {
  it("snaps nearby only", () => {
    expect(snap(51, [40, 53])).toBe(53);
    expect(snap(88, [30])).toBe(88);
  });
  it("detects clipping after rotation", () => {
    let p = sheet(),
      b = p.boxes[0];
    expect(clipped(p, b, 200)).toBe(false);
    expect(clipped(p, { ...b, angle: 90 }, 200)).toBe(true);
  });
  it("finds rules", () => {
    let data = new Uint8ClampedArray(100 * 100 * 4).fill(255);
    for (let y of [15, 35, 55]) data.fill(127, y * 400, y * 400 + 400);
    let result = scan({ getImageData: () => ({ data }) } as any, 100, 100);
    expect(result.lines).toEqual([15, 35, 55]);
    expect(result.empty).toEqual([56, 100]);
  });
});
