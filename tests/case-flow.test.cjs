const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");
const { orderedCases, publishedPackages, validate } = require("../engine/catalog.js");
const { createSequence, survival } = require("../engine/case-flow.js");
const { createStore, KEY } = require("../engine/progress.js");
const { stageSeason1 } = require("../scripts/stage-season1.cjs");
const { copyWebAssets } = require("../desktop/assets.cjs");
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

test("the release stages season one thumbnails and case scenes and excludes future cases", t => {
  const work = fs.mkdtempSync(path.join(os.tmpdir(), "misdiagnosed-season1-"));
  t.after(() => fs.rmSync(work, { recursive: true, force: true }));
  const staged = path.join(work, "web");
  stageSeason1(path.resolve(__dirname, ".."), staged);
  const release = validate(JSON.parse(fs.readFileSync(path.join(staged, "cases/catalog.json"), "utf8")));
  assert.deepEqual(release.packages.map(pack => pack.id), ["season-1"]);
  assert.deepEqual(release.packages[0].cases.map(entry => entry.id), expected);
  assert.match(fs.readFileSync(path.join(staged, "START-HERE.txt"), "utf8"), /http:\/\/127\.0\.0\.1:8765\/\?cases/);
  const art = "assets/season-1/noir";
  const sceneFiles = fs.readdirSync(path.join(staged, art, "scene")).sort();
  const lastCuts = [16, 16, 14, 18, 10, 10, 10, 10, 11, 10];
  const unavailableCuts = [[4], [2], [2, 3], [2]];
  assert.deepEqual(fs.readdirSync(path.join(staged, "assets/season-1")).sort(), ["bgm", "noir"]);
  assert.deepEqual(fs.readdirSync(path.join(staged, art)).sort(), ["opening", "scene"]);
  assert.equal(fs.readdirSync(path.join(staged, art, "opening")).length, 10);
  for (const entry of release.packages[0].cases) {
    const caseId = entry.id.replace("-", "");
    const index = Number(entry.id.slice(-3)) - 1;
    const cut = caseId === "case002" ? "02" : "01";
    assert.ok(entry.thumbnail.startsWith(`${art}/opening/${caseId}_${cut}_`));
    assert.equal(entry.thumbnailLarge, undefined);
    const html = fs.readFileSync(path.join(staged, entry.legacyRoute), "utf8");
    assert.ok(html.split('<main class="ug-shell"')[0].includes(`src="./${entry.thumbnail}"`));
    const scenes = sceneFiles.filter(name => name.startsWith(caseId + "_"));
    const expectedCuts = Array.from({ length: lastCuts[index] - 1 }, (_, n) => n + 2)
      .filter(n => !unavailableCuts[index]?.includes(n));
    assert.deepEqual(scenes.map(name => Number(name.split("_")[1])), expectedCuts, caseId);
    for (const file of [entry.thumbnail, ...scenes.map(name => `${art}/scene/${name}`)]) {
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

test("the web trial includes only the first three cases and uses separate storage", t => {
  const staged = fs.mkdtempSync(path.join(os.tmpdir(), "misdiagnosed-trial-"));
  t.after(() => fs.rmSync(staged, { recursive: true, force: true }));
  stageSeason1(path.resolve(__dirname, ".."), staged, { trial: true });
  const { packages: [season] } = validate(JSON.parse(fs.readFileSync(path.join(staged, "cases/catalog.json"), "utf8")));
  assert.deepEqual(season.cases.map(entry => entry.id), expected.slice(0, 3));
  assert.equal(createSequence({ packages: [season] }).grant("case-003", "both"), undefined);
  assert.deepEqual(fs.readdirSync(staged).filter(name => name.endsWith(".html")).sort(),
    ["case002.html", "case003.html", "index.html", "progress.html"]);
  const art = path.join(staged, "assets/season-1/noir");
  assert.deepEqual(fs.readdirSync(path.join(staged, "assets/season-1")).sort(), ["bgm", "noir"]);
  assert.deepEqual(fs.readdirSync(path.join(art, "opening")).sort(), season.cases.map(entry => path.basename(entry.thumbnail)));
  const scenes = fs.readdirSync(path.join(art, "scene"));
  assert.equal(scenes.length, 39);
  for (const [caseId, count] of [["case001", 14], ["case002", 14], ["case003", 11]]) {
    assert.equal(scenes.filter(file => file.startsWith(caseId + "_")).length, count);
  }
  for (const asset of ["assets/shared/brand/undiagnosed-title.png", "assets/shared/clinical-reasoning/room-background.png"]) {
    assert.deepEqual(fs.readFileSync(path.join(staged, asset)), fs.readFileSync(path.resolve(__dirname, "..", asset)));
  }
  const read = file => fs.readFileSync(path.join(staged, file), "utf8");
  for (const file of ["engine/progress.js", "engine/legacy-player.js", "engine/home.js"]) {
    assert.match(read(file), /"misdiagnosed\.progress\.trial"/);
    assert.doesNotMatch(read(file), /"misdiagnosed\.progress"/);
  }
  assert.match(read("engine/case-flow.js"), /"misdiagnosed\.case-reveals\.trial"/);
  assert.match(read("game-sfx.js"), /"ug-sfx\.trial"/);
});

test("web and Windows package the shared reasoning room background", t => {
  const work = fs.mkdtempSync(path.join(os.tmpdir(), "misdiagnosed-room-art-"));
  t.after(() => fs.rmSync(work, { recursive: true, force: true }));
  const source = path.join(work, "source");
  const target = path.join(work, "trial");
  stageSeason1(path.resolve(__dirname, ".."), source);
  fs.mkdirSync(path.join(source, "docs"));
  fs.copyFileSync(path.join(source, "START-HERE.txt"), path.join(source, "docs/season1-web-start.txt"));

  const assetFolder = "assets/shared/clinical-reasoning";
  const background = assetFolder + "/room-background.png";
  const unreferenced = assetFolder + "/unused.png";
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jK3sAAAAASUVORK5CYII=", "base64");
  fs.mkdirSync(path.join(source, assetFolder), { recursive: true });
  fs.writeFileSync(path.join(source, background), png);
  fs.writeFileSync(path.join(source, unreferenced), png);
  fs.appendFileSync(path.join(source, "engine/reasoning-room.css"),
    '\n.cr-room { --reasoning-room-art: url("../' + background + '?v=1"); }\n');

  stageSeason1(source, target, { trial: true });
  assert.deepEqual(fs.readFileSync(path.join(target, background)), png);
  assert.equal(fs.existsSync(path.join(target, unreferenced)), false);
  assert.equal(fs.existsSync(path.join(target, "case004.html")), false);

  const windows = path.join(work, "windows");
  copyWebAssets(source, windows);
  assert.deepEqual(fs.readFileSync(path.join(windows, background)), png);
  assert.match(fs.readFileSync(path.join(windows, "engine/reasoning-room.css"), "utf8"), /room-background\.png/);
});
