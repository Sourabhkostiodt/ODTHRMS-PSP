const http = require("http");

function request(method, path, body, cookie) {
  return new Promise((resolve, reject) => {
    const data = body ? JSON.stringify(body) : null;
    const req = http.request(
      {
        hostname: "localhost",
        port: 3847,
        path,
        method,
        headers: {
          "Content-Type": "application/json",
          ...(cookie ? { Cookie: cookie } : {}),
          ...(data ? { "Content-Length": Buffer.byteLength(data) } : {}),
        },
      },
      (res) => {
        let raw = "";
        res.on("data", (chunk) => (raw += chunk));
        res.on("end", () => {
          const setCookie = res.headers["set-cookie"]?.[0]?.split(";")[0] ?? cookie;
          resolve({ status: res.statusCode, cookie: setCookie, body: raw });
        });
      },
    );
    req.on("error", reject);
    if (data) req.write(data);
    req.end();
  });
}

(async () => {
  const login = await request("POST", "/api/auth/login", {
    email: "owner@orangestar.com",
    password: "password",
  });
  console.log("login", login.status, login.body.slice(0, 120));
  const create = await request(
    "POST",
    "/api/users",
    { name: "Nisha Verma", email: "nisha@company.com", role: "employee" },
    login.cookie,
  );
  console.log("create", create.status, create.body.slice(0, 200));
  const users = await request("GET", "/api/users", null, login.cookie);
  const parsed = JSON.parse(users.body);
  console.log(
    "users",
    users.status,
    parsed.data?.map((u) => `${u.email}:${u.role}`).join(", "),
  );
  const employees = await request("GET", "/api/employees", null, login.cookie);
  const emp = JSON.parse(employees.body);
  console.log(
    "employees",
    employees.status,
    emp.data?.[0]?.employeeCode,
    emp.meta?.total,
  );
})();
