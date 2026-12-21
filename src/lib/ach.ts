/**
 * NACHA ACH file generation for payroll direct deposit (PPD credits).
 *
 * File layout (94 characters per record, blocked in groups of 10 lines):
 *   1  File Header
 *   5  Batch Header
 *   6  Entry Detail (one per employee credit, plus an optional offsetting debit)
 *   8  Batch Control
 *   9  File Control (followed by "9" padding lines up to a multiple of 10)
 *
 * This module is pure (no I/O, no state) so it can be unit-tested and reused.
 */

export const ACH_RECORD_LENGTH = 94;

export type AchAccountType = "checking" | "savings";

export type AchSettings = {
  /** Originator name printed in the batch header (max 16 chars). */
  companyName: string;
  /** 10-character originator ID, normally "1" + the 9-digit EIN. */
  companyId: string;
  /** 10-digit immediate origin assigned by the bank (often the same as companyId). */
  immediateOrigin: string;
  /** Originating bank (ODFI) display name. */
  bankName: string;
  /** 9-digit ABA routing number of the originating bank. */
  bankRoutingNumber: string;
  /** Company funding account the payroll is debited from. */
  fundingAccountNumber: string;
  fundingAccountType: AchAccountType;
  /** Shown on the employee's bank statement (max 10 chars), e.g. PAYROLL. */
  entryDescription: string;
  /** Add a balancing debit to the funding account inside the file. */
  includeOffset: boolean;
};

export type AchEntry = {
  name: string;
  routingNumber: string;
  accountNumber: string;
  accountType: AchAccountType;
  amountCents: number;
  /** Employee code or similar identifier (max 15 chars). */
  individualId: string;
};

export type AchFileInput = {
  settings: AchSettings;
  entries: AchEntry[];
  /** Date the bank should settle the credits (YYYY-MM-DD). */
  effectiveDate: string;
  /** Moment the file is created. */
  createdAt: Date;
  /** Human readable description for the batch, e.g. "DEC 2025". */
  descriptiveDate?: string;
  batchNumber?: number;
  fileIdModifier?: string;
};

export type AchFileResult = {
  content: string;
  recordCount: number;
  blockCount: number;
  entryCount: number;
  entryHash: string;
  totalCreditCents: number;
  totalDebitCents: number;
};

const TX_CODE: Record<AchAccountType, { credit: string; debit: string }> = {
  checking: { credit: "22", debit: "27" },
  savings: { credit: "32", debit: "37" },
};

const MAX_AMOUNT_CENTS = 9_999_999_999;

export function isValidRoutingNumber(value: string) {
  if (!/^\d{9}$/.test(value)) return false;
  const weights = [3, 7, 1, 3, 7, 1, 3, 7, 1];
  const sum = [...value].reduce((total, digit, index) => total + Number(digit) * weights[index], 0);
  return sum % 10 === 0;
}

export function isValidAccountNumber(value: string) {
  return /^\d{4,17}$/.test(value);
}

export function routingCheckDigit(firstEight: string) {
  const weights = [3, 7, 1, 3, 7, 1, 3, 7];
  const sum = [...firstEight].reduce((total, digit, index) => total + Number(digit) * weights[index], 0);
  return String((10 - (sum % 10)) % 10);
}

export function validateAchSettings(settings: Partial<AchSettings> | null | undefined): string[] {
  const issues: string[] = [];
  if (!settings) return ["ACH originator settings have not been configured."];
  if (!settings.companyName?.trim()) issues.push("Company name is required.");
  if (!/^[A-Za-z0-9]{10}$/.test(settings.companyId ?? "")) {
    issues.push("Company ID must be exactly 10 characters (usually 1 + your 9-digit EIN).");
  }
  if (!/^\d{10}$/.test(settings.immediateOrigin ?? "")) {
    issues.push("Immediate origin must be exactly 10 digits (provided by your bank).");
  }
  if (!settings.bankName?.trim()) issues.push("Bank name is required.");
  if (!isValidRoutingNumber(settings.bankRoutingNumber ?? "")) {
    issues.push("Bank routing number must be a valid 9-digit ABA number.");
  }
  if (!isValidAccountNumber(settings.fundingAccountNumber ?? "")) {
    issues.push("Funding account number must be 4-17 digits.");
  }
  if (settings.fundingAccountType !== "checking" && settings.fundingAccountType !== "savings") {
    issues.push("Funding account type must be checking or savings.");
  }
  if (!settings.entryDescription?.trim()) issues.push("Entry description is required (e.g. PAYROLL).");
  return issues;
}

