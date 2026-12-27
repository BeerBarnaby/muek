import { expect, test } from "vitest";
import { hands, written } from "../packages/handwriting-engine/hands";

hands.forEach((name, style) => {
  test(name + " draws mixed Thai and English without font fallback", () => {
    const text = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz()-/,'กี่น้ำ";
    const parts = new Intl.Segmenter("th", { granularity: "grapheme" });
    for (const { segment } of parts.segment(text)) {
      const ink = written(segment, style, () => 0, 0);
      expect(ink?.paths.length).toBeGreaterThan(0);
      expect(ink?.paths.flat(2).every(Number.isFinite)).toBe(true);
      expect(ink?.weight).toBe(written("ก", style, () => 0, 0)?.weight);
    }
  });
});
