const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");
const { orderedCases, publishedPackages, validate } = require("../engine/catalog.js");
const { createSequence, survival } = require("../engine/case-flow.js");
const { createStore, KEY } = require("../engine/progress.js");
const { stageSeason1 } = require("../scripts/stage-season1.cjs");
const { scenarios, variants, delayedReports } = require("./logic-fixtures.cjs");
const { currentRows, deaths } = require("./season1-endings.cjs");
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
  for (const [index, id] of expected.entries()) {
    assert.equal(sequence.available(id, empty), index === 0);
    assert.equal(sequence.next(id, empty), null);
  }
  assert.equal(sequence.next("case-010", empty), null);
  assert.equal(sequence.grant("case-010", "A"), undefined);
  assert.equal(sequence.next("case-011", empty), null);
  assert.equal(sequence.available("case-011", empty), false);
  assert.ok(!publishedPackages(catalog).some(pack => pack.id === "season-2"));
});

test("every reachable Season 1 ending ID has an explicit survival status and the correct grant", () => {
  const sequence = createSequence(catalog);
  let total = 0;
  let deathCount = 0;
  for (const [i, entry] of orderedCases(season).entries()) {
    const n = i + 1;
    const oldIds = new Set([...scenarios[n].map(row => row.ending).filter(Boolean),
      ...variants.filter(row => row.n === n).map(row => row.id),
      ...delayedReports.filter(row => row.n === n).map(row => row.ending)]);
    const ids = new Set(currentRows(n).map(row => row.ending));
    assert.deepEqual(Object.keys(entry.endingSurvival).sort(), [...ids].sort(), entry.id);
    assert.ok([...oldIds].every(id => ids.has(id)), "Existing endings remain reachable");
    const fatalIds = new Set(deaths[n].map(row => row.ending));
    assert.ok(fatalIds.size);
    for (const id of ids) {
      const key = entry.id + "/" + id;
      const verdict = fatalIds.has(id) ? "DECEASED" : "SURVIVED";
      assert.equal(survival(entry, id), verdict, key);
      const next = verdict === "SURVIVED" ? expected[i + 1] : undefined;
      assert.equal(sequence.grant(entry.id, id), next, key);
    }
    assert.equal(sequence.grant(entry.id, "unknown-id"), undefined);
    assert.equal(survival(entry, "unknown-id"), "UNDETERMINED");
    total += ids.size;
    deathCount += fatalIds.size;
  }
  assert.deepEqual([total, deathCount], [62, 13]);
});

test("migration grants access from exact surviving endings and preserves old starts and records", () => {
  const sequence = createSequence(catalog);
  const completed = { cases: { "case-003": { plays: 2, endings: ["none", "bothIncomplete"], achievements: ["old"] } }, runs: {} };
  const death = { cases: { "case-003": { plays: 1, endings: ["none"], clears: 1 } }, runs: {} };
  const newlyConfirmed = { cases: { "case-001": { plays: 1, endings: ["D-shock"] } }, runs: {} };
  assert.equal(sequence.available("case-001", empty), true);
  assert.equal(sequence.next("case-003", empty), null);
  assert.equal(sequence.next("case-003", death), null);
  assert.equal(sequence.next("case-001", newlyConfirmed), null);
  assert.equal(sequence.next("case-003", completed).id, "case-004");
  assert.equal(sequence.assignment("case-003", "bothIncomplete", death, completed).id, "case-004");
  assert.equal(sequence.assignment("case-003", "bothIncomplete", completed, completed), null);
  assert.equal(sequence.outcome("case-003", "none", death).assignment, "held");
  assert.equal(sequence.outcome("case-003", "none", completed).assignment, "available");
  assert.equal(sequence.outcome("case-010", "D-electrolyte-crisis", completed).assignment, null);
  const resumed = { ...empty, runs: { "case-007": { revision: 1 } } };
  assert.equal(sequence.available("case-007", resumed), true);
  assert.equal(sequence.available("case-008", resumed), false);
  assert.equal(sequence.available("case-006", resumed), false);
  assert.equal(sequence.available("case-003", completed), true);
  assert.deepEqual(completed.cases["case-003"].achievements, ["old"]);
});

