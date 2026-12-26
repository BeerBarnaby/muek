const fs = require("node:fs");
fs.accessSync("apps/web/out/index.html");
fs.rmSync("dist", { force: true, recursive: true });
fs.cpSync("apps/web/out", "dist", { recursive: true });
require("node:child_process").execFileSync("python3", ["source_zip.py"]);
