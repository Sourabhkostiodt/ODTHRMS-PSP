const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..", "src");
const pairs = [
  ["Asha Menon", "Harsh Dubey"],
  ["Rahul Iyer", "Jeet Kumar Narekar"],
  ["Priya Nair", "Sourabh Kosti"],
  ["Kabir Joshi", "Himanshi Joshi"],
  ["Sana Qureshi", "Anuj Manjhi"],
  ["Arjun Desai", "Aman Soni"],
  ["Neha Gupta", "Neha Kumari"],
  ["Ishaan Malhotra", "Piyush Bijwey"],
  ["Nikhil Rao", "Praveen Mewada"],
  ["Tara Krishnan", "Praveen Mewada"],
  ["Dev Kapoor", "Dhaval Jain"],
  ["Vikram Patel", "Saji Temre"],
  ["Meera Shah", "Shikha Somani"],
  ["Ananya Reddy", "Vishakha Maamur"],
];

function walk(dir, acc = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, acc);
    else if (/\.(ts|tsx)$/.test(entry.name)) acc.push(full);
  }
  return acc;
}

let files = 0;
for (const file of walk(root)) {
  if (file.includes(`${path.sep}odt-people.ts`)) continue;
  let source = fs.readFileSync(file, "utf8");
  const original = source;
  for (const [from, to] of pairs) source = source.split(from).join(to);
  // old demo emails → ODT
  source = source.split("admin@company.com").join("shikha.somani@orangedatatech.com");
  source = source.split("rahul@company.com").join("jeet.kumar@orangedatatech.com");
  source = source.split("priya@company.com").join("sourabh.kosti@orangedatatech.com");
  source = source.split("owner@orangestar.com").join("harsh.dubey@orangedatatech.com");
  if (source !== original) {
    fs.writeFileSync(file, source);
    files += 1;
  }
}
console.log("renamed in", files, "files");
