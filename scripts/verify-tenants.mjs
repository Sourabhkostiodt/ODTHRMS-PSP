// Live check of company isolation and role gates against a running dev server.
//   node scripts/verify-tenants.mjs            (default http://localhost:3847)
//   BASE_URL=http://localhost:3000 node scripts/verify-tenants.mjs
import assert from "node:assert/strict";

const BASE = process.env.BASE_URL ?? "http://localhost:3847";
const PASSWORD = process.env.DEMO_PASSWORD ?? "password";

const COMPANIES = {
  odt: { name: "Orange Star", own: /orangedatatech\.com|ODT-\d+/i, foreign: /northpeak\.demo|brightwave\.demo|\bNP-\d+|\bBW-\d+/i },
  np: { name: "Northpeak", own: /northpeak\.demo|NP-\d+/i, foreign: /orangedatatech\.com|brightwave\.demo|ODT-\d+|\bBW-\d+/i },
  bw: { name: "Brightwave", own: /brightwave\.demo|BW-\d+/i, foreign: /orangedatatech\.com|northpeak\.demo|ODT-\d+|\bNP-\d+/i },
};

const LOGINS = {
  odt: {
    companyAdmin: "saji.temre@orangedatatech.com",
    hrHead: "shikha.somani@orangedatatech.com",
    payrollAdmin: "piyush.bijwey@orangedatatech.com",
    employee: "nitin.solanki@orangedatatech.com",
    performance: "kritika.bansal@orangedatatech.com",
  },
  np: {
    companyAdmin: "rahul.kulkarni@northpeak.demo",
    hrHead: "kavya.deshmukh@northpeak.demo",
    hrManager: "sneha.joshi@northpeak.demo",
    payrollAdmin: "vikram.bhosale@northpeak.demo",
    payrollApprover: "anita.pawar@northpeak.demo",
    financeManager: "sanjay.more@northpeak.demo",
    itAdmin: "neha.kale@northpeak.demo",
    compliance: "meghna.deshpande@northpeak.demo",
    manager: "pooja.shinde@northpeak.demo",
    employee: "tanmay.chavan@northpeak.demo",
  },
  bw: {
    companyAdmin: "meera.iyer@brightwave.demo",
    hrHead: "suresh.nair@brightwave.demo",
    payrollAdmin: "arvind.kumar@brightwave.demo",
    payrollApprover: "deepa.menon@brightwave.demo",
    financeManager: "harish.gowda@brightwave.demo",
    auditor: "rakesh.pai@brightwave.demo",
    employee: "sandeep.murthy@brightwave.demo",
  },
};

const READ_ENDPOINTS = [
  "/api/employees",
  "/api/users",
  "/api/org",
  "/api/team",
  "/api/leave",
  "/api/attendance",
  "/api/payroll?scope=all",
  "/api/finance",
  "/api/performance?section=kras&scope=company",
  "/api/performance?section=meetings",
  "/api/performance?section=skills",
  "/api/performance?section=growth",
  "/api/documents",
  "/api/board",
  "/api/praise",
  "/api/notifications",
  "/api/payroll/salary",
  "/api/payroll/runs",
];

let passed = 0;
const failures = [];
function check(label, condition, detail = "") {
  if (condition) passed += 1;
  else failures.push(`${label}${detail ? ` — ${detail}` : ""}`);
}

