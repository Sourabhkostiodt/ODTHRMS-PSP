const base = process.argv[2] || "http://localhost:3847";

async function login(email) {
  const response = await fetch(`${base}/api/auth/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email, password: "password" }),
  });
  return response.headers.getSetCookie().map((value) => value.split(";")[0]).join("; ");
}

async function call(cookie, path, method = "GET", body) {
  const response = await fetch(`${base}${path}`, {
    method,
    headers: { "content-type": "application/json", cookie },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: response.status, json: await response.json().catch(() => null) };
}

const hr = await login("shikha.somani@orangedatatech.com");
const stamp = Date.now().toString(36);
const email = `exit.${stamp}@orangedatatech.com`;
const offer = await call(hr, "/api/workplace", "POST", {
  action: "issue_offer",
  candidateName: `Exit ${stamp}`,
  email,
  jobTitle: "Analyst",
  annualCtc: 480000,
  joinDate: "2026-12-29",
});
const issued = offer.json?.offers?.find((row) => row.candidateName === `Exit ${stamp}`);
const joined = await call(hr, "/api/workplace", "POST", { action: "accept_offer", id: issued.id });
if (joined.status !== 200) {
  console.error(joined.json);
  process.exit(1);
}
const person = await login(email);
const requested = await call(person, "/api/workplace", "POST", {
  action: "request_exit",
  lastDay: "2026-12-31",
  reason: "Relocation",
});
const exit = requested.json?.exits?.find((row) => row.status === "requested");
for (const area of ["hr", "it", "finance"]) {
  const cleared = await call(hr, "/api/workplace", "POST", { action: "clear_exit", id: exit.id, area });
  if (cleared.status !== 200) {
    console.error(area, cleared.json);
    process.exit(1);
  }
}
const settled = await call(hr, "/api/workplace", "POST", { action: "settle_exit", id: exit.id });
const directory = await call(hr, `/api/employees`);
const row = directory.json?.data?.find((item) => item.email === email) ?? directory.json?.employees?.find((item) => item.email === email);
const ok =
  requested.status === 200 &&
  settled.status === 200 &&
  settled.json?.exits?.some((item) => item.id === exit.id && item.status === "settled" && item.settlement != null) &&
  row?.status === "exited";
if (!ok) {
  console.error({ requested: requested.status, settled: settled.json, row });
  process.exit(1);
}
console.log(`Exit settled for ${email} at ${settled.json.exits.find((item) => item.id === exit.id).settlement}.`);
