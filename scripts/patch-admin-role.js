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
const skip = new Set([path.join(root, "lib", "roles.ts")]);
let files = 0;

for (const file of walk(root)) {
  if (skip.has(file)) continue;
  let source = fs.readFileSync(file, "utf8");
  const original = source;

  source = source.replace(
    /roles: \["admin", "manager", "employee"\]/g,
    'roles: ["owner", "admin", "manager", "employee"]',
  );
  source = source.replace(
    /roles: \["admin", "manager"\]/g,
    'roles: ["owner", "admin", "manager"]',
  );
  source = source.replace(/roles: \["admin"\]/g, 'roles: ["owner", "admin"]');

  source = source.replace(/([\w.]+)\.role !== "admin"/g, "!isAdminRole($1.role)");
  source = source.replace(/([\w.]+)\.role === "admin"/g, "isAdminRole($1.role)");
  source = source.replace(/\brole !== "admin"/g, "!isAdminRole(role)");
  source = source.replace(/\brole === "admin"/g, "isAdminRole(role)");

  if (source === original) continue;

  if (source.includes("isAdminRole(")) {
    const importRe = /import \{([^}]+)\} from ["']@\/lib\/roles["'];?/;
    const match = source.match(importRe);
    if (match) {
      const names = new Set(
        match[1]
          .split(",")
          .map((part) => part.trim())
          .filter(Boolean),
      );
      names.add("isAdminRole");
      source = source.replace(importRe, `import { ${[...names].join(", ")} } from "@/lib/roles"`);
    } else {
      source = `import { isAdminRole } from "@/lib/roles";\n${source}`;
    }
  }

  fs.writeFileSync(file, source);
  files += 1;
}

console.log("patched", files);
