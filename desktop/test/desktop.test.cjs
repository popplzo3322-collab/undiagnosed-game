const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");
const { createSaveRepository, primary, backup } = require("../save-repository.cjs");
const { byteRange, cspFor, createHandler } = require("../protocol.cjs");
const { copyWebAssets } = require("../assets.cjs");
const { createProgressListener } = require("../platform.cjs");
const { parseProgress, createStore } = require("../../engine/progress.js");

function temporary(task) {
  return async t => {
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), "misdiagnosed-test-"));
    t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
    await task(directory);
  };
}

test("profile files survive recreation and recover an intact backup", temporary(directory => {
  const writer = createStore({
    getItem(key) { return [primary, backup].includes(key) ? repository.read(key) : null; },
    setItem(key, raw) { repository.write(key, raw); }
  });
  const repository = createSaveRepository(directory, parseProgress);
  writer.settings({ bgmVolume: 0.3, sfxVolume: 0.8 });
  writer.saveRun("case-016", { revision: 1, commands: [] });
  const restarted = createSaveRepository(directory, parseProgress);
  const intact = restarted.read(primary);
  assert.equal(intact, restarted.read(backup));
  assert.deepEqual(JSON.parse(intact).runs["case-016"], { revision: 1, commands: [] });
  fs.writeFileSync(path.join(directory, "progress.json"), "{");
  assert.equal(writer.read().recovered, true);
  assert.equal(writer.read().settings.bgmVolume, 0.3);
  const exported = path.join(directory, "exported.json");
  restarted.exportBackup(exported);
  assert.equal(fs.readFileSync(exported, "utf8"), intact);
  // A damaged primary that is too large to load must still be replaceable from the backup.
  fs.truncateSync(path.join(directory, "progress.json"), 16 * 1024 * 1024 + 1);
  restarted.importBackup(exported);
  assert.equal(restarted.read(primary), intact);
}));

test("verified import replaces both files and retains the previous save", temporary(directory => {
  const saves = createSaveRepository(directory, parseProgress);
  const current = JSON.stringify({ version: 2, settings: { sfxVolume: 1 } });
  const previous = JSON.stringify({ version: 1, settings: { sfxVolume: 0.2 } });
  saves.write(primary, current);
  const importFile = path.join(directory, "import.json");
  fs.writeFileSync(importFile, '{"version":3}');
  assert.throws(() => saves.importBackup(importFile), /Unsupported/);
  assert.equal(saves.read(primary), current);
  fs.writeFileSync(importFile, previous);
  saves.importBackup(importFile);
  assert.equal(saves.read(backup), previous);
  assert.equal(saves.read(primary), previous);
  assert.equal(fs.readFileSync(path.join(directory, "progress.before-restore.json"), "utf8"), current);
  assert.throws(() => saves.read("arbitrary"), /Unsupported/);

  fs.writeFileSync(path.join(directory, "progress.json"), '{"version":3}');
  assert.throws(() => saves.write(primary, current), /newer/);
  assert.equal(saves.read(primary), '{"version":3}');
}));

test("the protocol serves only the game bundle and supports ranged audio", temporary(async directory => {
  const root = path.join(directory, "site");
  fs.mkdirSync(path.join(root, "cases"), { recursive: true });
  fs.writeFileSync(path.join(root, "index.html"), "<script>const value=1</script>");
  fs.writeFileSync(path.join(root, "cases", "example.ogg"), "abcdefgh");
  fs.writeFileSync(path.join(root, "package.json"), "{}");
  const handle = createHandler(root);
  const open = (file, options) => handle(new Request("misdiagnosed://game/" + file, options));
  const html = await open("");
  assert.equal(html.status, 200);
  assert.equal(html.headers.get("content-type"), "text/html; charset=utf-8");
  assert.match(html.headers.get("content-security-policy"), /script-src 'self' 'sha256-/);
  assert.match(cspFor(), /script-src-attr 'unsafe-inline'/);
  assert.equal((await open("package.json")).status, 404);
  assert.equal((await open("cases/missing.js")).status, 404);
  assert.equal((await handle(new Request("misdiagnosed://elsewhere/"))).status, 403);
  assert.equal((await open("index.html", { method: "POST" })).status, 405);
  const audio = await open("cases/example.ogg", { headers: { range: "bytes=1-3" } });
  assert.equal(audio.status, 206);
  assert.equal(audio.headers.get("content-range"), "bytes 1-3/8");
  assert.equal(await audio.text(), "bcd");
  assert.equal((await open("cases/example.ogg", { headers: { range: "bytes=10-" } })).status, 416);
  assert.equal(await (await open("cases/example.ogg", { method: "HEAD" })).text(), "");
  assert.deepEqual(byteRange("bytes=-2", 8), { start: 6, end: 7 });
  assert.equal(byteRange("bytes=2-1", 8), null);
}));

test("packaging reuses the exact case catalog and matching route files", temporary(directory => {
  const root = path.resolve(__dirname, "../..");
  copyWebAssets(root, directory);
  const catalog = require("../../cases/catalog.json");
  const entries = catalog.packages.flatMap(pack => pack.cases);
  assert.equal(entries.filter(item => /^case-\d{3}$/.test(item.id)).length, 20);
  const files = ["cases/catalog.json", "studio-pinetree-hill.svg", "engine/progress.js", "cases/example/waiting-room.ogg",
    ...entries.map(item => item.path ?? item.legacyRoute)];
  for (const file of new Set(files)) {
    assert.deepEqual(fs.readFileSync(path.resolve(directory, file)), fs.readFileSync(path.resolve(root, file)), file);
  }
  assert.equal(fs.existsSync(path.join(directory, "desktop")), false);
  assert.equal(fs.existsSync(path.join(directory, "docs")), false);
}));

test("future platform sync gets canonical IDs without repeating acknowledged saves", async () => {
  const calls = [];
  const listener = createProgressListener({ async syncAchievements(ids) { calls.push(ids); } });
  const update = { cases: { "case-001": { achievements: ["source-control", "source-control"] } } };
  listener(update);
  listener(update);
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(calls, [[{ caseId: "case-001", id: "source-control" }]]);
});
