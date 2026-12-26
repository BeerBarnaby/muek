const graphemes = new Intl.Segmenter("th", { granularity: "grapheme" });
const words = new Intl.Segmenter("th", { granularity: "word" });
export const split = (text: string) =>
  Array.from(graphemes.segment(text.normalize("NFC")), (s) => s.segment);
export const unique = (text: string) =>
  Array.from(new Set(split(text).filter((g) => g.trim())));
export function tokens(text: string) {
  const parts = Array.from(
    words.segment(text.replace(/\r\n?/g, "\n")),
    (s) => s.segment,
  );
  return parts.flatMap((x) => x.split(/(\n)/).filter(Boolean));
}