async function login(email) {
  const response = await fetch(`${BASE}/api/auth/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email, password: PASSWORD }),
  });
  assert.equal(response.status, 200, `login failed for ${email}: ${response.status}`);
  const cookie = response.headers
    .getSetCookie()
    .map((value) => value.split(";")[0])
    .join("; ");
  const body = await response.json();
  return { email, cookie, user: body.user ?? body.data?.user };
}

async function call(session, path, init = {}) {
  const response = await fetch(`${BASE}${path}`, {
    ...init,
    headers: { cookie: session.cookie, "content-type": "application/json", ...(init.headers ?? {}) },
  });
  const text = await response.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    /* not json */
  }
  return { status: response.status, text, json };
}

const post = (session, path, body, method = "POST") =>
  call(session, path, { method, body: JSON.stringify(body) });

async function main() {
  const sessions = {};
  for (const [company, people] of Object.entries(LOGINS)) {
    sessions[company] = {};
    for (const [role, email] of Object.entries(people)) {
      sessions[company][role] = await login(email);
    }
  }

  // 1. Every new person exists, signs in, and has the roles we seeded.
  for (const [company, people] of Object.entries(sessions)) {
    for (const [role, session] of Object.entries(people)) {
      check(`${company}/${role} has roles`, (session.user?.roles ?? []).length > 0, session.email);
    }
  }

  // 2. Employee directory per company.
  const counts = {};
  for (const company of Object.keys(COMPANIES)) {
    const admin = sessions[company].companyAdmin;
    const res = await call(admin, "/api/employees");
    const rows = res.json?.data ?? [];
    counts[company] = rows.length;
    check(`${company} directory loads`, res.status === 200);
    check(`${company} directory only shows own company`, rows.every((row) => COMPANIES[company].own.test(row.employeeCode + row.email)));
  }
  check("Northpeak has 20+ people", counts.np >= 20, String(counts.np));
  check("Brightwave has 19+ people", counts.bw >= 19, String(counts.bw));
  check("Orange Star has 37+ people", counts.odt >= 37, String(counts.odt));

  // 3. Leak scan: no admin ever sees another company's data on any read endpoint.
  for (const [company, people] of Object.entries(sessions)) {
    for (const [role, session] of Object.entries(people)) {
      for (const path of READ_ENDPOINTS) {
        const res = await call(session, path);
        check(
          `${company}/${role} ${path} no foreign data`,
          !COMPANIES[company].foreign.test(res.text),
          `HTTP ${res.status}, matched ${COMPANIES[company].foreign.exec(res.text)?.[0]}`,
        );
      }
    }
  }

  // 4. Direct ID access across companies is blocked.
  const odtAdmin = sessions.odt.companyAdmin;
  const odtHr = sessions.odt.hrHead;
  const slips = (await call(odtAdmin, "/api/payroll?scope=all")).json?.data ?? [];
  const odtSlip = slips.find((slip) => slip.employeeId !== odtAdmin.user.employeeId);
  const odtDocs = (await call(odtHr, "/api/documents")).json?.data ?? [];
  const odtLeave = (await call(odtHr, "/api/leave")).json;
  const odtAttendance = (await call(odtHr, "/api/attendance")).json;
  check("found Orange Star payslip to probe", Boolean(odtSlip));
  check("found Orange Star document to probe", odtDocs.length > 0);

  for (const company of ["np", "bw"]) {
    for (const [role, session] of Object.entries(sessions[company])) {
      const tag = `${company}/${role}`;
      const employee = await call(session, "/api/employees/emp-001");
      check(`${tag} cannot open Orange Star employee`, employee.status === 404, `HTTP ${employee.status}`);
      if (odtSlip) {
        const slip = await call(session, `/api/payroll/${odtSlip.id}`);
        check(`${tag} cannot open Orange Star payslip`, slip.status === 403 || slip.status === 404, `HTTP ${slip.status}`);
      }
      if (odtDocs[0]) {
        const doc = await call(session, `/api/documents/${odtDocs[0].id}`);
        check(`${tag} cannot open Orange Star document`, doc.status !== 200, `HTTP ${doc.status}`);
        const review = await post(session, "/api/documents", { id: odtDocs[0].id, status: "approved" }, "PATCH");
        check(`${tag} cannot review Orange Star document`, review.status !== 200, `HTTP ${review.status}`);
        const remove = await call(session, `/api/documents?id=${odtDocs[0].id}`, { method: "DELETE" });
        check(`${tag} cannot delete Orange Star document`, remove.status !== 200, `HTTP ${remove.status}`);
      }
      const attendance = await call(session, "/api/attendance?employeeId=emp-003");
      check(`${tag} cannot read Orange Star attendance`, attendance.status === 403, `HTTP ${attendance.status}`);
      const move = await post(session, "/api/org", { employeeId: "emp-003", managerId: null }, "PATCH");
      check(`${tag} cannot move Orange Star people`, move.status === 403 || move.status === 400, `HTTP ${move.status}`);
      const pendingLeave = (odtLeave?.pendingForMe ?? odtLeave?.requests ?? []).find((row) => row.status === "pending");
      if (pendingLeave) {
        const decide = await post(session, "/api/leave", { requestId: pendingLeave.id, decision: "approved" }, "PATCH");
        check(`${tag} cannot decide Orange Star leave`, decide.status !== 200, `HTTP ${decide.status}`);
      }
      const pendingAttendance = (odtAttendance?.requests ?? []).find((row) => row.status === "pending");
      if (pendingAttendance) {
        const decide = await post(session, "/api/attendance", { requestId: pendingAttendance.id, decision: "approved" }, "PATCH");
        check(`${tag} cannot decide Orange Star attendance`, decide.status !== 200, `HTTP ${decide.status}`);
      }
      const praise = await post(session, "/api/praise", { action: "create", toId: "emp-003", body: "Cross company praise attempt" });
      check(`${tag} cannot praise Orange Star people`, praise.status !== 200, `HTTP ${praise.status}`);
      const meeting = await post(session, "/api/performance", { action: "schedule_meeting", participantId: "emp-003", scheduledAt: "2026-04-01T10:00" });
      check(`${tag} cannot schedule 1:1 with Orange Star people`, meeting.status !== 200, `HTTP ${meeting.status}`);
      const assign = await post(session, "/api/users", { action: "assign_roles", userId: "user-company", roles: ["employee"] });
      check(`${tag} cannot change Orange Star roles`, assign.status !== 200, `HTTP ${assign.status}`);
    }
  }

  // 5. Role gates inside a company.
  const np = sessions.np;
  for (const [role, session] of Object.entries(np)) {
    const users = await call(session, "/api/users");
    const runs = await call(session, "/api/payroll/runs");
    const salary = await call(session, "/api/payroll/salary");
    const companies = await call(session, "/api/companies");
    check(`np/${role} cannot see platform companies`, companies.status === 403, `HTTP ${companies.status}`);
    if (role === "employee" || role === "manager") {
      check(`np/${role} cannot open Users & roles`, users.status === 403, `HTTP ${users.status}`);
      check(`np/${role} cannot open pay runs`, runs.status === 403, `HTTP ${runs.status}`);
      check(`np/${role} cannot open salary setup`, salary.status === 403, `HTTP ${salary.status}`);
    }
  }
  check("np payroll admin can open pay runs", (await call(np.payrollAdmin, "/api/payroll/runs")).status === 200);
  check("np payroll approver can open pay runs", (await call(np.payrollApprover, "/api/payroll/runs")).status === 200);
  check("np payroll admin sees only Northpeak salary rows", !/(orangedatatech|brightwave)/i.test((await call(np.payrollAdmin, "/api/payroll/salary")).text));
  check("np company admin can open Users & roles", (await call(np.companyAdmin, "/api/users")).status === 200);
  const odtBoard = (await call(odtAdmin, "/api/board")).text;
  const npBoard = (await call(np.companyAdmin, "/api/board")).text;
  check("Orange Star feed has its own announcements", /Ugadi/.test(odtBoard));
  check("Northpeak never sees Orange Star announcements", !/Ugadi|February payroll/.test(npBoard));

  // 6. No privilege escalation.
  const npUsers = (await call(np.companyAdmin, "/api/users")).json?.data ?? [];
  const tanmay = npUsers.find((row) => row.email === "tanmay.chavan@northpeak.demo");
  for (const role of ["super_admin", "company_admin"]) {
    const res = await post(np.companyAdmin, "/api/users", { action: "assign_roles", userId: tanmay.id, roles: [role] });
    check(`np company admin cannot grant ${role}`, res.status !== 200, `HTTP ${res.status}`);
  }
  const grant = await post(np.companyAdmin, "/api/users", { action: "assign_roles", userId: tanmay.id, roles: ["employee", "payroll_admin"] });
  check("np company admin can grant payroll_admin + employee", grant.status === 200, `HTTP ${grant.status}`);
  const restore = await post(np.companyAdmin, "/api/users", { action: "assign_roles", userId: tanmay.id, roles: ["employee"] });
  check("np role grant is reversible", restore.status === 200, `HTTP ${restore.status}`);
  const selfGrant = await post(np.hrHead, "/api/users", { action: "assign_roles", userId: np.hrHead.user.id, roles: ["super_admin"] });
  check("hr head cannot make themselves super admin", selfGrant.status !== 200, `HTTP ${selfGrant.status}`);
  const cross = await post(np.hrHead, "/api/users", { action: "assign_roles", userId: sessions.bw.employee.user.id, roles: ["employee", "recruiter"] });
  check("np hr head cannot change Brightwave roles", cross.status !== 200, `HTTP ${cross.status}`);
  const created = await post(np.companyAdmin, "/api/users", {
    name: "Verify Probe",
    email: `probe${Date.now() % 100000}@northpeak.demo`,
    phone: "9811122233",
    roles: ["employee"],
    employeeId: "emp-001",
  });
  check("np company admin cannot link a login to an Orange Star employee", created.status !== 200, `HTTP ${created.status}`);

  console.log(`\nTenant checks: ${passed} passed, ${failures.length} failed.`);
  for (const failure of failures) console.log(` FAIL ${failure}`);
  if (failures.length) process.exit(1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
