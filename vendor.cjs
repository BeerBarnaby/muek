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
for (const lang of ["latin", "thai"]) {
  let name = "mali-" + lang + "-400-normal.woff2";
  fs.copyFileSync(
    "node_modules/@fontsource/mali/files/" + name,
    "apps/web/public/" + name,
  );
}
