// End-to-end check of the workplace flows.
//   node scripts/verify-workplace.mjs http://localhost:3847
const base = process.argv[2];
if (!base) {
  console.error("Pass the server URL.");
  process.exit(1);
}

let passed = 0;
const failures = [];
function check(label, ok, detail = "") {
  if (ok) passed += 1;
  else failures.push(`${label}${detail ? ` (${detail})` : ""}`);
}

async function login(email) {
  const response = await fetch(`${base}/api/auth/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email, password: "password" }),
  });
  const cookie = response.headers.getSetCookie().map((value) => value.split(";")[0]).join("; ");
  check(`${email} signs in`, response.status === 200, `HTTP ${response.status}`);
  return cookie;
}

async function call(cookie, path, method = "GET", body) {
  const response = await fetch(`${base}${path}`, {
    method,
    headers: { "content-type": "application/json", cookie },
    body: body ? JSON.stringify(body) : undefined,
    redirect: "manual",
  });
  const json = await response.json().catch(() => null);
  return { status: response.status, json, location: response.headers.get("location") };
}

const hr = await login("shikha.somani@orangedatatech.com");
const employee = await login("taniya.rastogi@orangedatatech.com");
const other = await login("kavya.deshmukh@northpeak.demo");

const selfie = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=";

const hrHome = await call(hr, "/api/workplace");
check("HR loads workplace", hrHome.status === 200 && hrHome.json?.manage === true, `HTTP ${hrHome.status}`);
check("candidates listed for hiring", Array.isArray(hrHome.json?.candidates) && hrHome.json.candidates.length > 0, String(hrHome.json?.candidates?.length));

const policy = hrHome.json?.policy;
const before = await call(employee, "/api/attendance");
if (before.json?.clock?.checkIn && !before.json?.clock?.checkOut) {
  await call(employee, "/api/attendance", "POST", {
    action: "clock_out",
    selfie,
    latitude: policy.latitude,
    longitude: policy.longitude,
  });
}
const outside = await call(employee, "/api/attendance", "POST", {
  action: "clock_in",
  latitude: 0,
  longitude: 0,
  selfie,
});
check("geofence rejects a punch outside the office", outside.status === 400, JSON.stringify(outside.json?.error ?? outside.status));
const noSelfie = await call(employee, "/api/attendance", "POST", {
  action: "wfh",
});
check("work from home still needs a selfie", noSelfie.status === 400, JSON.stringify(noSelfie.json?.error ?? noSelfie.status));

const wfh = await call(employee, "/api/attendance", "POST", { action: "wfh", selfie });
check("work from home clocks in with a selfie", wfh.status === 200, JSON.stringify(wfh.json?.error ?? wfh.json?.message));

const hrToday = await call(hr, "/api/attendance");
if (hrToday.json?.clock?.checkIn && !hrToday.json?.clock?.checkOut) {
  await call(hr, "/api/attendance", "POST", {
    action: "clock_out",
    latitude: policy.latitude,
    longitude: policy.longitude,
    selfie,
  });
}
const office = await call(hr, "/api/attendance", "POST", {
  action: "clock_in",
  latitude: policy.latitude,
  longitude: policy.longitude,
  selfie,
});
check("office punch inside the geofence succeeds", office.status === 200, JSON.stringify(office.json?.error ?? office.json?.message));
check("selfie evidence is stored", office.json?.meta?.evidence?.[0]?.selfie === "saved", JSON.stringify(office.json?.meta?.evidence?.[0]));

const leave = await call(hr, "/api/workplace", "POST", {
  action: "save_leave_policy",
  casual: 12,
  sick: 10,
  earned: 18,
  accrual: "annual",
});
check("leave policy saves", leave.status === 200, JSON.stringify(leave.json?.error ?? leave.json?.message));

const tax = await call(employee, "/api/workplace", "POST", {
  action: "save_tax",
  section80c: 150000,
  section80d: 25000,
  hraRent: 180000,
  proofNote: "Rent receipts",
  submit: "yes",
});
const taxAlready = String(tax.json?.error?.message ?? "").includes("verified");
check("tax declaration submits", tax.status === 200 || taxAlready, JSON.stringify(tax.json?.error ?? tax.json?.message));
const taxState = tax.status === 200 ? tax.json : (await call(hr, "/api/workplace")).json;
const taxRow = taxState?.tax?.find((row) => row.status === "submitted");
const verified = taxRow
  ? await call(hr, "/api/workplace", "POST", { action: "verify_tax", id: taxRow.id })
  : { status: taxState?.tax?.some((row) => row.status === "verified") ? 200 : 0, json: taxState };
check("HR verifies the declaration", verified.status === 200, JSON.stringify(verified.json?.error ?? verified.json?.message));

const form16 = await call(employee, "/api/workplace?form16=1");
check("Form 16 includes annual gross", form16.status === 200 && String(form16.json?.text ?? "").includes("Annual gross salary"), String(form16.json?.text ?? "").slice(0, 80));

const loan = await call(employee, "/api/workplace", "POST", { action: "request_loan", principal: 12000, months: 6, reason: "Medical" });
check("loan request saves", loan.status === 200 || String(loan.json?.error?.message ?? "").includes("already"), JSON.stringify(loan.json?.error ?? loan.json?.message));
const loanRow = (loan.json?.loans ?? verified.json?.loans ?? []).find?.((row) => row.status === "pending")
  ?? (await call(hr, "/api/workplace")).json?.loans?.find((row) => row.status === "pending");
if (loanRow) {
  const approved = await call(hr, "/api/workplace", "POST", { action: "decide_loan", id: loanRow.id, decision: "approved" });
  check("HR approves the loan", approved.status === 200, JSON.stringify(approved.json?.error ?? approved.json?.message));
} else {
  const active = (await call(employee, "/api/workplace")).json?.loans?.some((row) => row.status === "active" || row.status === "closed");
  check("HR approves the loan", Boolean(active), "no pending or active loan");
}

const slip = await call(employee, "/api/payroll");
const latest = slip.json?.slips?.[0] ?? slip.json?.latest ?? slip.json?.data;
const components = latest?.components ?? slip.json?.payslip?.components ?? [];
check(
  "payslip shows the loan EMI",
  slip.status === 200 && JSON.stringify(slip.json?.data ?? slip.json).includes("Loan EMI"),
  `HTTP ${slip.status}`,
);

const stamp = Date.now().toString(36);
const offer = await call(hr, "/api/workplace", "POST", {
  action: "issue_offer",
  candidateName: `Offer ${stamp}`,
  email: `offer.${stamp}@orangedatatech.com`,
  jobTitle: "Analyst",
  annualCtc: 600000,
  joinDate: "2026-12-29",
});
check("offer issues", offer.status === 200, JSON.stringify(offer.json?.error ?? offer.json?.message));
const issued = offer.json?.offers?.find((row) => row.status === "issued" && row.candidateName === `Offer ${stamp}`);
const joined = issued ? await call(hr, "/api/workplace", "POST", { action: "accept_offer", id: issued.id }) : { status: 0, json: null };
check("accepted offer creates a login", joined.status === 200 && String(joined.json?.message ?? "").includes("password"), JSON.stringify(joined.json?.error ?? joined.json?.message));

const project = (await call(employee, "/api/workplace")).json?.projects?.[0];
const time = project
  ? await call(employee, "/api/workplace", "POST", { action: "log_time", projectId: project.id, hours: 2, date: "2026-12-29", note: "Delivery" })
  : { status: 0, json: null };
check("timesheet logs hours", time.status === 200, JSON.stringify(time.json?.error ?? time.json?.message));
const entry = time.json?.entries?.find((row) => row.status === "pending");
const decided = entry ? await call(hr, "/api/workplace", "POST", { action: "decide_time", id: entry.id, decision: "approved" }) : { status: 0, json: null };
check("HR approves the timesheet", decided.status === 200, JSON.stringify(decided.json?.error ?? decided.json?.message));

const cycleOpen = await call(hr, "/api/workplace");
if (!cycleOpen.json?.cycles?.some((row) => row.status === "open")) {
  const opened = await call(hr, "/api/workplace", "POST", { action: "open_cycle", name: "Current cycle" });
  check("review cycle opens", opened.status === 200, JSON.stringify(opened.json?.error ?? opened.json?.message));
} else {
  check("review cycle opens", true);
}
const me = await call(employee, "/api/auth/me");
const reviews = await call(employee, "/api/workplace");
const pendingReview = reviews.json?.reviews?.find(
  (row) => row.status === "pending" && row.reviewerId === me.json?.user?.employeeId,
);
const submitted = pendingReview
  ? await call(employee, "/api/workplace", "POST", { action: "submit_review", id: pendingReview.id, score: 4, comment: "Solid" })
  : { status: reviews.json?.reviews?.some((row) => row.reviewerId === me.json?.user?.employeeId && row.status === "submitted") ? 200 : 0, json: null };
check("employee submits a 360 review", submitted.status === 200, JSON.stringify(submitted.json?.error ?? submitted.json?.message));

const returns = await call(hr, "/api/workplace", "POST", { action: "generate_returns" });
check("statutory returns generate", returns.status === 200 && returns.json?.returns?.length >= 4, JSON.stringify(returns.json?.error ?? returns.json?.returns?.length));
const ready = returns.json?.returns?.find((row) => row.status === "ready");
const filed = ready ? await call(hr, "/api/workplace", "POST", { action: "file_return", id: ready.id }) : { status: 0, json: null };
check("statutory return can be filed", filed.status === 200, JSON.stringify(filed.json?.error ?? filed.json?.message));

const ask = await call(employee, "/api/ask", "POST", { question: "What is my leave balance?" });
check("Ask HR answers from live leave", ask.status === 200 && String(ask.json?.answer ?? "").includes("leave"), JSON.stringify(ask.json));

const isolated = await call(other, "/api/workplace");
check(
  "another company cannot see Orange Star offers",
  isolated.status === 200 && !(isolated.json?.offers ?? []).some((row) => row.candidateName === `Offer ${stamp}`),
  JSON.stringify(isolated.json?.offers?.slice?.(0, 2)),
);

const again = await call(hr, "/api/workplace");
check("workplace data survives a reload", again.status === 200 && again.json?.returns?.some((row) => row.status === "filed"));

const sso = await fetch(`${base}/api/auth/sso`, { redirect: "manual" });
check("SSO route responds", sso.status === 307 || sso.status === 302 || sso.status === 200, `HTTP ${sso.status}`);

const manifest = await fetch(`${base}/manifest.webmanifest`);
const manifestJson = await manifest.json().catch(() => null);
check("mobile manifest has icons", manifest.status === 200 && manifestJson?.icons?.length === 2, `HTTP ${manifest.status}`);

if (failures.length) {
  console.error(`FAILED ${failures.length}, passed ${passed}`);
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}
console.log(`Passed ${passed} workplace checks.`);
