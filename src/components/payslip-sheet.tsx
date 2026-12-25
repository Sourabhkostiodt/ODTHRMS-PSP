import { formatCurrency, formatDate, inrInWords } from "@/lib/utils";
import type { CompanyProfile, Payslip } from "@/lib/types";

export function PayslipSheet({
  slip,
  company,
}: {
  slip: Payslip;
  company: CompanyProfile;
}) {
  const earnings = slip.components.filter((line) => line.type === "earning");
  const deductions = slip.components.filter((line) => line.type === "deduction");
  const rows = Math.max(earnings.length, deductions.length);

  return (
    <article className="payslip-sheet rounded-2xl border p-5 shadow-soft md:p-6">
      <header className="slip-line flex flex-wrap items-start justify-between gap-4 border-b pb-4">
        <div>
          <p className="slip-brand text-xs font-semibold uppercase tracking-[0.16em]">
            Orange Star
          </p>
          <h3 className="slip-strong mt-1 text-lg font-semibold">
            {company.legalName}
          </h3>
          <p className="slip-muted mt-1 max-w-md text-xs leading-relaxed">
            {company.address}
            <br />
            CIN {company.cin} · TAN {company.tan}
          </p>
        </div>
        <div className="text-left sm:text-right">
          <p className="slip-muted text-xs uppercase tracking-[0.16em]">Payslip</p>
          <p className="slip-strong text-base font-semibold">{slip.payPeriod}</p>
          <span className="slip-badge mt-2 inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium">
            {slip.status}
          </span>
        </div>
      </header>

      <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
        <Item label="Employee" value={slip.employeeName} />
        <Item label="Code" value={slip.employeeCode} />
        <Item label="Designation" value={slip.designation} />
        <Item label="Department" value={slip.department} />
        <Item label="Location" value={slip.location} />
        <Item label="PAN" value={slip.pan} />
        <Item label="UAN" value={slip.uan} />
        <Item label="PF number" value={slip.pfNumber} />
        <Item label="Paid days" value={`${slip.paidDays} / ${slip.workingDays}`} />
        <Item label="Loss of pay" value={`${slip.lopDays} day${slip.lopDays === 1 ? "" : "s"}`} />
        <Item label="Payment date" value={formatDate(slip.paymentDate)} />
        <Item label="Payment mode" value="Bank transfer" />
      </dl>

      <div className="slip-line mt-5 overflow-hidden rounded-xl border">
        <table className="min-w-full text-left text-sm">
          <thead className="slip-soft text-xs uppercase tracking-[0.12em]">
            <tr>
              <th className="slip-muted px-3 py-2 font-medium">Earnings</th>
              <th className="slip-muted px-3 py-2 text-right font-medium">Amount</th>
              <th className="slip-muted px-3 py-2 font-medium">Deductions</th>
              <th className="slip-muted px-3 py-2 text-right font-medium">Amount</th>
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: rows }).map((_, index) => (
              <tr key={index} className="slip-line border-t">
                <td className="slip-body px-3 py-2">
                  {earnings[index]?.label ?? ""}
                </td>
                <td className="slip-strong px-3 py-2 text-right font-medium">
                  {earnings[index]
                    ? formatCurrency(earnings[index].amount, slip.currency)
                    : ""}
                </td>
                <td className="slip-body px-3 py-2">
                  {deductions[index]?.label ?? ""}
                </td>
                <td className="slip-strong px-3 py-2 text-right font-medium">
                  {deductions[index]
                    ? formatCurrency(deductions[index].amount, slip.currency)
                    : ""}
                </td>
              </tr>
            ))}
            <tr className="slip-line slip-soft border-t font-medium">
              <td className="slip-strong px-3 py-2">Gross pay</td>
              <td className="slip-strong px-3 py-2 text-right">
                {formatCurrency(slip.grossPay, slip.currency)}
              </td>
              <td className="slip-strong px-3 py-2">Total deductions</td>
              <td className="slip-strong px-3 py-2 text-right">
                {formatCurrency(slip.deductions, slip.currency)}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
        <div className="rounded-xl bg-orange-900 px-4 py-4 text-white">
          <p className="text-xs uppercase tracking-[0.14em] text-orange-100">Net pay</p>
          <p className="mt-1 text-2xl font-semibold">
            {formatCurrency(slip.netPay, slip.currency)}
          </p>
          <p className="mt-2 text-sm text-orange-50">{inrInWords(slip.netPay)}</p>
        </div>
        <div className="slip-line rounded-xl border px-4 py-3 text-sm">
          <p className="slip-muted text-xs font-medium uppercase tracking-[0.12em]">
            Employer contributions
          </p>
          <ul className="mt-2 space-y-1.5">
            {slip.employerContributions.map((line) => (
              <li key={line.label} className="flex items-center justify-between">
                <span className="slip-body">{line.label}</span>
                <span className="slip-strong font-medium">
                  {formatCurrency(line.amount, slip.currency)}
                </span>
              </li>
            ))}
          </ul>
          <p className="slip-muted mt-2 text-xs">Not part of take-home pay.</p>
        </div>
      </div>

      <div className="slip-soft mt-4 grid gap-3 rounded-xl px-4 py-3 text-sm sm:grid-cols-5">
        <Ytd label="YTD gross" value={formatCurrency(slip.ytd.gross, slip.currency)} />
        <Ytd label="YTD PF" value={formatCurrency(slip.ytd.pf, slip.currency)} />
        <Ytd label="YTD tax" value={formatCurrency(slip.ytd.tax, slip.currency)} />
        <Ytd label="YTD deductions" value={formatCurrency(slip.ytd.deductions, slip.currency)} />
        <Ytd label="YTD net" value={formatCurrency(slip.ytd.net, slip.currency)} />
      </div>

      <footer className="slip-line slip-muted mt-4 flex flex-wrap items-end justify-between gap-3 border-t pt-3 text-xs">
        <p>
          Credited to {slip.bankName} {slip.accountMasked} · {slip.ifsc}
        </p>
        <p>Computer-generated payslip. Year-to-date is {fiscalYearLabel(slip.month)} through this month.</p>
      </footer>
    </article>
  );
}

function Item({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="slip-muted text-[11px] uppercase tracking-[0.12em]">{label}</dt>
      <dd className="slip-strong mt-0.5 font-medium">{value}</dd>
    </div>
  );
}

function fiscalYearLabel(month: string) {
  const [year, mon] = month.split("-").map(Number);
  const start = mon >= 4 ? year : year - 1;
  return `FY ${start}-${String(start + 1).slice(-2)}`;
}

function Ytd({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="slip-muted text-[11px] uppercase tracking-[0.12em]">{label}</p>
      <p className="slip-strong mt-0.5 font-medium">{value}</p>
    </div>
  );
}
