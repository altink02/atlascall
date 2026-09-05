import { readdirSync, writeFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const root = join(process.cwd(), "apps/web/src");

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.(tsx|ts|css)$/.test(name)) out.push(relative(process.cwd(), p).replace(/\\/g, "/"));
  }
  return out;
}

const files = walk(root).sort();
const groups = {};
for (const f of files) {
  const parts = f.split("/");
  const g = parts.slice(0, Math.min(4, parts.length - 1)).join("/");
  (groups[g] ??= []).push(f);
}

let md = `# AtlasCall frontend audit checklist

Generated: 2026-09-05  
Scope: \`apps/web/src\`  
Total files: **${files.length}**

## Progress legend

| Mark | Meaning |
|------|---------|
| \`[ ]\` | Not checked yet |
| \`[~]\` | In progress |
| \`[x]\` | Checked, fixed, or confirmed OK |
| \`[-]\` | Skipped (test-only / pure types / no UI) |

## Critical track

- [ ] Mobile nav always open / overlay blocking clicks
- [ ] Overlapping / unclickable buttons (z-index / stacking)
- [ ] CRM Command design polish
- [ ] App API routes (\`/api/*\`) smoke

`;

for (const g of Object.keys(groups).sort()) {
  md += `## ${g}\n\n`;
  for (const f of groups[g]) md += `- [ ] \`${f}\`\n`;
  md += "\n";
}

md += `## Session log

| Time | Files | Notes |
|------|-------|-------|
| — | — | Checklist created |

`;

writeFileSync(join(process.cwd(), "docs/FRONTEND_AUDIT_CHECKLIST.md"), md);
console.log(`Wrote checklist with ${files.length} files`);
