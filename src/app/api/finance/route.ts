import { findEmployee, presentEmployee } from "@/lib/data";
import { latestFor, rebuildPayslips, slipsFor } from "@/lib/payroll";
import { jsonError, jsonOk, requireUser, simulateLatency } from "@/lib/api";

function ptState(location: string) {
  if (location === "Mumbai" || location === "Pune") return "Maharashtra";
  if (location === "Indore" || location === "Bhopal") return "Madhya Pradesh";
  if (location === "Bengaluru" || location === "Bangalore") return "Karnataka";
  if (location === "Hyderabad") return "Telangana";
  if (location === "Chennai") return "Tamil Nadu";
  return location || "—";
}

export async function GET() {
  await simulateLatency();
  const auth = await requireUser();
  if (auth.error) return auth.error;
  rebuildPayslips();

  const employee = findEmployee(auth.user.employeeId);
  if (!employee) return jsonError(404, "NOT_FOUND", "No employee linked to this account.");

  const record = presentEmployee(employee, auth.user);
  const latest = latestFor(auth.user.employeeId);
  const fatherName = record.identityDocs.find((doc) => doc.fatherName)?.fatherName;
  const parentName =
    fatherName ||
    (record.emergencyContact?.relation?.toLowerCase().includes("father") ||
    record.emergencyContact?.relation?.toLowerCase().includes("mother") ||
    record.emergencyContact?.relation?.toLowerCase().includes("parent")
      ? record.emergencyContact.name
      : record.emergencyContact?.name) ||
    "—";
  const monthlyGross = record.compensation?.monthlyGross ?? latest?.grossPay ?? 0;
  const esiEligible = monthlyGross > 0 && monthlyGross <= 21000;
  const tds = latest?.components.find((item) => item.label.toLowerCase().includes("tax"))?.amount ?? null;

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
            tds,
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
        esi: esiEligible
          ? { status: "eligible" as const, wageLimit: 21000 }
          : { status: "not_eligible" as const, wageLimit: 21000 },
        pt: {
          state: ptState(record.location),
          registeredLocation: record.location,
        },
      },
      identity: {
        panVerified: Boolean(record.pan && record.pan !== "Restricted"),
        pan: record.pan,
        name: `${record.firstName} ${record.lastName}`,
        dateOfBirth: record.dateOfBirth,
        parentName,
      },
    },
  });
}
