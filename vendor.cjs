const fs = require("fs");
fs.mkdirSync("apps/web/public/vendor", { recursive: true });
for (const f of [
  "pdfjs-dist/build/pdf.min.mjs",
  "pdfjs-dist/build/pdf.worker.min.mjs",
  "jspdf/dist/jspdf.umd.min.js",
  "pdfjs-dist/LICENSE",
  "jspdf/LICENSE",
])
  fs.copyFileSync(
    "node_modules/" + f,
    "apps/web/public/vendor/" +
      (f.endsWith("LICENSE") ? f.split("/")[0] + ".txt" : f.split("/").at(-1)),
  );
for (const family of [
  "playpen-sans-thai",
  "kodchasan",
  "charmonman",
  "srisakdi",
  "itim",
  "sriracha",
  "charm",
  "pattaya",
  "mali",
]) {
  const root = "node_modules/@fontsource/" + family;
  fs.copyFileSync(
    root + "/LICENSE",
    "apps/web/public/vendor/" + family + "-LICENSE.txt",
  );
  for (const lang of ["latin", "thai"]) {
    const name = family + "-" + lang + "-400-normal.woff2";
    fs.copyFileSync(root + "/files/" + name, "apps/web/public/" + name);
  }
}
