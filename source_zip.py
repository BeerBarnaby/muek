"""Produce a source-only copy for a fresh repository, with no hosting metadata."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
roots=['packages','tests','docs','research','e2e','apps/web/app','.github/workflows']
files=[Path(x) for x in ['worker/auth.mjs','tests/auth.mjs','wrangler.jsonc','README.md','ROADMAP.md','CHANGELOG.md','CONTRIBUTING.md','vendor.cjs','publish.cjs','source_zip.py','package.json','package-lock.json','vitest.config.mts','playwright.config.ts','.gitignore','apps/web/tsconfig.json','apps/web/next.config.mjs','apps/web/postcss.config.mjs','apps/web/public/LICENSE.txt','apps/web/public/policies.html']]
for root in roots:
    files.extend(p for p in Path(root).rglob('*') if p.suffix in {'.ts','.tsx','.cjs','.css','.md','.yml'})
with ZipFile('dist/muek-source.zip','w',ZIP_DEFLATED) as out:
    for p in sorted(files):
        out.write(p)
