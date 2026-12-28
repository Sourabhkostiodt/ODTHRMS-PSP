// End-to-end check of Apply leave, My requests and Approvals for every demo login.
//   node scripts/verify-leave.mjs http://localhost:3999
// It creates and decides real leave requests, so point it at a server with throwaway storage.
const base = process.argv[2];
if (!base) {
  console.error("Pass the server URL. This script writes leave requests, so use a throwaway server.");
  process.exit(1);
}

let passed = 0;
const failures = [];
function check(label, ok, detail = "") {
  if (ok) passed += 1;
  else failures.push(`${label}${detail ? ` (${detail})` : ""}`);
}

async function call(user, path, method = "GET", body) {
  const response = await fetch(`${base}${path}`, {
    method,
    headers: { "content-type": "application/json", cookie: user.cookie },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: response.status, json: await response.json().catch(() => null) };
}
const errorText = (result) => `HTTP ${result.status} ${JSON.stringify(result.json?.error ?? "")}`;

async function login(user, password) {
  const response = await fetch(`${base}/api/auth/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email: user.email, password }),
  });
  user.cookie = response.headers.getSetCookie().map((value) => value.split(";")[0]).join("; ");
  check(`${user.name}: signs in`, response.status === 200, `HTTP ${response.status}`);
}

const { users, password } = await (await fetch(`${base}/api/auth/demo-users`)).json();
check("demo logins found", users.length > 50, String(users.length));

const states = new Map();
for (const user of users) {
  await login(user, password);
  const leave = await call(user, "/api/leave?scope=all");
  check(`${user.name}: leave loads`, leave.status === 200, errorText(leave));
  if (leave.status === 200) states.set(user.email, { user, meta: leave.json.meta });
}

// A working day far ahead, clear of the seeded leave. Pass another as the second argument to run again.
const date = process.argv[3] ?? "2027-06-08";
let index = 0;
let applicants = 0;
for (const { user, meta } of states.values()) {
  const applied = await call(user, "/api/leave", "POST", { type: "unpaid", from: date, to: date, reason: "Leave flow check" });
  if (!meta.canApply) {
    check(`${user.name}: read-only login is refused`, applied.status === 403, errorText(applied));
    continue;
  }
  applicants += 1;
  check(`${user.name}: can apply`, applied.status === 200, errorText(applied));
  const id = applied.json?.request?.id;
  if (!id) continue;
  check(`${user.name}: request is in My requests`, applied.json.mine.some((row) => row.id === id && row.status === "pending"));

  const twice = await call(user, "/api/leave", "POST", { type: "unpaid", from: date, to: date, reason: "Leave flow check" });
  check(`${user.name}: duplicate dates are refused`, twice.status === 400, errorText(twice));
  const self = await call(user, "/api/leave", "PATCH", { requestId: id, decision: "approved" });
  check(`${user.name}: cannot approve own leave`, self.status === 400, errorText(self));

  // Who sees it as waiting on them, and who is refused.
  const approvers = [];
  let outsider = null;
  const others = [...states.values()].filter((state) => state.user !== user);
  const views = await Promise.all(others.map((other) => call(other.user, "/api/leave?scope=approve")));
  for (const [position, other] of others.entries()) {
    const view = views[position];
    if (view.json.pendingForMe.some((row) => row.id === id)) {
      approvers.push(other.user);
      check(`${other.user.name}: Approvals tab is available`, view.json.meta.canApprove);
    } else outsider ??= other.user;
  }
  check(`${user.name}: someone can approve`, approvers.length > 0);
  if (outsider) {
    const refused = await call(outsider, "/api/leave", "PATCH", { requestId: id, decision: "approved" });
    check(`${outsider.name}: refused for ${user.name}`, refused.status === 400, errorText(refused));
  }
  if (!approvers.length) continue;

  const approver = approvers[index % approvers.length];
  const decision = ["approved", "rejected", "cancelled"][index % 3];
  index += 1;
  const bell = await call(approver, "/api/notifications");
  check(`${approver.name}: notified about ${user.name}`, bell.json.data.some((row) => row.id.startsWith(`leave-pending-${id}`)));
  const actor = decision === "cancelled" ? user : approver;
  const decided = await call(actor, "/api/leave", "PATCH", { requestId: id, decision, comment: "Checked" });
  check(`${actor.name}: ${decision} for ${user.name}`, decided.status === 200, errorText(decided));
  const after = await call(user, "/api/leave?scope=mine");
  check(`${user.name}: sees ${decision}`, after.json.mine.find((row) => row.id === id)?.status === decision);
  const queue = await call(approver, "/api/leave?scope=approve");
  check(`${approver.name}: queue cleared`, !queue.json.pendingForMe.some((row) => row.id === id));
}

const approverCount = [...states.values()].filter((state) => state.meta.canApprove).length;
console.log(`${states.size} logins, ${applicants} can apply, ${approverCount} can approve.`);
console.log(`${passed} checks passed, ${failures.length} failed.`);
for (const failure of failures) console.log(`  FAIL ${failure}`);
process.exit(failures.length ? 1 : 0);
