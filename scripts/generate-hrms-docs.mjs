/**
 * Rebuild the HTML guide from live role checks, UI pages, and API routes.
 *
 *   npm run docs
 *
 * Role and page tables come from canAccessPath / navItemsFor.
 * API payloads live in docs/api-contracts.mjs. The script fails if a live
 * route method is missing from that file.
 */
import { mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { API_GROUPS } from "../docs/api-contracts.mjs";

const { ALL_ROLE_DEFINITIONS, MODULE_META, PERMISSION_ACTIONS, ROLE_CONFLICTS } = await import(
  "../src/lib/permissions/catalog.ts"
);
const { navItemsFor } = await import("../src/lib/permissions/engine.ts");
const { canAccessPath } = await import("../src/lib/permissions/routes.ts");
const { homePathForUser } = await import("../src/lib/roles.ts");

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const generatedAt = new Date().toISOString();

const PAGES = [
  { path: "/dashboard", label: "Dashboard", live: true },
  { path: "/attendance", label: "Attendance", live: true },
  { path: "/leave", label: "Leave", live: true },
  { path: "/holidays", label: "Holidays", live: true },
  { path: "/workplace", label: "Workplace", live: true },
  { path: "/careers", label: "Careers", live: true },
  { path: "/payroll", label: "Payroll", live: true },
  { path: "/finance", label: "My finances", live: true },
  { path: "/documents", label: "Documents", live: true },
  { path: "/profile", label: "Profile", live: true },
  { path: "/employees", label: "Peoples", live: true },
  { path: "/employees/emp-001", label: "Employee profile", live: true },
  { path: "/org", label: "Org chart", live: true },
  { path: "/team", label: "My Team", live: true },
  { path: "/performance/kras", label: "KRAs", live: true },
  { path: "/performance/meetings", label: "1:1s", live: true },
  { path: "/performance/skills", label: "Skills", live: true },
  { path: "/performance/growth", label: "Growth", live: true },
  { path: "/users", label: "Users & roles", live: true },
  { path: "/settings", label: "Display settings", live: true },
  { path: "/companies", label: "Companies", live: true },
  { path: "/platform/services", label: "Platform services", live: true },
  { path: "/platform/billing", label: "Platform billing", live: true },
  { path: "/platform/audit", label: "Platform audit", live: true },
  { path: "/platform/settings", label: "Platform settings", live: true },
  { path: "/m/recruitment", label: "Recruitment", live: true },
  { path: "/m/onboarding", label: "Onboarding", live: true },
  { path: "/m/expenses", label: "Expenses", live: true },
  { path: "/m/learning", label: "Learning", live: true },
  { path: "/m/assets", label: "Assets", live: true },
  { path: "/m/helpdesk", label: "Helpdesk", live: true },
  { path: "/m/reports", label: "Reports", live: true },
  { path: "/m/compliance", label: "Compliance", live: true },
  { path: "/m/workflows", label: "Workflows", live: true },
  { path: "/m/audit", label: "Audit module", live: true },
];

const SCREEN_APIS = [
  { screen: "App shell", path: "every signed-in page", apis: ["GET /api/auth/me", "POST /api/auth/logout", "GET /api/theme", "PATCH /api/theme", "GET /api/notifications", "PATCH /api/notifications", "GET /api/settings", "GET /api/employees"] },
  { screen: "Sign in", path: "/login", apis: ["GET /api/companies/portal", "GET /api/auth/demo-users", "POST /api/auth/login", "POST /api/auth/signup", "POST /api/auth/otp/send", "POST /api/auth/otp/verify"] },
  { screen: "Careers", path: "/careers", apis: ["GET /api/careers", "POST /api/careers"] },
  { screen: "Dashboard", path: "/dashboard", apis: ["GET /api/auth/me", "GET /api/leave", "GET /api/attendance", "GET /api/payroll", "GET /api/holidays", "GET /api/board", "POST /api/board", "GET /api/praise", "POST /api/praise", "GET /api/employees"] },
  { screen: "Attendance", path: "/attendance", apis: ["GET /api/attendance", "POST /api/attendance", "PATCH /api/attendance", "POST /api/workplace"] },
  { screen: "Leave", path: "/leave", apis: ["GET /api/leave", "POST /api/leave", "PATCH /api/leave"] },
  { screen: "Holidays", path: "/holidays", apis: ["GET /api/holidays"] },
  { screen: "Payroll", path: "/payroll", apis: ["GET /api/payroll", "GET /api/payroll/:id", "GET /api/payroll/salary", "POST /api/payroll/salary", "GET /api/payroll/runs", "POST /api/payroll/runs", "GET /api/payroll/runs/:id", "POST /api/payroll/runs/:id", "GET /api/payroll/runs/:id/ach", "GET /api/payroll/ach/settings", "PUT /api/payroll/ach/settings", "PUT /api/payroll/ach/bank", "POST /api/payroll/ach/sample"] },
  { screen: "My finances", path: "/finance", apis: ["GET /api/finance"] },
  { screen: "Documents", path: "/documents", apis: ["GET /api/documents", "POST /api/documents", "PATCH /api/documents", "DELETE /api/documents", "GET /api/documents/:id"] },
  { screen: "Profile", path: "/profile", apis: ["GET /api/auth/me", "GET /api/employees/:id", "PATCH /api/employees/:id"] },
  { screen: "Peoples", path: "/employees", apis: ["GET /api/employees"] },
  { screen: "Employee profile", path: "/employees/:id", apis: ["GET /api/employees/:id", "PATCH /api/employees/:id", "GET /api/attendance"] },
  { screen: "Org chart", path: "/org", apis: ["GET /api/org", "PATCH /api/org", "POST /api/org"] },
  { screen: "My Team", path: "/team", apis: ["GET /api/team"] },
  { screen: "Performance", path: "/performance/*", apis: ["GET /api/performance", "POST /api/performance", "PATCH /api/performance"] },
  { screen: "Users & roles", path: "/users", apis: ["GET /api/users", "POST /api/users"] },
  { screen: "Display settings", path: "/settings", apis: ["GET /api/settings", "PATCH /api/settings"] },
  { screen: "Companies", path: "/companies", apis: ["GET /api/companies", "POST /api/companies", "GET /api/companies/:id", "PATCH /api/companies/:id", "GET /api/platform/overview"] },
  { screen: "Platform services", path: "/platform/services", apis: ["GET /api/platform/services", "POST /api/platform/services"] },
  { screen: "Platform billing", path: "/platform/billing", apis: ["GET /api/platform/overview"] },
  { screen: "Platform audit", path: "/platform/audit", apis: ["GET /api/platform/audit"] },
  { screen: "Platform settings", path: "/platform/settings", apis: ["GET /api/platform/settings", "POST /api/platform/settings"] },
  { screen: "Work modules", path: "/m/*", apis: ["GET /api/modules/:slug", "POST /api/modules/:slug"] },
];

function esc(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function jsonBlock(value) {
  if (value == null) return "<p class=\"muted\">No request body.</p>";
  if (typeof value === "string") return `<pre>${esc(value)}</pre>`;
  return `<pre>${esc(JSON.stringify(value, null, 2))}</pre>`;
}

function canonPath(value) {
  return String(value).split("?")[0].replace(/\/$/, "") || "/";
}

function walkRoutes(dir, acc = []) {
  for (const name of readdirSync(dir)) {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) walkRoutes(full, acc);
    else if (name === "route.ts" || name === "route.js") acc.push(full);
  }
  return acc;
}

function liveApiCalls() {
  const apiRoot = path.join(root, "src", "app", "api");
  const calls = [];
  for (const file of walkRoutes(apiRoot)) {
    const rel = path.relative(path.join(root, "src", "app"), file).replaceAll("\\", "/");
    const parts = rel.split("/").slice(0, -1).map((part) => (part.startsWith("[") && part.endsWith("]") ? `:${part.slice(1, -1)}` : part));
    const routePath = `/${parts.join("/")}`;
    const source = readFileSync(file, "utf8");
    for (const match of source.matchAll(/export (?:async )?function (GET|POST|PUT|PATCH|DELETE)\b/g)) {
      calls.push({ method: match[1], path: routePath, file: rel });
    }
  }
  return calls.sort((a, b) => `${a.path} ${a.method}`.localeCompare(`${b.path} ${b.method}`));
}

function documentedApiCalls() {
  return API_GROUPS.flatMap((group) =>
    group.endpoints.map((endpoint) => ({
      method: endpoint.method,
      path: canonPath(endpoint.path),
      group: group.title,
    })),
  );
}

const liveCalls = liveApiCalls();
const documented = documentedApiCalls();
const liveKeys = new Set(liveCalls.map((item) => `${item.method} ${item.path}`));
const docKeys = new Set(documented.map((item) => `${item.method} ${item.path}`));
const missingDocs = liveCalls.filter((item) => !docKeys.has(`${item.method} ${item.path}`));
const staleDocs = documented.filter((item) => !liveKeys.has(`${item.method} ${item.path}`));
if (missingDocs.length || staleDocs.length) {
  for (const item of missingDocs) console.error(`Missing API contract: ${item.method} ${item.path} (${item.file})`);
  for (const item of staleDocs) console.error(`Stale API contract: ${item.method} ${item.path}`);
  process.exit(1);
}

const roles = [...ALL_ROLE_DEFINITIONS].sort((a, b) => b.rank - a.rank);

const pageMatrix = roles.map((role) => {
  const user = { role: role.id, roles: [role.id] };
  return {
    role,
    home: homePathForUser(user),
    pages: PAGES.map((page) => ({
      ...page,
      allowed: canAccessPath(page.path, user),
    })),
    nav: navItemsFor([role.id]).map((item) => item.label),
  };
});

const moduleIds = Object.keys(MODULE_META);

const systemRoleCount = roles.filter((role) => role.category === "system").length;
const customRoleCount = roles.filter((role) => role.category === "custom").length;

function rolePermissionRows(role) {
  return moduleIds.flatMap((id) => {
    const mod = role.modules[id];
    if (!mod) return [];
    return [
      {
        module: MODULE_META[id].label,
        actions: PERMISSION_ACTIONS.filter((action) => mod.actions[action]),
        scope: mod.dataScope,
      },
    ];
  });
}

function actionPills(actions) {
  if (!actions.length) return `<span class="muted">none</span>`;
  return actions.map((action) => `<span class="act act-${esc(action)}">${esc(action)}</span>`).join("");
}

function rolePermissionListHtml() {
  const overview = roles
    .map((role, index) => {
      const grants = rolePermissionRows(role);
      return `<tr>
        <td>${index + 1}</td>
        <th><a href="#role-${esc(role.id)}">${esc(role.label)}</a><div class="muted"><code>${esc(role.id)}</code></div></th>
        <td>${role.rank}</td>
        <td>${grants.length}</td>
        <td>${esc(role.blurb)}</td>
      </tr>`;
    })
    .join("");
  const jump = roles
    .map((role, index) => `<a href="#role-${esc(role.id)}">${index + 1}. ${esc(role.label)}</a>`)
    .join("");
  const cards = roles
    .map((role, index) => {
      const grants = rolePermissionRows(role);
      const search = [
        role.label,
        role.id,
        role.blurb,
        role.category,
        String(role.rank),
        ...grants.flatMap((grant) => [grant.module, grant.scope, ...grant.actions]),
      ].join(" ");
      const rows = grants
        .map(
          (grant) => `<tr>
            <th>${esc(grant.module)}</th>
            <td class="acts">${actionPills(grant.actions)}</td>
            <td><span class="scope">${esc(grant.scope)}</span></td>
          </tr>`,
        )
        .join("");
      return `<article class="rolecard" id="role-${esc(role.id)}" data-search="${esc(search)}">
        <div class="rolecardhead">
          <span class="rolebadge">${index + 1}</span>
          <div>
            <h3>${esc(role.label)}</h3>
            <p class="rolemeta"><code>${esc(role.id)}</code> <span class="pill">${esc(role.category)}</span> <span class="pill">rank ${role.rank}</span> <span class="pill">${grants.length} modules</span></p>
            <p class="muted">${esc(role.blurb)}</p>
          </div>
        </div>
        <div class="tablescroll">
          <table>
            <thead><tr><th>Module</th><th>Actions</th><th>Scope</th></tr></thead>
            <tbody>${rows || `<tr><td colspan="3" class="muted">No module grants</td></tr>`}</tbody>
          </table>
        </div>
      </article>`;
    })
    .join("");
  return `
    <div class="rolehero">
      <div class="stat"><strong>${roles.length}</strong><span>Roles in this application</span></div>
      <div class="stat"><strong>${moduleIds.length}</strong><span>Modules a role can grant</span></div>
      <div class="stat"><strong>${PERMISSION_ACTIONS.length}</strong><span>Actions on each module</span></div>
    </div>
    <div class="note rolelegend">
      <p><strong>How to read a grant.</strong> Actions are ${PERMISSION_ACTIONS.map((action) => `<span class="act act-${esc(action)}">${esc(action)}</span>`).join(" ")}. Scope is how wide the role can see: own, reporting, team, department, location, entity, organization. A person may hold several roles; access is the union of those grants.</p>
      <p class="muted">These pairs cannot be combined: ${ROLE_CONFLICTS.map((item) => `<code>${esc(item.a)}</code> + <code>${esc(item.b)}</code> (${esc(item.reason)})`).join("; ")}.</p>
    </div>
    <div class="roletools">
      <input id="role-filter" type="search" placeholder="Search role, module, action, or scope" />
      <p id="role-count" class="muted">Showing ${roles.length} of ${roles.length} roles</p>
    </div>
    <nav class="rolejump" aria-label="Jump to a role">${jump}</nav>
    <h3>Role index</h3>
    <div class="scroll roleindex">
      <table>
        <thead><tr><th>#</th><th>Role</th><th>Rank</th><th>Modules</th><th>Purpose</th></tr></thead>
        <tbody>${overview}</tbody>
      </table>
    </div>
    <div class="rolegrid">${cards}</div>`;
}

function rolePermissionListMarkdown() {
  const lines = [
    "# Roles available in this application",
    "",
    customRoleCount
      ? `This application has **${roles.length} roles**: ${systemRoleCount} system roles and ${customRoleCount} custom role templates. Each role below lists the module permissions it holds. A person may hold several roles; access is the union of those grants.`
      : `This application has **${roles.length} roles**. Each role below lists the module permissions it holds. A person may hold several roles; access is the union of those grants.`,
    "",
    "Actions are view, create, edit, delete, approve, reject, export, import, and configure. Scope is how wide the role can see: own, reporting, team, department, location, entity, or organization.",
    "",
    "These pairs cannot be combined:",
    ...ROLE_CONFLICTS.map((item) => `- \`${item.a}\` + \`${item.b}\` (${item.reason})`),
    "",
    "This file is generated from the live permission catalog. Rebuild with `npm run docs`.",
    "",
  ];
  roles.forEach((role, index) => {
    lines.push(`## ${index + 1}. ${role.label}`);
    lines.push("");
    lines.push(`- Id: \`${role.id}\``);
    lines.push(`- Kind: ${role.category}`);
    lines.push(`- Rank: ${role.rank}`);
    lines.push(`- Purpose: ${role.blurb}`);
    lines.push("- Permissions:");
    for (const grant of rolePermissionRows(role)) {
      lines.push(
        `  - **${grant.module}**: ${grant.actions.join(", ") || "none"} (scope: ${grant.scope})`,
      );
    }
    lines.push("");
  });
  return `${lines.join("\n")}\n`;
}

function svgLabel(x, y, w, h, title, sub = "") {
  return `<foreignObject x="${x}" y="${y}" width="${w}" height="${h}"><div xmlns="http://www.w3.org/1999/xhtml" class="svgtxt"><strong>${esc(title)}</strong>${sub ? `<span>${esc(sub)}</span>` : ""}</div></foreignObject>`;
}

function svgOval(x, y, w, h, title, sub, fill) {
  return `<ellipse cx="${x + w / 2}" cy="${y + h / 2}" rx="${w / 2}" ry="${h / 2}" fill="${fill}" stroke="#9a3412" stroke-width="1.3"/>${svgLabel(x + 12, y + 5, w - 24, h - 10, title, sub)}`;
}

function svgRect(x, y, w, h, title, sub, fill = "#fff7ed", stroke = "#c2410c") {
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="7" fill="${fill}" stroke="${stroke}" stroke-width="1.3"/>${svgLabel(x + 6, y + 3, w - 12, h - 6, title, sub)}`;
}

function svgDiamond(cx, cy, w, h, title) {
  const points = `${cx},${cy - h / 2} ${cx + w / 2},${cy} ${cx},${cy + h / 2} ${cx - w / 2},${cy}`;
  return `<polygon points="${points}" fill="#fffbeb" stroke="#b45309" stroke-width="1.3"/>${svgLabel(cx - w / 2 + 18, cy - 12, w - 36, 24, title)}`;
}

function svgArrow(id, x1, y1, x2, y2, label = "") {
  const midX = (x1 + x2) / 2;
  const midY = (y1 + y2) / 2;
  const text = label
    ? `<text x="${midX + 6}" y="${midY - 3}" class="edgelabel">${esc(label)}</text>`
    : "";
  return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#9a3412" stroke-width="1.4" marker-end="url(#${id})"/>${text}`;
}

function svgPath(id, d, label = "", lx = 0, ly = 0) {
  const text = label ? `<text x="${lx}" y="${ly}" class="edgelabel">${esc(label)}</text>` : "";
  return `<path d="${d}" fill="none" stroke="#9a3412" stroke-width="1.4" marker-end="url(#${id})"/>${text}`;
}

function svgJoin(d) {
  return `<path d="${d}" fill="none" stroke="#9a3412" stroke-width="1.4"/>`;
}

function flowFigure(id, title, width, height, body, wide = false) {
  return `<figure class="diagram${wide ? " wide" : ""}">
    <figcaption>${esc(title)}</figcaption>
    <svg class="flowsvg" viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(title)}">
      <defs><marker id="${id}" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="#9a3412"/></marker></defs>
      ${body}
    </svg>
  </figure>`;
}

function masterFlowDiagram() {
  const id = "arr-master";
  return flowFigure(
    id,
    "How the application flows",
    880,
    910,
    `
    ${svgOval(340, 8, 180, 36, "Start", "Open Orange Star HRMS", "#ffedd5")}
    ${svgArrow(id, 430, 44, 430, 58)}
    ${svgRect(300, 58, 260, 38, "Request a page or /api/...", "Browser sends the session cookie")}
    ${svgArrow(id, 430, 96, 430, 110)}
    ${svgDiamond(430, 148, 190, 68, "Session valid?")}
    ${svgPath(id, "M335,148 H118 V184", "No", 190, 140)}
    ${svgRect(28, 184, 180, 38, "Not signed in", "Pages go to /login. APIs 401", "#fff1f2", "#be123c")}
    ${svgArrow(id, 118, 222, 118, 236)}
    ${svgRect(28, 236, 180, 38, "Sign in at /login", "POST /api/auth/login sets cookie")}
    ${svgArrow(id, 118, 274, 118, 290)}
    ${svgDiamond(118, 328, 160, 64, "Login accepted?")}
    ${svgPath(id, "M38,328 H18 V368", "No", 20, 320)}
    ${svgRect(12, 368, 156, 34, "Stay on login", "Show the error message", "#fff1f2", "#be123c")}
    ${svgPath(id, "M198,328 H430 V400", "Yes", 280, 320)}
    ${svgArrow(id, 430, 182, 430, 400, "Yes")}
    ${svgRect(300, 400, 260, 38, "Union every assigned role", "Access is the combination of roles")}
    ${svgArrow(id, 430, 438, 430, 452)}
    ${svgDiamond(430, 490, 184, 68, "Page or API call?")}
    ${svgPath(id, "M338,490 H250 V518", "Page", 268, 482)}
    ${svgDiamond(250, 554, 156, 64, "canAccessPath?")}
    ${svgPath(id, "M172,554 H96 V590", "No", 112, 546)}
    ${svgRect(12, 590, 148, 36, "Blocked page", "Not part of your roles", "#fff1f2", "#be123c")}
    ${svgArrow(id, 250, 586, 250, 606, "Yes")}
    ${svgRect(180, 606, 168, 36, "Open the screen", "Sidebar shows allowed menus")}
    ${svgArrow(id, 264, 642, 264, 656)}
    ${svgRect(180, 656, 168, 36, "Screen calls its APIs", "Same session cookie")}
    ${svgPath(id, "M522,490 H610 V518", "API", 548, 482)}
    ${svgDiamond(610, 554, 156, 64, "Role allowed?")}
    ${svgPath(id, "M688,554 H780 V590", "No", 716, 546)}
    ${svgRect(716, 590, 148, 36, "403 FORBIDDEN", "Role cannot use this API", "#fff1f2", "#be123c")}
    ${svgArrow(id, 610, 586, 610, 606, "Yes")}
    ${svgDiamond(610, 640, 156, 64, "Same company?")}
    ${svgPath(id, "M688,640 H780 V676", "No", 716, 632)}
    ${svgRect(716, 676, 148, 36, "404 NOT_FOUND", "Other company looks missing", "#fff1f2", "#be123c")}
    ${svgArrow(id, 610, 672, 610, 692, "Yes")}
    ${svgRect(526, 692, 160, 36, "Run the handler", "Read or write company data")}
    ${svgJoin("M264,692 V756 H430")}
    ${svgJoin("M606,728 V756 H430")}
    ${svgArrow(id, 430, 756, 430, 770)}
    ${svgRect(300, 770, 260, 38, "Return the result", "HTML page, JSON body, or ACH file")}
    ${svgArrow(id, 430, 808, 430, 822)}
    ${svgOval(340, 822, 180, 40, "End", "Response is shown", "#dcfce7")}
    `,
    true,
  );
}

function signInFlowDiagram() {
  const id = "arr-signin";
  return flowFigure(
    id,
    "Sign-in flow",
    600,
    600,
    `
    ${svgOval(215, 8, 170, 36, "Start", "Open /login", "#ffedd5")}
    ${svgArrow(id, 300, 44, 300, 58)}
    ${svgRect(185, 58, 230, 38, "Load portal branding", "Optional ?company= loads portal API")}
    ${svgArrow(id, 300, 96, 300, 110)}
    ${svgDiamond(300, 148, 168, 64, "Demo login on?")}
    ${svgPath(id, "M216,148 H86 V184", "Yes", 124, 140)}
    ${svgRect(12, 184, 148, 34, "Show demo users", "GET demo-users")}
    ${svgJoin("M86,218 V240 H300")}
    ${svgArrow(id, 300, 180, 300, 240, "No")}
    ${svgRect(185, 240, 230, 36, "Enter email and password", "Or pick a demo account")}
    ${svgArrow(id, 300, 276, 300, 290)}
    ${svgRect(185, 290, 230, 36, "POST /api/auth/login", "Demo or Supabase credentials")}
    ${svgArrow(id, 300, 326, 300, 340)}
    ${svgDiamond(300, 378, 172, 64, "Credentials valid?")}
    ${svgPath(id, "M214,378 H86 V414", "No", 124, 370)}
    ${svgRect(12, 414, 148, 36, "Sign-in failed", "401 or 403 not linked", "#fff1f2", "#be123c")}
    ${svgArrow(id, 300, 410, 300, 430, "Yes")}
    ${svgRect(185, 430, 230, 36, "Set session cookie", "Response includes user and homePath")}
    ${svgArrow(id, 300, 466, 300, 480)}
    ${svgRect(185, 480, 230, 36, "Open homePath", "Highest role that can open a page")}
    ${svgArrow(id, 300, 516, 300, 530)}
    ${svgOval(215, 530, 170, 40, "End", "Signed-in shell loads", "#dcfce7")}
    `,
  );
}

function leaveFlowDiagram() {
  const id = "arr-leave";
  return flowFigure(
    id,
    "Leave flow",
    600,
    590,
    `
    ${svgOval(215, 8, 170, 36, "Start", "Employee opens Leave", "#ffedd5")}
    ${svgArrow(id, 300, 44, 300, 58)}
    ${svgRect(185, 58, 230, 36, "GET /api/leave", "Balances, requests, and approvals")}
    ${svgArrow(id, 300, 94, 300, 108)}
    ${svgRect(185, 108, 230, 36, "Apply with dates and reason", "Form defaults to today, Asia/Kolkata")}
    ${svgArrow(id, 300, 144, 300, 158)}
    ${svgRect(185, 158, 230, 36, "POST /api/leave", "Creates a pending request")}
    ${svgArrow(id, 300, 194, 300, 208)}
    ${svgDiamond(300, 246, 168, 64, "Approver decides?")}
    ${svgPath(id, "M216,246 H86 V282", "Waiting", 112, 238)}
    ${svgRect(12, 282, 148, 34, "Stays pending", "Visible in Approvals")}
    ${svgArrow(id, 300, 278, 300, 298, "Yes")}
    ${svgRect(185, 298, 230, 36, "PATCH /api/leave", "Approve, reject, or cancel")}
    ${svgArrow(id, 300, 334, 300, 348)}
    ${svgDiamond(300, 386, 156, 64, "Approved?")}
    ${svgPath(id, "M222,386 H86 V422", "No", 124, 378)}
    ${svgRect(12, 422, 148, 36, "Rejected or cancelled", "Balance is not consumed", "#fff1f2", "#be123c")}
    ${svgArrow(id, 300, 418, 300, 438, "Yes")}
    ${svgRect(185, 438, 230, 36, "Mark attendance and calendar", "Approved dates show as leave")}
    ${svgArrow(id, 300, 474, 300, 488)}
    ${svgOval(215, 488, 170, 40, "End", "Request stays on file", "#dcfce7")}
    `,
  );
}

function attendanceFlowDiagram() {
  const id = "arr-att";
  return flowFigure(
    id,
    "Attendance flow",
    700,
    600,
    `
    ${svgOval(245, 8, 170, 36, "Start", "Open Attendance", "#ffedd5")}
    ${svgArrow(id, 330, 44, 330, 58)}
    ${svgRect(215, 58, 230, 36, "GET /api/attendance", "Current month. meta.asOf is today")}
    ${svgArrow(id, 330, 94, 330, 108)}
    ${svgDiamond(330, 146, 172, 64, "Clock or request?")}
    ${svgPath(id, "M244,146 H100 V182", "Clock", 140, 138)}
    ${svgRect(16, 182, 168, 36, "POST clock in or out", "Also WFH or on duty")}
    ${svgPath(id, "M416,146 H500 V182", "Request", 430, 138)}
    ${svgRect(416, 182, 168, 36, "POST action request", "Date defaults to today")}
    ${svgArrow(id, 500, 218, 500, 234)}
    ${svgDiamond(500, 272, 164, 64, "Approver decides?")}
    ${svgPath(id, "M582,272 H640 V308", "No", 596, 264)}
    ${svgRect(596, 308, 92, 34, "Pending", "Wait for review", "#fff1f2", "#be123c")}
    ${svgArrow(id, 500, 304, 500, 344, "Yes")}
    ${svgRect(416, 344, 168, 36, "PATCH /api/attendance", "Approve or reject")}
    ${svgJoin("M100,218 V408 H330")}
    ${svgJoin("M500,380 V408 H330")}
    ${svgArrow(id, 330, 408, 330, 424)}
    ${svgRect(215, 424, 230, 36, "Update the month log", "Counts include days through today")}
    ${svgArrow(id, 330, 460, 330, 476)}
    ${svgOval(245, 476, 170, 40, "End", "Current month is shown", "#dcfce7")}
    `,
  );
}

function payrollFlowDiagram() {
  const id = "arr-pay";
  return flowFigure(
    id,
    "Payroll, maker-checker, and ACH flow",
    660,
    780,
    `
    ${svgOval(240, 8, 180, 36, "Start", "Open Payroll", "#ffedd5")}
    ${svgArrow(id, 330, 44, 330, 58)}
    ${svgRect(215, 58, 230, 38, "Maker proposes salary", "Payroll Admin")}
    ${svgArrow(id, 330, 96, 330, 110)}
    ${svgDiamond(330, 148, 188, 66, "Checker approves change?")}
    ${svgPath(id, "M236,148 H108 V184", "No", 148, 140)}
    ${svgRect(12, 184, 168, 34, "Salary unchanged", "Maker can propose again", "#fff1f2", "#be123c")}
    ${svgArrow(id, 330, 181, 330, 200, "Yes")}
    ${svgRect(215, 200, 230, 38, "Salary updated", "Payroll Approver or Finance Manager")}
    ${svgArrow(id, 330, 238, 330, 252)}
    ${svgDiamond(330, 290, 184, 64, "Every salary verified?")}
    ${svgPath(id, "M238,290 H108 V326", "No", 148, 282)}
    ${svgRect(12, 326, 176, 34, "Pay run stays blocked", "422 SALARY_NOT_VERIFIED", "#fff1f2", "#be123c")}
    ${svgArrow(id, 330, 322, 330, 342, "Yes")}
    ${svgRect(215, 342, 230, 36, "Maker creates draft run", "POST /api/payroll/runs")}
    ${svgArrow(id, 330, 378, 330, 392)}
    ${svgDiamond(330, 430, 204, 66, "Different checker approves?")}
    ${svgPath(id, "M228,430 H108 V466", "No", 148, 422)}
    ${svgRect(12, 466, 176, 34, "Run stays draft", "Preparer cannot approve", "#fff1f2", "#be123c")}
    ${svgArrow(id, 330, 463, 330, 482, "Yes")}
    ${svgRect(215, 482, 230, 36, "Status: approved", "Bank details must be ready")}
    ${svgArrow(id, 330, 518, 330, 532)}
    ${svgRect(215, 532, 230, 36, "Generate NACHA ACH file", "GET download after generate_ach")}
    ${svgArrow(id, 330, 568, 330, 582)}
    ${svgRect(215, 582, 230, 36, "Mark file sent to bank", "Record the bank upload reference")}
    ${svgArrow(id, 330, 618, 330, 632)}
    ${svgRect(215, 632, 230, 36, "Checker releases the run", "Bank confirmation closes the cycle")}
    ${svgArrow(id, 330, 668, 330, 682)}
    ${svgRect(195, 682, 270, 38, "Payslip and finance history", "Earlier cycles through this month stay on file", "#f0fdf4", "#166534")}
    ${svgArrow(id, 330, 720, 330, 734)}
    ${svgOval(240, 734, 180, 36, "End", "Pay run status is released", "#dcfce7")}
    `,
    true,
  );
}

function documentsFlowDiagram() {
  const id = "arr-doc";
  return flowFigure(
    id,
    "Documents and finance records",
    580,
    560,
    `
    ${svgOval(205, 8, 170, 36, "Start", "Open Documents", "#ffedd5")}
    ${svgArrow(id, 290, 44, 290, 58)}
    ${svgRect(175, 58, 230, 36, "Employee uploads a file", "POST /api/documents · pending")}
    ${svgArrow(id, 290, 94, 290, 108)}
    ${svgDiamond(290, 146, 156, 64, "HR reviews?")}
    ${svgPath(id, "M368,146 H470 V184", "No", 400, 138)}
    ${svgRect(412, 184, 156, 34, "Stays pending", "Wait for HR review", "#fff1f2", "#be123c")}
    ${svgArrow(id, 290, 178, 290, 198, "Yes")}
    ${svgRect(175, 198, 230, 36, "PATCH /api/documents", "Approve or reject")}
    ${svgArrow(id, 290, 234, 290, 248)}
    ${svgDiamond(290, 286, 148, 64, "Approved?")}
    ${svgPath(id, "M216,286 H92 V322", "No", 128, 278)}
    ${svgRect(12, 322, 156, 36, "Rejected", "Employee can upload again", "#fff1f2", "#be123c")}
    ${svgArrow(id, 290, 318, 290, 338, "Yes")}
    ${svgRect(175, 338, 230, 36, "File stays in the vault", "Records remain after the month")}
    ${svgArrow(id, 290, 374, 290, 388)}
    ${svgRect(175, 388, 230, 36, "GET /api/finance", "Current cycle plus earlier payslips")}
    ${svgArrow(id, 290, 424, 290, 440)}
    ${svgOval(205, 440, 170, 36, "End", "History stays available", "#dcfce7")}
    `,
  );
}

function usersFlowDiagram() {
  const id = "arr-user";
  return flowFigure(
    id,
    "Create a user and combine roles",
    620,
    600,
    `
    ${svgOval(225, 8, 170, 36, "Start", "Open Users and roles", "#ffedd5")}
    ${svgArrow(id, 310, 44, 310, 58)}
    ${svgDiamond(310, 96, 176, 64, "Can manage users?")}
    ${svgPath(id, "M222,96 H86 V134", "No", 128, 88)}
    ${svgRect(12, 134, 148, 36, "Page blocked", "HR Head or Company Admin", "#fff1f2", "#be123c")}
    ${svgArrow(id, 310, 128, 310, 148, "Yes")}
    ${svgRect(195, 148, 230, 36, "POST /api/users", "Creates login and employee if needed")}
    ${svgArrow(id, 310, 184, 310, 198)}
    ${svgRect(195, 198, 230, 36, "Assign one or more roles", "Example: employee + HR")}
    ${svgArrow(id, 310, 234, 310, 248)}
    ${svgDiamond(310, 286, 196, 66, "Maker-checker conflict?")}
    ${svgPath(id, "M212,286 H86 V324", "Yes", 124, 278)}
    ${svgRect(12, 324, 160, 36, "Save rejected", "Maker and checker stay apart", "#fff1f2", "#be123c")}
    ${svgArrow(id, 310, 319, 310, 340, "No")}
    ${svgRect(195, 340, 230, 36, "User can sign in", "Password login uses the new account")}
    ${svgArrow(id, 310, 376, 310, 390)}
    ${svgRect(195, 390, 230, 36, "Sidebar is the union of roles", "A page opens if any role allows it")}
    ${svgArrow(id, 310, 426, 310, 442)}
    ${svgOval(225, 442, 170, 40, "End", "Person sees allowed pages", "#dcfce7")}
    `,
  );
}

function roleTree() {
  return `<ol class="ranklist">${pageMatrix
    .map(
      ({ role, home }) =>
        `<li><span class="rank">${role.rank}</span><div><strong>${esc(role.label)}</strong> <code>${esc(role.id)}</code><div class="muted">${esc(role.blurb)} Home: <code>${esc(home)}</code></div></div></li>`,
    )
    .join("")}</ol>`;
}

function uiTreeHtml() {
  return `<ul class="uitree">
    <li><code>/login</code> Compact sign-in that stays within the screen. The product name shows once until a company is chosen; that company hub and legal name then show once. Demo users open inside the form. Light and dark mode on this page stay with the sign-in screen.</li>
    <li><code>/dashboard</code> Inbox, attendance, latest net pay, holidays, praise, and announcements. Latest net pay is the last processed payslip, shown once in the metric row with its pay period.</li>
    <li>Workspace
      <ul>
        <li><code>/attendance</code> Clock, log, calendar, requests</li>
        <li><code>/leave</code> Apply, balances, approvals</li>
        <li><code>/holidays</code> Holiday calendar</li>
        <li><code>/payroll</code> Payslips, salary setup, pay run and ACH</li>
        <li><code>/finance</code> Pay history, bank, statutory, identity files</li>
        <li><code>/documents</code> Own files or HR vault</li>
        <li><code>/profile</code> Own employee record</li>
      </ul>
    </li>
    <li>People
      <ul>
        <li><code>/employees</code> Directory</li>
        <li><code>/employees/:id</code> Employee dossier</li>
        <li><code>/org</code> Org chart</li>
        <li><code>/team</code> Team attendance calendar</li>
      </ul>
    </li>
    <li>Performance
      <ul>
        <li><code>/performance</code> Redirects to KRAs</li>
        <li><code>/performance/kras</code> KRAs</li>
        <li><code>/performance/meetings</code> 1:1s</li>
        <li><code>/performance/skills</code> Skills</li>
        <li><code>/performance/growth</code> Growth plans</li>
      </ul>
    </li>
    <li>Administration
      <ul>
        <li><code>/users</code> Users and roles</li>
        <li><code>/settings</code> Display settings</li>
      </ul>
    </li>
    <li>Platform, Super Admin only
      <ul>
        <li><code>/companies</code></li>
        <li><code>/platform/services</code></li>
        <li><code>/platform/billing</code></li>
        <li><code>/platform/audit</code></li>
        <li><code>/platform/settings</code></li>
      </ul>
    </li>
    <li>Work modules <code>/m/:slug</code> — recruitment, onboarding, expenses, learning, assets, helpdesk, reports, compliance, workflows, audit</li>
  </ul>`;
}

function apiTreeHtml() {
  return `<ul class="uitree">${API_GROUPS.map(
    (group) => `<li>${esc(group.title)}<ul>${group.endpoints
      .map((endpoint) => `<li><span class="pill">${esc(endpoint.method)}</span> <code>${esc(endpoint.path)}</code> — ${esc(endpoint.summary)}</li>`)
      .join("")}</ul></li>`,
  ).join("")}</ul>`;
}

const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Orange Star HRMS — application guide</title>
  <style>
    :root { --ink:#1c1917; --muted:#57534e; --line:#e7e5e4; --paper:#fffaf5; --card:#fff; --accent:#9a3412; --ok:#166534; --no:#9f1239; }
    * { box-sizing: border-box; }
    body { margin: 0; font: 15px/1.5 "Segoe UI", sans-serif; color: var(--ink); background: var(--paper); }
    header { padding: 22px 28px 16px; border-bottom: 1px solid var(--line); background: #fff; position: sticky; top: 0; z-index: 4; }
    header h1 { margin: 0 0 6px; font-size: 26px; }
    header p { margin: 0; color: var(--muted); }
    nav.toc { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 14px; }
    nav.toc a { color: var(--accent); text-decoration: none; border: 1px solid #fed7aa; background: #fff7ed; border-radius: 999px; padding: 4px 10px; font-size: 13px; }
    main { padding: 24px 28px 64px; max-width: 1480px; }
    section { margin: 28px 0 40px; scroll-margin-top: 168px; }
    h2 { margin: 0 0 10px; font-size: 22px; }
    h3 { margin: 18px 0 8px; font-size: 16px; }
    .muted { color: var(--muted); }
    .note { background: #fff; border: 1px solid var(--line); border-radius: 14px; padding: 12px 14px; }
    .diagrams { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
    .diagram { background: var(--card); border: 1px solid var(--line); border-radius: 12px; padding: 10px 12px; margin: 0; overflow: auto; }
    .diagram.wide { grid-column: 1 / -1; }
    .diagram figcaption { font-weight: 700; margin-bottom: 6px; font-size: 14px; }
    .flowsvg { width: min(100%, 520px); height: auto; display: block; margin: 0 auto; background: #fffaf5; border-radius: 10px; }
    .diagram.wide .flowsvg { width: min(100%, 760px); }
    .svgtxt { font: 10px/1.2 "Segoe UI", sans-serif; color: #1c1917; text-align: center; }
    .svgtxt strong { display: block; font-size: 11px; }
    .svgtxt span { display: block; color: #57534e; margin-top: 1px; }
    .edgelabel { font: 700 10px "Segoe UI", sans-serif; fill: #9a3412; }
    .legend { display: flex; flex-wrap: wrap; gap: 10px; margin: 0 0 14px; }
    .legend span { display: inline-flex; align-items: center; gap: 6px; background: #fff; border: 1px solid var(--line); border-radius: 999px; padding: 4px 10px; font-size: 13px; }
    .swatch { width: 14px; height: 14px; border: 1px solid #9a3412; display: inline-block; }
    .swatch.oval { border-radius: 999px; background: #ffedd5; }
    .swatch.proc { border-radius: 3px; background: #fff7ed; }
    .swatch.dec { transform: rotate(45deg); background: #fffbeb; border-color: #b45309; }
    .swatch.bad { border-radius: 3px; background: #fff1f2; border-color: #be123c; }
    .ranklist { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; }
    .ranklist li { display: grid; grid-template-columns: 52px 1fr; gap: 10px; background: #fff; border: 1px solid var(--line); border-radius: 12px; padding: 10px 12px; }
    .rank { font-weight: 800; color: var(--accent); }
    .rolehero { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; margin: 16px 0; }
    .stat { background: #fff; border: 1px solid var(--line); border-radius: 16px; padding: 16px 18px; }
    .stat strong { display: block; font-size: 28px; line-height: 1.1; color: var(--accent); }
    .stat span { color: var(--muted); font-size: 13px; }
    .rolelegend { margin: 0 0 14px; }
    .rolelegend p { margin: 0 0 8px; }
    .rolelegend p:last-child { margin: 0; }
    .roletools { display: flex; flex-wrap: wrap; gap: 10px 16px; align-items: center; margin: 8px 0 12px; }
    .roletools input { width: min(460px, 100%); }
    .rolejump { display: flex; flex-wrap: wrap; gap: 8px; margin: 0 0 18px; }
    .rolejump a { color: var(--accent); text-decoration: none; border: 1px solid #fed7aa; background: #fff7ed; border-radius: 999px; padding: 4px 10px; font-size: 13px; }
    .roleindex { max-height: none; margin-bottom: 18px; }
    .roleindex a { color: var(--accent); text-decoration: none; font-weight: 700; }
    .rolegrid { display: grid; gap: 16px; }
    .rolecard { background: #fff; border: 1px solid var(--line); border-radius: 16px; overflow: hidden; scroll-margin-top: 168px; }
    .rolecardhead { display: grid; grid-template-columns: 48px 1fr; gap: 12px; padding: 16px 18px 12px; background: #fff7ed; border-bottom: 1px solid var(--line); position: static; }
    .rolecard h3 { margin: 0 0 6px; font-size: 20px; }
    .rolemeta { margin: 0 0 6px; }
    .rolebadge { width: 48px; height: 48px; border-radius: 14px; background: var(--accent); color: #fff; display: grid; place-items: center; font-weight: 800; font-size: 18px; }
    .tablescroll { overflow: auto; }
    .rolecard table { font-size: 13px; }
    .rolecard th, .rolecard td { border-left: 0; border-right: 0; }
    .rolecard thead th { background: #fff; }
    .rolecard tbody th { width: 220px; background: #fff; }
    .acts { display: flex; flex-wrap: wrap; gap: 4px; }
    .act { display: inline-flex; align-items: center; border-radius: 999px; padding: 2px 8px; font-size: 11px; font-weight: 700; background: #f5f5f4; color: #44403c; }
    .act-view { background: #eff6ff; color: #1d4ed8; }
    .act-create { background: #ecfdf5; color: #166534; }
    .act-edit { background: #f0fdf4; color: #15803d; }
    .act-delete { background: #fff1f2; color: #9f1239; }
    .act-approve { background: #ecfccb; color: #3f6212; }
    .act-reject { background: #fff7ed; color: #c2410c; }
    .act-export { background: #f5f3ff; color: #6d28d9; }
    .act-import { background: #faf5ff; color: #7e22ce; }
    .act-configure { background: #ffedd5; color: #9a3412; }
    .scope { display: inline-block; border-radius: 999px; padding: 2px 8px; background: #fafaf9; border: 1px solid var(--line); font-size: 12px; }
    .uitree { background: #fff; border: 1px solid var(--line); border-radius: 14px; padding: 14px 18px 14px 32px; }
    .uitree ul { margin: 6px 0 8px; }
    table { width: 100%; border-collapse: collapse; background: #fff; font-size: 12px; }
    th, td { border: 1px solid var(--line); padding: 6px 7px; text-align: left; vertical-align: top; }
    th { background: #fff7ed; }
    thead th { position: sticky; top: 0; z-index: 2; }
    tbody th, td.role, th.role { position: sticky; left: 0; background: #fff; z-index: 1; }
    thead th:first-child { left: 0; z-index: 3; }
    .yes { color: var(--ok); font-weight: 700; }
    .no { color: var(--no); }
    .scroll { overflow: auto; max-height: 70vh; border: 1px solid var(--line); border-radius: 14px; }
    details { margin: 10px 0; background: var(--card); border: 1px solid var(--line); border-radius: 14px; padding: 14px 16px; }
    summary { cursor: pointer; font-weight: 650; }
    pre { overflow: auto; background: #1c1917; color: #fafaf9; padding: 12px; border-radius: 10px; font-size: 12px; }
    .pill { display: inline-block; border-radius: 999px; padding: 1px 8px; background: #ffedd5; color: #9a3412; font-size: 12px; margin-right: 6px; }
    input[type="search"] { width: min(420px, 100%); padding: 8px 10px; border: 1px solid var(--line); border-radius: 10px; }
    code { font-family: Consolas, monospace; font-size: 12px; }
    @media (max-width: 900px) { header { position: static; } .diagrams { grid-template-columns: 1fr; } .flowsvg, .diagram.wide .flowsvg { width: min(100%, 520px); } .rolehero { grid-template-columns: 1fr; } .rolecardhead { grid-template-columns: 40px 1fr; } .rolebadge { width: 40px; height: 40px; font-size: 16px; } .rolecard tbody th { width: auto; } }
    @media print { header { position: static; } .scroll { max-height: none; } }
  </style>
</head>
<body>
  <header>
    <h1>Orange Star HRMS application guide</h1>
    <p>Generated ${esc(generatedAt)} from live role gates, page routes, and ${liveCalls.length} API methods. Rebuild with <code>npm run docs</code> after a permission, page, or API change. Open this file at <code>/docs</code> or <code>docs/hrms-guide.html</code>.</p>
    <nav class="toc">
      <a href="#flows">Flow diagrams</a>
      <a href="#ui">UI hierarchy</a>
      <a href="#screens">Screen APIs</a>
      <a href="#role-list">Roles and permissions</a>
      <a href="#roles">Role hierarchy</a>
      <a href="#pages">Page access</a>
      <a href="#modules">Module permissions</a>
      <a href="#api">API hierarchy</a>
      <a href="#contracts">API contracts</a>
    </nav>
  </header>
  <main>
    <section id="flows">
      <h2>Application flow diagrams</h2>
      <p class="muted">Read each chart from Start to End. A diamond is a decision. Yes continues the happy path. No leaves the flow through the side branch.</p>
      <div class="legend">
        <span><i class="swatch oval"></i> Start or end</span>
        <span><i class="swatch proc"></i> Process step</span>
        <span><i class="swatch dec"></i> Decision</span>
        <span><i class="swatch bad"></i> Stop or error</span>
      </div>
      <div class="diagrams">
        ${masterFlowDiagram()}
        ${signInFlowDiagram()}
        ${leaveFlowDiagram()}
        ${attendanceFlowDiagram()}
        ${payrollFlowDiagram()}
        ${documentsFlowDiagram()}
        ${usersFlowDiagram()}
      </div>
    </section>

    <section id="ui">
      <h2>UI hierarchy</h2>
      <p class="muted">Pages under the signed-in shell. Work modules under <code>/m/:slug</code> appear in the menu when the role can view that module, and each screen loads live records from <code>/api/modules/:slug</code>. Each screen shows a figure and its explanation once: the page title stays in the header, and the hero keeps the sentence and the summary numbers that are not already listed below. Light and dark mode belong to the signed-in account, so one person's choice does not change another person's screens.</p>
      ${uiTreeHtml()}
    </section>

    <section id="screens">
      <h2>Which screen calls which API</h2>
      <div class="scroll">
        <table>
          <thead><tr><th>Screen</th><th>Path</th><th>API calls</th></tr></thead>
          <tbody>
            ${SCREEN_APIS.map(
              (row) => `<tr><th>${esc(row.screen)}</th><td><code>${esc(row.path)}</code></td><td>${row.apis.map((api) => `<code>${esc(api)}</code>`).join("<br>")}</td></tr>`,
            ).join("")}
          </tbody>
        </table>
      </div>
    </section>

    <section id="role-list">
      <h2>Roles and permissions</h2>
      <p>This application has <strong>${roles.length} roles</strong>${customRoleCount ? `: ${systemRoleCount} system roles and ${customRoleCount} custom role templates` : ""}. Each role is listed once, with every module permission that role holds. The same list is also in <code>docs/roles-and-permissions.md</code>.</p>
      ${rolePermissionListHtml()}
    </section>

    <section id="roles">
      <h2>Role hierarchy</h2>
      <p class="muted">Higher rank wins the primary badge. A person may hold several roles; access is the union. Home is the first page that single role can actually open. These pairs cannot be combined: ${ROLE_CONFLICTS.map((item) => `${esc(item.a)} + ${esc(item.b)} (${esc(item.reason)})`).join("; ")}.</p>
      ${roleTree()}
      <h3>Sidebar by role</h3>
      <div class="scroll">
        <table>
          <thead><tr><th>Rank</th><th>Role</th><th>Kind</th><th>Home</th><th>Sidebar</th></tr></thead>
          <tbody>
            ${pageMatrix
              .map(
                ({ role, home, nav }) => `<tr>
                  <td>${role.rank}</td>
                  <td>${esc(role.label)}<div class="muted">${esc(role.id)}</div></td>
                  <td>${esc(role.category)}</td>
                  <td><code>${esc(home)}</code></td>
                  <td>${esc(nav.join(", ") || "—")}</td>
                </tr>`,
              )
              .join("")}
          </tbody>
        </table>
      </div>
    </section>

    <section id="pages">
      <h2>Which role can open which page</h2>
      <p class="muted">Checked with the same <code>canAccessPath</code> gate the app uses. Yes means that single role can open the page. A person with two roles can open a page if either role can. Finance, documents, and profile open when the role can view workspace or payroll.</p>
      <div class="scroll">
        <table>
          <thead>
            <tr><th>Role</th>${PAGES.map((page) => `<th>${esc(page.label)}${page.live ? "" : " *"}</th>`).join("")}</tr>
          </thead>
          <tbody>
            ${pageMatrix
              .map(
                ({ role, pages }) => `<tr>
                  <th>${esc(role.label)}</th>
                  ${pages.map((page) => `<td class="${page.allowed ? "yes" : "no"}">${page.allowed ? "Yes" : "—"}</td>`).join("")}
                </tr>`,
              )
              .join("")}
          </tbody>
        </table>
      </div>
      <p class="muted">Work module pages are live. The menu item appears when the role can view that module.</p>
    </section>

    <section id="modules">
      <h2>Module permissions</h2>
      <p class="muted">Actions: ${PERMISSION_ACTIONS.join(", ")}. Scope is how wide the role can see: own, reporting, team, department, location, entity, organization.</p>
      <div class="scroll">
        <table>
          <thead><tr><th>Role</th>${moduleIds.map((id) => `<th>${esc(MODULE_META[id].label)}</th>`).join("")}</tr></thead>
          <tbody>
            ${roles
              .map((role) => {
                const cells = moduleIds
                  .map((id) => {
                    const mod = role.modules[id];
                    if (!mod) return "<td class=\"muted\">—</td>";
                    const actions = PERMISSION_ACTIONS.filter((action) => mod.actions[action]).join(", ");
                    return `<td>${esc(actions)}<div class="muted">${esc(mod.dataScope)}</div></td>`;
                  })
                  .join("");
                return `<tr><th>${esc(role.label)}</th>${cells}</tr>`;
              })
              .join("")}
          </tbody>
        </table>
      </div>
    </section>

    <section id="api">
      <h2>API hierarchy</h2>
      <p class="muted">Every live route method under <code>src/app/api</code> is listed. Errors use <code>{ "error": { "code": "…", "message": "…" } }</code>. Authenticated calls send the session cookie. Company isolation applies after the role check.</p>
      ${apiTreeHtml()}
    </section>

    <section id="contracts">
      <h2>API calls, payloads, and responses</h2>
      <p><input id="api-filter" type="search" placeholder="Filter APIs by path, method, or summary" /></p>
      ${API_GROUPS.map(
        (group) => `<div class="api-group" data-group="${esc(group.title)}">
          <h3>${esc(group.title)}</h3>
          ${group.endpoints
            .map(
              (endpoint) => `<details class="api-item" data-search="${esc(`${endpoint.method} ${endpoint.path} ${endpoint.summary} ${endpoint.auth}`)}">
                <summary><span class="pill">${esc(endpoint.method)}</span> <code>${esc(endpoint.path)}</code></summary>
                <p>${esc(endpoint.summary)}</p>
                <p class="muted">Who can call it: ${esc(endpoint.auth)}</p>
                ${endpoint.notes ? `<p>${esc(endpoint.notes)}</p>` : ""}
                <h3>Request</h3>
                ${jsonBlock(endpoint.request)}
                <h3>Response</h3>
                ${jsonBlock(endpoint.response)}
                <p class="muted">Errors: ${esc((endpoint.errors ?? []).join(" · ") || "None specific")}</p>
              </details>`,
            )
            .join("")}
        </div>`,
      ).join("")}
    </section>
  </main>
  <script>
    const input = document.getElementById("api-filter");
    input.addEventListener("input", () => {
      const q = input.value.trim().toLowerCase();
      for (const item of document.querySelectorAll(".api-item")) {
        item.hidden = q.length > 0 && !item.dataset.search.toLowerCase().includes(q);
      }
      for (const group of document.querySelectorAll(".api-group")) {
        group.hidden = ![...group.querySelectorAll(".api-item")].some((item) => !item.hidden);
      }
    });
    const roleInput = document.getElementById("role-filter");
    const roleCount = document.getElementById("role-count");
    const roleCards = [...document.querySelectorAll(".rolecard")];
    const roleTotal = roleCards.length;
    roleInput.addEventListener("input", () => {
      const q = roleInput.value.trim().toLowerCase();
      let shown = 0;
      for (const card of roleCards) {
        const match = q.length === 0 || card.dataset.search.toLowerCase().includes(q);
        card.hidden = !match;
        if (match) shown += 1;
      }
      for (const link of document.querySelectorAll(".rolejump a")) {
        const card = document.getElementById(link.getAttribute("href").slice(1));
        link.hidden = Boolean(card && card.hidden);
      }
      for (const row of document.querySelectorAll(".roleindex tbody tr")) {
        const href = row.querySelector("a")?.getAttribute("href") || "";
        const card = document.getElementById(href.slice(1));
        row.hidden = Boolean(card && card.hidden);
      }
      roleCount.textContent = "Showing " + shown + " of " + roleTotal + " roles";
    });
  </script>
</body>
</html>
`;

const publicDir = path.join(root, "public", "docs");
mkdirSync(publicDir, { recursive: true });
writeFileSync(path.join(publicDir, "index.html"), html);
writeFileSync(path.join(root, "docs", "hrms-guide.html"), html);
writeFileSync(path.join(root, "docs", "roles-and-permissions.md"), rolePermissionListMarkdown());
console.log(
  `Wrote public/docs/index.html, docs/hrms-guide.html, and docs/roles-and-permissions.md (${roles.length} roles, ${PAGES.length} pages, ${liveCalls.length} APIs).`,
);
