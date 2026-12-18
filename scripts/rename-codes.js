const fs = require("fs");
const file = require("path").join(__dirname, "..", "src", "lib", "data.ts");
let source = fs.readFileSync(file, "utf8");
const before = (source.match(/code: "NS-/g) || []).length;
source = source.split('code: "NS-').join('code: "OS-');
fs.writeFileSync(file, source);
console.log("updated", before, "employee codes");
