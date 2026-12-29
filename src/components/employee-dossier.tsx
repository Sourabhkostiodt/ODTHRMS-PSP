import Link from "next/link";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { monthLabel } from "@/lib/clock";
import { formatCurrency, formatDate, fullName } from "@/lib/utils";
import type { AttendanceSummary, EmployeeRecord } from "@/lib/types";

const statusVariant = {
  active: "success",
  on_leave: "warning",
  probation: "secondary",
  exited: "danger",
} as const;

export function EmployeeDossier({
  employee,
  manager,
  reports,
  chain,
  attendance,
}: {
  employee: EmployeeRecord;
  manager: EmployeeRecord | null;
  reports: EmployeeRecord[];
  chain: EmployeeRecord[];
  attendance: AttendanceSummary | null;
}) {
  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-soft dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex items-start gap-4">
            <Avatar className="h-14 w-14">
              <AvatarFallback>{employee.avatarInitials}</AvatarFallback>
            </Avatar>
            <div className="min-w-0">
              <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                {fullName(employee)}
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400">{employee.designation}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                <Badge variant={statusVariant[employee.status]}>
                  {employee.status.replace("_", " ")}
                </Badge>
                <Badge variant="outline">{employee.grade}</Badge>
                <Badge variant="secondary">{employee.workMode}</Badge>
              </div>
            </div>
          </div>
          <dl className="grid grid-cols-2 gap-4 text-sm sm:grid-cols-4 lg:max-w-2xl lg:flex-1">
            <Field label="Employee code" value={employee.employeeCode} />
            <Field label="Work email" value={employee.email} />
            <Field label="Phone" value={employee.phone} />
            <Field label="Location" value={employee.location} />
          </dl>
        </div>
      </section>

      <div className="grid gap-4 md:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-soft dark:border-slate-800 dark:bg-slate-900">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Reporting line</h3>
          <ol className="mt-3 space-y-2">
            {chain.map((person, index) => {
              const isSelf = person.id === employee.id;
              return (
                <li key={person.id} className="flex items-center gap-2">
                  <span className="w-5 text-xs text-slate-400 dark:text-slate-500">{index + 1}</span>
                  <Link
                    href={`/employees/${person.id}`}
                    className={
                      isSelf
                        ? "text-sm font-semibold text-orange-900 dark:text-orange-200"
                        : "text-sm text-slate-700 hover:text-orange-900 dark:text-slate-300 dark:hover:text-orange-200"
                    }
                  >
                    {fullName(person)}
                    <span className="ml-2 text-xs text-slate-500 dark:text-slate-400">
                      {person.designation}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ol>
          <p className="mt-4 text-xs text-slate-500 dark:text-slate-400">
            {manager
              ? `Reports to ${fullName(manager)}, ${manager.designation}.`
              : "Top of the reporting line."}
          </p>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-soft dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Direct reports</h3>
            <span className="text-xs text-slate-500 dark:text-slate-400">{reports.length}</span>
          </div>
          {reports.length === 0 ? (
            <p className="mt-3 text-sm text-slate-600 dark:text-slate-400">No one reports to this role.</p>
          ) : (
            <ul className="mt-3 space-y-2">
              {reports.map((person) => (
                <li key={person.id}>
                  <Link
                    href={`/employees/${person.id}`}
                    className="flex items-center gap-3 rounded-lg px-2 py-1.5 hover:bg-slate-50 dark:hover:bg-slate-800/70"
                  >
                    <Avatar className="h-8 w-8">
                      <AvatarFallback className="text-[11px]">
                        {person.avatarInitials}
                      </AvatarFallback>
                    </Avatar>
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                        {fullName(person)}
                      </span>
                      <span className="block truncate text-xs text-slate-500 dark:text-slate-400">
                        {person.designation}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-soft dark:border-slate-800 dark:bg-slate-900">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Job</h3>
        <dl className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          <Field label="Department" value={employee.department} />
          <Field label="Designation" value={employee.designation} />
          <Field label="Grade" value={employee.grade} />
          <Field label="Employment" value={employee.employmentType} />
          <Field label="Work mode" value={employee.workMode} />
          <Field label="Shift" value={employee.shift} />
          <Field label="Cost center" value={employee.costCenter} />
          <Field label="Joined" value={formatDate(employee.joinDate)} />
          <Field label="Notice period" value={`${employee.noticePeriodDays} days`} />
          <Field
            label="Probation ends"
            value={employee.probationEnd ? formatDate(employee.probationEnd) : "Confirmed"}
          />
          <Field label="Manager" value={manager ? fullName(manager) : "—"} />
          <Field label="Date of birth" value={formatDate(employee.dateOfBirth)} />
        </dl>
      </section>

      {attendance ? (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-soft dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {monthLabel(attendance.month)} attendance
            </h3>
            <Link href="/attendance" className="text-sm font-medium text-orange-800 dark:text-orange-300">
              Open timesheet
            </Link>
          </div>
          <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <Mini label="Present" value={String(attendance.presentDays)} />
            <Mini label="Leave" value={String(attendance.leaveDays)} />
            <Mini label="Half days" value={String(attendance.halfDays)} />
            <Mini label="Late" value={String(attendance.lateDays)} />
            <Mini label="Absent" value={String(attendance.absentDays)} />
            <Mini label="Avg hours" value={attendance.averageHours.toFixed(1)} />
          </dl>
        </section>
      ) : null}

      {employee.canViewPrivate && employee.compensation ? (
        <>
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-soft dark:border-slate-800 dark:bg-slate-900">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Compensation</h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Annual CTC includes employer PF and gratuity. Take-home is before loss of pay.
            </p>
            <dl className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Field
                label="Annual CTC"
                value={formatCurrency(employee.compensation.annualCtc)}
              />
              <Field
                label="Monthly gross"
                value={formatCurrency(employee.compensation.monthlyGross)}
              />
              <Field
                label="Monthly take-home"
                value={formatCurrency(employee.compensation.monthlyNet)}
              />
              <Field
                label="Monthly TDS"
                value={formatCurrency(employee.compensation.monthlyTds)}
              />
            </dl>
            <div className="mt-4 overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800">
              <table className="min-w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-[0.12em] text-slate-500 dark:bg-slate-800/70 dark:text-slate-400">
                  <tr>
                    <th className="px-3 py-2 font-medium">Component</th>
                    <th className="px-3 py-2 font-medium">Monthly</th>
                    <th className="px-3 py-2 font-medium">Side</th>
                  </tr>
                </thead>
                <tbody>
                  <PayRow label="Basic" amount={employee.compensation.basic} side="Earning" />
                  <PayRow label="HRA" amount={employee.compensation.hra} side="Earning" />
                  <PayRow
                    label="Special allowance"
                    amount={employee.compensation.specialAllowance}
                    side="Earning"
                  />
                  <PayRow label="Employee PF" amount={employee.compensation.monthlyPf} side="Deduction" />
                  <PayRow label="Professional tax" amount={employee.compensation.monthlyPt} side="Deduction" />
                  <PayRow label="Employer PF" amount={employee.compensation.monthlyEmployerPf} side="Employer" />
                  <PayRow label="Gratuity" amount={employee.compensation.monthlyGratuity} side="Employer" />
                </tbody>
              </table>
            </div>
          </section>

          <section className="grid gap-4 lg:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-soft dark:border-slate-800 dark:bg-slate-900">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Personal</h3>
              <dl className="mt-4 grid gap-4 sm:grid-cols-2">
                <Field label="Gender" value={employee.gender} />
                <Field label="Blood group" value={employee.bloodGroup} />
                <Field label="Marital status" value={employee.maritalStatus} />
                <Field label="Address" value={employee.address} />
                <Field label="Emergency contact" value={employee.emergencyContact.name} />
                <Field
                  label="Relation / phone"
                  value={`${employee.emergencyContact.relation} · ${employee.emergencyContact.phone}`}
                />
              </dl>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-soft dark:border-slate-800 dark:bg-slate-900">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Identity and bank</h3>
              <dl className="mt-4 grid gap-4 sm:grid-cols-2">
                <Field label="PAN" value={employee.pan} />
                <Field label="UAN" value={employee.uan} />
                <Field label="Aadhaar" value={employee.aadhaarMasked} />
                <Field label="PF number" value={employee.pfNumber} />
                <Field label="Bank" value={employee.bank.name} />
                <Field label="Account" value={employee.bank.accountMasked} />
                <Field label="IFSC" value={employee.bank.ifsc} />
              </dl>
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-soft dark:border-slate-800 dark:bg-slate-900">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Documents</h3>
            <ul className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
              {employee.documents.map((document) => (
                <li
                  key={document.id}
                  className="flex items-center justify-between gap-3 py-2.5 text-sm"
                >
                  <span>
                    <span className="font-medium text-slate-900 dark:text-slate-100">{document.name}</span>
                    <span className="ml-2 text-xs uppercase tracking-[0.12em] text-slate-400 dark:text-slate-500">
                      {document.category}
                    </span>
                  </span>
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    {formatDate(document.updatedAt)}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        </>
      ) : (
        <section className="rounded-2xl border border-dashed border-slate-300 bg-white/80 p-5 text-sm text-slate-600 dark:border-slate-700 dark:bg-slate-900/80 dark:text-slate-400">
          Salary, bank, identity, and personal documents stay with the employee and HR.
          Sign in as the HR admin to open the full record.
        </section>
      )}
    </div>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-[11px] font-medium uppercase tracking-[0.14em] text-slate-500 dark:text-slate-400">
        {label}
      </dt>
      <dd className="mt-1 break-words text-sm font-medium text-slate-900 dark:text-slate-100">{value}</dd>
    </div>
  );
}

function Mini({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-slate-50 px-3 py-2 dark:bg-slate-800/70">
      <dt className="text-[11px] uppercase tracking-[0.12em] text-slate-500 dark:text-slate-400">{label}</dt>
      <dd className="mt-1 text-lg font-semibold text-slate-900 dark:text-slate-100">{value}</dd>
    </div>
  );
}

function PayRow({
  label,
  amount,
  side,
}: {
  label: string;
  amount: number;
  side: string;
}) {
  return (
    <tr className="border-t border-slate-100 dark:border-slate-800">
      <td className="px-3 py-2 text-slate-800 dark:text-slate-200">{label}</td>
      <td className="px-3 py-2 font-medium text-slate-900 dark:text-slate-100">{formatCurrency(amount)}</td>
      <td className="px-3 py-2 text-xs uppercase tracking-[0.12em] text-slate-500 dark:text-slate-400">
        {side}
      </td>
    </tr>
  );
}