test("a durable grant is saved with the completion and survives stale and fatal replays", () => {
  const storage = new Map();
  const store = createStore({ getItem: key => storage.get(key), setItem: (key, value) => storage.set(key, value) });
  const sequence = createSequence(catalog);
  const result = { ending: "human", clear: false, achievements: ["existing"], apSpent: 10, testsOrdered: 1, turnsPlayed: 4 };
  assert.equal(store.saveRun("case-003", { stamp: "first" }), true);
  assert.equal(store.complete("case-003", result, "first", sequence.grant("case-003", result.ending)), true);
  assert.equal(store.complete("case-003", result, "first", "case-004"), false);
  assert.equal(store.saveRun("case-003", { stamp: "second" }), true);
  assert.equal(store.complete("case-003", { ...result, ending: "none" }, "second"), true);
  const saved = JSON.parse(storage.get(KEY));
  assert.equal(saved.version, 2);
  assert.equal(saved.cases["case-003"].plays, 2);
  assert.deepEqual(saved.cases["case-003"].unlockedCases, ["case-004"]);
  assert.deepEqual(saved.cases["case-003"].endings, ["human", "none"]);
  assert.deepEqual(saved.cases["case-003"].achievements, ["existing"]);
  assert.equal(saved.runs["case-003"], undefined);
  saved.cases["case-003"].endings = ["none"];
  assert.equal(sequence.available("case-004", saved), true);
});

test("a completion that cannot be written does not grant persistent access", () => {
  const store = createStore({ getItem: () => null, setItem() { throw Error("Cannot write"); } });
  const ending = { ending: "B", clear: false, achievements: [], apSpent: 2, testsOrdered: 0, turnsPlayed: 4 };
  assert.equal(store.complete("case-001", ending, undefined, "case-002"), true);
  assert.equal(store.read().temporary, true);
  assert.equal(createSequence(catalog).available("case-002", store.readPersisted()), false);
});

test("the release stages both thumbnail sizes for season one and excludes future cases", t => {
  const work = fs.mkdtempSync(path.join(os.tmpdir(), "misdiagnosed-season1-"));
  t.after(() => fs.rmSync(work, { recursive: true, force: true }));
  const staged = path.join(work, "web");
  stageSeason1(path.resolve(__dirname, ".."), staged);
  const release = validate(JSON.parse(fs.readFileSync(path.join(staged, "cases/catalog.json"), "utf8")));
  assert.deepEqual(release.packages.map(pack => pack.id), ["season-1"]);
  assert.deepEqual(release.packages[0].cases.map(entry => entry.id), expected);
  assert.match(fs.readFileSync(path.join(staged, "START-HERE.txt"), "utf8"), /http:\/\/127\.0\.0\.1:8765\/\?cases/);
  for (const entry of release.packages[0].cases) {
    assert.ok(fs.existsSync(path.join(staged, entry.legacyRoute)));
    const base = "assets/season-1/thumbnails/" + entry.id.replace("-", "");
    assert.equal(entry.thumbnail, base + ".webp");
    assert.equal(entry.thumbnailLarge, base + "-960.webp");
    for (const file of [entry.thumbnail, entry.thumbnailLarge]) {
      const image = fs.readFileSync(path.join(staged, file));
      assert.equal(image.toString("ascii", 0, 4), "RIFF", file);
      assert.equal(image.toString("ascii", 8, 12), "WEBP", file);
    }
  }
  for (const file of ["case011.html", "cases/case011.js", "cases/case011-data.js",
    "case020.html", "case-reference-season2.js", "tutorial002.html", "side001.html", "cases/example/manifest.json",
    "UNDIAGNOSED_Season1_Thumbnails_Originals.zip", "assets/season-1/thumbnails/case001.png"]) {
    assert.equal(fs.existsSync(path.join(staged, file)), false, file);
  }
  assert.throws(() => stageSeason1(path.resolve(__dirname, ".."), staged), /empty directory/);
});
