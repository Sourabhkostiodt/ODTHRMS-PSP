const fs = require("fs");
const path = require("path");

const file = path.join(__dirname, "..", "src", "lib", "data.ts");
let source = fs.readFileSync(file, "utf8");

const start = source.indexOf("const roster: Seed[] = [");
const endMarker = "\nexport const employees: Employee[] = roster.map(hire);";
const end = source.indexOf(endMarker);
if (start < 0 || end < 0) {
  console.error("markers not found", { start, end });
  process.exit(1);
}

const replacement = `function seedFromOdt(person: OdtPerson, index: number): Seed {
  const serial = Number(person.code.replace(/\\D/g, "")) || 1000 + index;
  const firstInitial = person.first[0] ?? "X";
  const lastInitial = person.last.split(" ").pop()?.[0] ?? "X";
  const payBand =
    person.grade === "L6"
      ? { basic: 95000, hra: 47500, special: 42500, tds: 14000 }
      : person.grade === "L5"
        ? { basic: 72000, hra: 36000, special: 34000, tds: 9000 }
        : person.grade === "L4"
          ? { basic: 52000, hra: 26000, special: 24000, tds: 4800 }
          : person.grade === "L1"
            ? { basic: 18000, hra: 9000, special: 8000, tds: 400 }
            : { basic: 38000, hra: 19000, special: 18000, tds: 2800 };

  return {
    id: person.id,
    code: person.code,
    first: person.first,
    last: person.last,
    email: person.email,
    phone: \`+91 98\${String(700 + (serial % 100)).padStart(3, "0")} \${String(10000 + (serial % 8000)).slice(-5)}\`,
    department: person.department,
    designation: person.designation,
    location: person.location,
    joinDate: person.joinDate,
    status: person.status,
    managerId: person.managerId,
    initials: \`\${firstInitial}\${lastInitial}\`.toUpperCase(),
    grade: person.grade,
    workMode: person.workMode,
    costCenter:
      person.department === "Software Engineering"
        ? "CC-SWE"
        : person.department === "IT & Infrastructure"
          ? "CC-IT"
          : "CC-DE",
    dob: \`\${1988 + (serial % 12)}-\${String((serial % 12) + 1).padStart(2, "0")}-\${String((serial % 27) + 1).padStart(2, "0")}\`,
    gender: person.gender,
    blood: ["O+", "B+", "A+", "AB+", "O-"][serial % 5],
    marital: serial % 3 === 0 ? "Married" : "Single",
    address: \`Flat \${100 + (serial % 80)}, Scheme No. \${54 + (serial % 20)}, Vijay Nagar, Indore 452010\`,
    emergency: {
      name: "Emergency contact",
      relation: "Family",
      phone: "+91 98000 11223",
    },
    pan: \`XXXXX\${String(serial).slice(-4)}X\`,
    uan: \`100\${String(880000000 + serial).slice(-9)}\`,
    aadhaar: \`XXXX XXXX \${String(1000 + (serial % 9000)).slice(-4)}\`,
    pf: \`MP/IND/0048211/\${String(serial).padStart(7, "0")}\`,
    bank: {
      name: "HDFC Bank",
      accountMasked: \`XXXX XX\${String(serial).slice(-4)}\`,
      ifsc: "HDFC0002401",
    },
    basic: payBand.basic,
    hra: payBand.hra,
    special: payBand.special,
    tds: payBand.tds,
    notice: person.grade === "L6" || person.grade === "L5" ? 90 : 60,
    probationEnd: person.status === "probation" ? "2026-12-31" : null,
  };
}

const roster: Seed[] = ODT_PEOPLE.map(seedFromOdt);
`;

source = source.slice(0, start) + replacement + source.slice(end);
fs.writeFileSync(file, source);
console.log("roster replaced");
