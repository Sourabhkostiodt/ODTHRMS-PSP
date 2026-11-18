import { employees } from "@/lib/data";
import { jsonOk, requireUser, simulateLatency } from "@/lib/api";

export async function GET(request: Request) {
  await simulateLatency();
  const auth = await requireUser();
  if (auth.error) return auth.error;

  const { searchParams } = new URL(request.url);
  const q = (searchParams.get("q") ?? "").trim().toLowerCase();
  const department = (searchParams.get("department") ?? "").trim().toLowerCase();

  let results = employees;
  if (q) {
    results = results.filter((employee) => {
      const haystack = [
        employee.firstName,
        employee.lastName,
        employee.email,
        employee.employeeCode,
        employee.designation,
        employee.department,
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }
  if (department) {
    results = results.filter(
      (employee) => employee.department.toLowerCase() === department,
    );
  }

  return jsonOk({
    data: results,
    meta: {
      total: results.length,
      departments: [...new Set(employees.map((e) => e.department))].sort(),
    },
  });
}