export function validateAchEntry(entry: Pick<AchEntry, "routingNumber" | "accountNumber" | "amountCents">) {
  if (!isValidRoutingNumber(entry.routingNumber)) return "Invalid routing number.";
  if (!isValidAccountNumber(entry.accountNumber)) return "Invalid account number.";
  if (!Number.isInteger(entry.amountCents) || entry.amountCents <= 0) return "Net pay must be greater than zero.";
  if (entry.amountCents > MAX_AMOUNT_CENTS) return "Net pay exceeds the ACH single-entry limit.";
  return null;
}

/** Upper-case, strip characters NACHA does not allow, then pad or trim to length. */
function alpha(value: string, length: number) {
  const clean = value
    .toUpperCase()
    .replace(/[^A-Z0-9 .,&'/#-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return clean.slice(0, length).padEnd(length, " ");
}

function numeric(value: number | string, length: number) {
  const text = String(value).replace(/\D/g, "");
  if (text.length > length) {
    throw new Error(`Value ${text} does not fit in ${length} digits.`);
  }
  return text.padStart(length, "0");
}

function yymmdd(date: Date) {
  const year = String(date.getFullYear()).slice(-2);
  return `${year}${String(date.getMonth() + 1).padStart(2, "0")}${String(date.getDate()).padStart(2, "0")}`;
}

function effectiveYymmdd(isoDate: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) throw new Error("Effective date must be YYYY-MM-DD.");
  return `${match[1].slice(-2)}${match[2]}${match[3]}`;
}

function assertLength(line: string) {
  if (line.length !== ACH_RECORD_LENGTH) {
    throw new Error(`ACH record has length ${line.length}, expected ${ACH_RECORD_LENGTH}.`);
  }
  return line;
}

type DetailInput = {
  transactionCode: string;
  routingNumber: string;
  accountNumber: string;
  amountCents: number;
  individualId: string;
  name: string;
  traceNumber: string;
};

function detailRecord(input: DetailInput) {
  return assertLength(
    [
      "6",
      input.transactionCode,
      input.routingNumber.slice(0, 8),
      input.routingNumber.slice(8, 9),
      alpha(input.accountNumber, 17),
      numeric(input.amountCents, 10),
      alpha(input.individualId, 15),
      alpha(input.name, 22),
      "  ",
      "0",
      input.traceNumber,
    ].join(""),
  );
}

export function generateNachaFile(input: AchFileInput): AchFileResult {
  const { settings, entries } = input;
  const problems = validateAchSettings(settings);
  if (problems.length) throw new Error(problems[0]);
  if (!entries.length) throw new Error("Cannot create an ACH file without any payment entries.");

  const originatingDfi = settings.bankRoutingNumber.slice(0, 8);
  const batchNumber = numeric(input.batchNumber ?? 1, 7);
  const serviceClass = settings.includeOffset ? "200" : "220";
  const effective = effectiveYymmdd(input.effectiveDate);

  const lines: string[] = [];

  lines.push(
    assertLength(
      [
        "1",
        "01",
        ` ${settings.bankRoutingNumber}`,
        alpha(settings.immediateOrigin, 10),
        yymmdd(input.createdAt),
        `${String(input.createdAt.getHours()).padStart(2, "0")}${String(input.createdAt.getMinutes()).padStart(2, "0")}`,
        (input.fileIdModifier ?? "A").slice(0, 1).toUpperCase(),
        "094",
        "10",
        "1",
        alpha(settings.bankName, 23),
        alpha(settings.companyName, 23),
        " ".repeat(8),
      ].join(""),
    ),
  );

  lines.push(
    assertLength(
      [
        "5",
        serviceClass,
        alpha(settings.companyName, 16),
        " ".repeat(20),
        alpha(settings.companyId, 10),
        "PPD",
        alpha(settings.entryDescription, 10),
        alpha(input.descriptiveDate ?? "", 6),
        effective,
        "   ",
        "1",
        originatingDfi,
        batchNumber,
      ].join(""),
    ),
  );

  let sequence = 0;
  let totalCredit = 0;
  let totalDebit = 0;
  let hash = 0;

  const addDetail = (detail: Omit<DetailInput, "traceNumber">) => {
    sequence += 1;
    lines.push(
      detailRecord({ ...detail, traceNumber: `${originatingDfi}${numeric(sequence, 7)}` }),
    );
    hash += Number(detail.routingNumber.slice(0, 8));
  };

  for (const entry of entries) {
    const problem = validateAchEntry(entry);
    if (problem) throw new Error(`${entry.name}: ${problem}`);
    addDetail({
      transactionCode: TX_CODE[entry.accountType].credit,
      routingNumber: entry.routingNumber,
      accountNumber: entry.accountNumber,
      amountCents: entry.amountCents,
      individualId: entry.individualId,
      name: entry.name,
    });
    totalCredit += entry.amountCents;
  }

  if (settings.includeOffset) {
    addDetail({
      transactionCode: TX_CODE[settings.fundingAccountType].debit,
      routingNumber: settings.bankRoutingNumber,
      accountNumber: settings.fundingAccountNumber,
      amountCents: totalCredit,
      individualId: "PAYROLL OFFSET",
      name: settings.companyName,
    });
    totalDebit = totalCredit;
  }

  const entryHash = numeric(hash % 10_000_000_000, 10);

  lines.push(
    assertLength(
      [
        "8",
        serviceClass,
        numeric(sequence, 6),
        entryHash,
        numeric(totalDebit, 12),
        numeric(totalCredit, 12),
        alpha(settings.companyId, 10),
        " ".repeat(19),
        " ".repeat(6),
        originatingDfi,
        batchNumber,
      ].join(""),
    ),
  );

  const recordsBeforeControl = lines.length + 1;
  const blockCount = Math.ceil(recordsBeforeControl / 10);

  lines.push(
    assertLength(
      [
        "9",
        numeric(1, 6),
        numeric(blockCount, 6),
        numeric(sequence, 8),
        entryHash,
        numeric(totalDebit, 12),
        numeric(totalCredit, 12),
        " ".repeat(39),
      ].join(""),
    ),
  );

  while (lines.length % 10 !== 0) lines.push("9".repeat(ACH_RECORD_LENGTH));

  return {
    content: `${lines.join("\r\n")}\r\n`,
    recordCount: lines.length,
    blockCount,
    entryCount: sequence,
    entryHash,
    totalCreditCents: totalCredit,
    totalDebitCents: totalDebit,
  };
}

/** Mask account numbers so a file preview can be shown safely in the UI. */
export function maskAchPreview(content: string) {
  return content
    .split(/\r?\n/)
    .map((line) => {
      if (line.length !== ACH_RECORD_LENGTH || line[0] !== "6") return line;
      const account = line.slice(12, 29);
      const trimmed = account.trimEnd();
      const masked = `${"X".repeat(Math.max(trimmed.length - 4, 0))}${trimmed.slice(-4)}`.padEnd(17, " ");
      return `${line.slice(0, 12)}${masked}${line.slice(29)}`;
    })
    .join("\n");
}

export function isBusinessDay(isoDate: string) {
  const date = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(date.getTime())) return false;
  const day = date.getDay();
  return day !== 0 && day !== 6;
}

export function toIsoDate(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

/** Next weekday strictly after `from` (bank holidays are not considered). */
export function nextBusinessDay(from = new Date()) {
  const date = new Date(from.getFullYear(), from.getMonth(), from.getDate() + 1);
  while (date.getDay() === 0 || date.getDay() === 6) date.setDate(date.getDate() + 1);
  return toIsoDate(date);
}
