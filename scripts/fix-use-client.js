const fs = require("fs");
const path = require("path");

function walk(dir, acc = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, acc);
    else if (/\.(ts|tsx)$/.test(entry.name)) acc.push(full);
  }
  return acc;
}

const root = path.join(__dirname, "..", "src");
let fixed = 0;

for (const file of walk(root)) {
  let source = fs.readFileSync(file, "utf8");
  if (!source.includes('"use client"')) continue;

  const directive = '"use client";';
  const idx = source.indexOf(directive);
  if (idx <= 0) continue;

  // directive not at top (allow BOM / leading whitespace only)
  const before = source.slice(0, idx);
  if (!before.trim()) continue;

  source = `${directive}\n${before}${source.slice(idx + directive.length).replace(/^\s*\n/, "\n")}`;
  // remove duplicate directive if any
  const parts = source.split(directive);
  if (parts.length > 2) {
    source = directive + parts.slice(1).join("");
  }
  fs.writeFileSync(file, source);
  fixed += 1;
  console.log("fixed", path.relative(root, file));
}

console.log("fixed count", fixed);
