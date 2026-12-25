import { findEmployee, presentEmployee } from "@/lib/data";
import { latestFor, slipsFor } from "@/lib/payroll";
import { jsonError, jsonOk, requireUser, simulateLatency } from "@/lib/api";

export async function GET() {
  await simulateLatency();
  const auth = await requireUser();
  if (auth.error) return auth.error;

  const employee = findEmployee(auth.user.employeeId);
  if (!employee) return jsonError(404, "NOT_FOUND", "No employee linked to this account.");

  const record = presentEmployee(employee, auth.user);
  const latest = latestFor(auth.user.employeeId);

  return jsonOk({
    data: {
      employee: {
        id: record.id,
        name: `${record.firstName} ${record.lastName}`,
        designation: record.designation,
        department: record.department,
        location: record.location,
        dateOfBirth: record.dateOfBirth,
        pan: record.pan,
        uan: record.uan,
        pfNumber: record.pfNumber,
        aadhaarMasked: record.aadhaarMasked,
        bank: record.bank,
        documents: record.documents,
        canViewPrivate: record.canViewPrivate,
        emergencyContact: record.emergencyContact,
      },
      payroll: latest
        ? {
            id: latest.id,
            payPeriod: latest.payPeriod,
            month: latest.month,
            workingDays: latest.workingDays,
            paidDays: latest.paidDays,
            lopDays: latest.lopDays,
            netPay: latest.netPay,
            grossPay: latest.grossPay,
            status: latest.status,
            paymentDate: latest.paymentDate,
          }
        : null,
      payHistory: slipsFor(auth.user.employeeId).map((slip) => ({
        id: slip.id,
        payPeriod: slip.payPeriod,
        month: slip.month,
        netPay: slip.netPay,
        paymentDate: slip.paymentDate,
        status: slip.status,
      })),
      statutory: {
        pf: record.pfNumber
          ? { status: "available", number: record.pfNumber, uan: record.uan }
          : { status: "unavailable", number: null, uan: null },
        esi: { status: "not_eligible" as const },
        pt: {
          state: record.location === "Mumbai" || record.location === "Pune" ? "Maharashtra" : "Karnataka",
          registeredLocation: record.location,
        },
      },
      identity: {
        panVerified: Boolean(record.pan && record.pan !== "Restricted"),
        pan: record.pan,
        name: `${record.firstName} ${record.lastName}`,
        dateOfBirth: record.dateOfBirth,
        parentName: record.emergencyContact?.name ?? "—",
      },
    },
  });
}
