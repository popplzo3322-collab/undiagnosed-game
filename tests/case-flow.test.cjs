const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");
const { orderedCases, publishedPackages, validate } = require("../engine/catalog.js");
const { createSequence } = require("../engine/case-flow.js");
const { stageSeason1 } = require("../scripts/stage-season1.cjs");
const catalog = require("../cases/catalog.json");

const season = catalog.packages.find(pack => pack.id === "season-1");
const expected = Array.from({ length: 10 }, (_, index) => "case-" + String(index + 1).padStart(3, "0"));
const empty = { cases: {}, runs: {} };

test("the case number controls order, including two and three digit numbers", () => {
  const shuffled = { ...season, cases: [...season.cases].reverse() };
  assert.deepEqual(orderedCases(shuffled).map(entry => entry.id), expected);
  assert.equal(orderedCases(shuffled)[3].difficulty.ko, "입문 · 낮은 난이도");
  assert.deepEqual(orderedCases({ order: "case-number", cases: [{ id: "case-100" }, { id: "case-20" }] })
    .map(entry => entry.id), ["case-20", "case-100"]);
  assert.equal(season.cases.length, 10);
});

test("the next case never leaves its published package", () => {
  const sequence = createSequence(catalog);
  for (let i = 0; i < expected.length - 1; i++) assert.equal(sequence.next(expected[i], empty).id, expected[i + 1]);
  assert.equal(sequence.next("case-010", empty), null);
  assert.equal(sequence.next("case-011", empty), null);
  assert.equal(sequence.available("case-011", empty), false);
  assert.ok(!publishedPackages(catalog).some(pack => pack.id === "season-2"));
  assert.equal(sequence.assignment("case-001", empty, { cases: { "case-001": { plays: 1 } } }), null);
});

test("an eligibility policy uses the same next case and preserves old records", () => {
  const sequence = createSequence(catalog, ({ previous }, progress) => progress.cases[previous.id]?.plays > 0);
  const completed = { cases: { "case-003": { plays: 1, endings: ["A"], achievements: ["old"] } }, runs: {} };
  assert.equal(sequence.available("case-001", empty), true);
  assert.equal(sequence.next("case-003", empty), null);
  assert.equal(sequence.next("case-003", completed).id, "case-004");
  assert.equal(sequence.assignment("case-003", empty, completed).id, "case-004");
  assert.equal(sequence.assignment("case-003", completed, completed), null);
  const resumed = { ...empty, runs: { "case-007": { revision: 1 } } };
  assert.equal(sequence.available("case-007", resumed), true);
  assert.equal(sequence.available("case-003", completed), true);
  assert.deepEqual(completed.cases["case-003"].achievements, ["old"]);
});

test("the release staging excludes future cases, reference and tutorial files", t => {
  const work = fs.mkdtempSync(path.join(os.tmpdir(), "misdiagnosed-season1-"));
  t.after(() => fs.rmSync(work, { recursive: true, force: true }));
  const staged = path.join(work, "web");
  stageSeason1(path.resolve(__dirname, ".."), staged);
  const release = validate(JSON.parse(fs.readFileSync(path.join(staged, "cases/catalog.json"), "utf8")));
  assert.deepEqual(release.packages.map(pack => pack.id), ["season-1"]);
  assert.deepEqual(release.packages[0].cases.map(entry => entry.id), expected);
  for (const entry of release.packages[0].cases) assert.ok(fs.existsSync(path.join(staged, entry.legacyRoute)));
  for (const file of ["case011.html", "cases/case011.js", "cases/case011-data.js",
    "case020.html", "case-reference-season2.js", "tutorial002.html", "side001.html", "cases/example/manifest.json"]) {
    assert.equal(fs.existsSync(path.join(staged, file)), false, file);
  }
  assert.throws(() => stageSeason1(path.resolve(__dirname, ".."), staged), /empty directory/);
});
