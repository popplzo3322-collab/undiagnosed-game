const fs = require("node:fs");
const { validateCase } = require("../engine/case-data.js");

for (const filename of process.argv.slice(2)) {
  const data = JSON.parse(fs.readFileSync(filename, "utf8"));
  validateCase(data);
  console.log("OK " + filename);
}

if (process.argv.length < 3) {
  console.error("Usage: node tests/validate-case.cjs <case.json>");
  process.exitCode = 1;
}
