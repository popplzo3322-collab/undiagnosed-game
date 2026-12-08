const assert = require("node:assert/strict");
const test = require("node:test");
const core = require("../engine/core.js");
const runs = require("../engine/run.js");
const { createStore, KEY } = require("../engine/progress.js");
const { createCase, validateCase, registerExtension } = require("../engine/case-data.js");
const sample = require("../cases/example/manifest.json");

function storage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return { getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value) };
}

test("turn limits, AP, bundle slots and stats are isolated", () => {
  const results = [];
  const one = core.createSession({ testCounter: "testCount", onComplete: result => results.push(result) });
  const two = core.createSession({ apPerTurn: 6 });
  const a = one.reset({ used: 0 });
  const b = two.reset();
  assert.equal(one.spend(1, 2), true);
  assert.equal(one.spend(1, 1), false);
  assert.equal(one.spend(4), false);
  assert.equal(one.spend(-1), false);
  assert.equal(one.spend(0), true);
  assert.equal(a.ap, 3);
  assert.equal(a.testCount, 2);
  assert.equal(a.used, 1);
  assert.equal(b.ap, 6);
  for (let i = 0; i < 3; i++) assert.equal(one.advance(), true);
  assert.equal(a.ap, 4);
  assert.equal(a.testCount, 0);
  assert.equal(one.advance(), false);
  assert.equal(one.complete("A"), true);
  assert.equal(one.complete("A"), false);
  assert.equal(one.spend(1), false);
  assert.deepEqual(results, [{ ending: "A", clear: true, achievements: [], apSpent: 1, testsOrdered: 1, turnsPlayed: 4 }]);
  assert.equal(one.reset().turn, 1);
});

test("delayed reports keep the order and release once", () => {
  const pending = core.createReport({ key: "test", taken: 3 }, { text: "result" }, { delay: 2 });
  const immediate = core.createReport({ key: "instant", taken: 3 }, { text: "ready" });
  const reports = [pending, immediate];
  assert.equal(pending.text, undefined);
  assert.equal(core.releaseReports(reports, 4), 0);
  const delivered = [];
  assert.equal(core.releaseReports(reports, 4, { force: true, onRelease: item => delivered.push(item.key) }), 1);
  assert.equal(pending.text, "result");
  assert.equal(pending.answer, undefined);
  assert.equal(core.releaseReports(reports, 6), 0);
  assert.deepEqual(delivered, ["test"]);
  assert.deepEqual(core.takeDue([{ due: 3 }, { due: 2 }, { due: 4 }], 3),
    { due: [{ due: 3 }, { due: 2 }], pending: [{ due: 4 }] });
});

test("case validation rejects bad references, costs and ambiguous endings", () => {
  assert.equal(validateCase(sample).id, "example-water-break");
  assert.equal(validateCase(require("../cases/templates/case.json")).id, "case-new");
  const broken = structuredClone(sample);
  broken.actions[0].cost = 9;
  assert.throws(() => validateCase(broken), /action ask/);
  broken.actions[0].cost = 1;
  broken.actions[0].when = { action: "unlisted" };
  assert.throws(() => validateCase(broken), /action.when/);
  delete broken.actions[0].when;
  broken.endings.reverse();
  assert.throws(() => validateCase(broken), /fallback ending/);
  broken.endings.reverse();
  delete broken.translations.ko["vital.pulse"];
  assert.throws(() => validateCase(broken), /vitals.label/);
});

test("declarative case gates failed commands, restores a run and records one completion", () => {
  const results = [];
  let saved;
  const callbacks = { onComplete: result => results.push(result), onSave: run => { saved = run; } };
  const first = createCase(sample, callbacks);
  const act = id => ({ type: "act", id });
  const next = { type: "next" };
  assert.equal(first.availableActions().find(action => action.id === "rest").visible, false);
  assert.equal(first.perform(act("rest")), false);
  assert.equal(first.snapshot().ap, 4);
  first.perform(act("ask"));
  first.perform(act("rest"));
  first.perform(act("pulse"));
  first.perform(next);
  first.perform(act("panel"));
  first.perform(act("redundant"));
  assert.equal(first.snapshot().wastedAp, 1);
  assert.equal(first.difficulty.spareAp, 11);
  assert.equal(first.difficulty.meetsWasteBenchmark, false);
  const before = first.snapshot();
  assert.equal(before.reports.at(-1).status, "pending");
  assert.equal(before.reports.at(-1).answer, undefined);
  assert.equal(before.reports.at(-1).text, undefined);
  const resumed = createCase(sample, callbacks);
  assert.equal(resumed.restore(saved), true);
  assert.deepEqual(resumed.snapshot(), before);
  assert.equal(results.length, 0);
  for (let i = 0; i < 3; i++) resumed.perform(next);
  assert.equal(resumed.snapshot().patient.pulse, 82);
  assert.equal(resumed.snapshot().reports.at(-1).status, "done");
  assert.equal(resumed.perform({ type: "submit", answers: { guess: "exertion" } }), true);
  assert.equal(resumed.perform({ type: "submit", answers: { guess: "exertion" } }), false);
  assert.deepEqual(results, [{
    ending: "recovered", clear: true, achievements: ["followed-results"], apSpent: 7, testsOrdered: 2, turnsPlayed: 4
  }]);
  resumed.restart();
  assert.equal(resumed.snapshot().ap, 4);
  assert.equal(resumed.restore({ revision: 0, commands: [] }), false);
  assert.equal(resumed.restore({ revision: 1, commands: [act("rest")] }), false);
  assert.equal(resumed.snapshot().ap, 4);
});

test("extensions are deterministic and turn events can end the game early", () => {
  registerExtension("test-plugin", {
    onEvent({ on, trigger, apply }) {
      if (on === "action" && trigger === "ask") apply([{ key: "pulse", op: "set", value: 100 }]);
    }
  });
  const data = structuredClone(sample);
  data.extensions = ["test-plugin"];
  data.events = [{ id: "stop", on: "turn-end", when: { action: "ask" }, finish: "followup" }];
  const game = createCase(data);
  assert.equal(game.perform({ type: "act", id: "ask" }), true);
  assert.equal(game.snapshot().patient.pulse, 100);
  game.perform({ type: "next" });
  assert.equal(game.snapshot().phase, "finished");
  assert.equal(game.snapshot().turn, 1);
  assert.equal(game.snapshot().ending, "followup");
});

test("final-turn reports are visible before diagnosis", () => {
  const game = createCase(sample);
  for (let i = 0; i < 3; i++) game.perform({ type: "next" });
  game.perform({ type: "act", id: "panel" });
  assert.equal(game.snapshot().reports[0].status, "pending");
  game.perform({ type: "next" });
  assert.equal(game.snapshot().reports[0].status, "done");
  assert.equal(game.snapshot().phase, "diagnosis");
});

test("progress persists across reloads, deduplicates findings, and leaves other cases alone", () => {
  const device = storage({ "ug-sfx": "off" });
  const store = createStore(device);
  assert.equal(store.read().settings.sfxEnabled, false);
  store.settings({ bgmVolume: 0.2, sfxVolume: 0.3, language: "en" });
  const result = { ending: "A", clear: true, achievements: ["one"], apSpent: 8, testsOrdered: 3, turnsPlayed: 4 };
  store.saveRun("case-002", { revision: 1, commands: [] });
  store.complete("case-001", result);
  store.complete("case-001", result);
  const reloaded = createStore(device).read();
  assert.deepEqual(reloaded.cases["case-001"], {
    clears: 2, plays: 2, endings: ["A"], achievements: ["one"],
    apSpent: 16, testsOrdered: 6, turnsPlayed: 8, lastEnding: "A"
  });
  assert.deepEqual(reloaded.runs, { "case-002": { revision: 1, commands: [] } });
  assert.deepEqual(reloaded.settings, { language: "en", bgmVolume: 0.2, sfxVolume: 0.3, sfxEnabled: false });
});

test("unavailable storage works in memory and a future save is protected", () => {
  const future = '{ "version": 3 }';
  const device = storage({ [KEY]: future });
  const store = createStore(device);
  assert.equal(store.read().readOnly, true);
  assert.equal(store.settings({ bgmVolume: 0 }), false);
  assert.equal(device.getItem(KEY), future);
  const temporary = createStore({ getItem() { throw Error("blocked"); }, setItem() { throw Error("blocked"); } });
  temporary.settings({ bgmVolume: 1.5 });
  temporary.saveRun("example", { revision: 1, commands: [] });
  assert.equal(temporary.read().settings.bgmVolume, 1);
  assert.equal(temporary.read().runs.example.revision, 1);
});

test("a standalone achievement survives reload without completing or clearing a run", () => {
  const device = storage();
  const store = createStore(device);
  store.saveRun("case-001", { revision: 1, commands: [] });
  store.unlockAchievement("case-001", "emergency-response");
  store.unlockAchievement("case-001", "emergency-response");
  const reloaded = createStore(device);
  assert.deepEqual(reloaded.read().cases["case-001"], {
    clears: 0, plays: 0, endings: [], achievements: ["emergency-response"],
    apSpent: 0, testsOrdered: 0, turnsPlayed: 0
  });
  assert.equal(reloaded.read().runs["case-001"].revision, 1);
  reloaded.complete("case-001", {
    ending: "D", clear: false, achievements: ["emergency-response"], apSpent: 6, testsOrdered: 0, turnsPlayed: 4
  });
  assert.deepEqual(reloaded.read().cases["case-001"].achievements, ["emergency-response"]);
  assert.equal(reloaded.read().cases["case-001"].lastEnding, "D");
});

test("resuming the declarative example preserves the final decision and statistics", () => {
  const commands = [
    { type: "act", id: "ask" }, { type: "act", id: "rest" }, { type: "act", id: "pulse" },
    { type: "next" }, { type: "act", id: "panel" },
    { type: "next" }, { type: "next" }, { type: "next" },
    { type: "submit", answers: { guess: "exertion" } }
  ];
  let normalResult;
  const normal = createCase(sample, { onComplete: result => { normalResult = result; } });
  for (const command of commands) assert.equal(normal.perform(command), true);

  // Check time spent before ordering, while the result is pending, and while the diagnosis form is open.
  for (const index of [3, 5, 8]) {
    let checkpoint;
    let resumedResult;
    const before = createCase(sample, { onSave: run => { checkpoint = run; } });
    for (const command of commands.slice(0, index)) assert.equal(before.perform(command), true);
    const after = createCase(sample, { onComplete: result => { resumedResult = result; } });
    assert.equal(after.restore(runs.unpack(runs.pack(checkpoint))), true);
    assert.deepEqual(after.snapshot(), before.snapshot());
    for (const command of commands.slice(index)) assert.equal(after.perform(command), true);
    assert.deepEqual(resumedResult, normalResult);
  }
});

test("checkpoints preserve sets, pending report data and AP counters without rerunning actions", () => {
  const original = core.createSession({ apPerTurn: 6, testCounter: "testCount" });
  const state = original.reset({ used: 0, verified: new Set([1]), pending: [{ due: 3, answer: undefined }] });
  original.spend(2, 1);
  original.advance();
  original.spend(1);
  original.endActions();
  const resumed = core.createSession({ apPerTurn: 6, testCounter: "testCount" });
  const saved = original.checkpoint();
  assert.deepEqual(resumed.restore(runs.unpack(runs.pack(saved))), state);
  assert.notEqual(resumed.restore(saved), state);
  assert.deepEqual(resumed.checkpoint(), saved);
  assert.equal(resumed.can(0), false);
  assert.equal(resumed.restore({ ...saved, state: { ...state, ap: 7 } }), null);
  assert.deepEqual(resumed.checkpoint(), saved);
});

test("takeover and completion reject stale checkpoints without double-counting", () => {
  const device = storage();
  const first = runs.open(createStore(device), "case-001", "legacy", 1);
  const second = runs.open(createStore(device), "case-001", "legacy", 1);
  assert.equal(first.begin({ game: { ap: 4 } }), true);
  assert.equal(first.save({ game: { ap: 0 } }, ["emergency-response"]), true);
  const saved = second.inspect();
  assert.equal(saved.data.game.ap, 0);
  assert.equal(second.begin(saved.data, saved), true);
  assert.equal(first.save({ game: { ap: 4 } }), false);
  const result = { ending: "D", clear: false, achievements: ["emergency-response"], apSpent: 4, testsOrdered: 0, turnsPlayed: 1 };
  assert.equal(first.complete(result), false);
  assert.equal(second.complete(result), true);
  assert.equal(second.complete(result), false);
  assert.equal(first.save({ game: { ap: 3 } }), false);
  const progress = createStore(device).read();
  assert.deepEqual(progress.runs, {});
  assert.deepEqual(progress.cases["case-001"], {
    lastEnding: "D", plays: 1, clears: 0, apSpent: 4, testsOrdered: 0, turnsPlayed: 1,
    endings: ["D"], achievements: ["emergency-response"]
  });
});

test("corrupt primary saves and bad payloads recover from the latest backup", () => {
  const device = storage();
  const store = createStore(device);
  const run = runs.open(store, "case-003", "legacy", 1);
  const checkpoint = { game: { ap: 2, alive: new Set(["human", "dog"]) } };
  run.begin(checkpoint);
  store.settings({ bgmVolume: 0.15 });
  const original = device.getItem(KEY);
  device.setItem(KEY, "{broken");
  assert.equal(store.read().recovered, true);
  assert.equal(store.read().settings.bgmVolume, 0.15);
  let inspected = run.inspect();
  assert.deepEqual(inspected.data, checkpoint);
  assert.equal(run.begin(inspected.data, inspected), true);
  const damaged = JSON.parse(device.getItem(KEY));
  damaged.runs["case-003"].payload = "{}";
  device.setItem(KEY, JSON.stringify(damaged));
  inspected = run.inspect();
  assert.equal(inspected.status, "ready");
  assert.equal(inspected.recovered, true);
  assert.deepEqual(inspected.data, checkpoint);
  device.setItem(KEY, original);
  assert.equal(run.inspect().status, "ready");
});

test("older JSON command saves migrate and future versions stay intact", () => {
  const old = { revision: sample.revision, commands: [{ type: "act", id: "ask" }, { type: "act", id: "rest" }] };
  const completed = { plays: 1, clears: 1, endings: ["A"], achievements: [], lastEnding: "A",
    apSpent: 11, testsOrdered: 3, turnsPlayed: 4 };
  const fromV1 = { version: 1, runs: { [sample.id]: old }, cases: { "case-001": completed } };
  const device = storage({ [KEY]: JSON.stringify(fromV1) });
  const store = createStore(device);
  const reader = runs.open(store, sample.id, "json", sample.revision);
  const saved = reader.inspect();
  const game = createCase(sample, { deferStart: true });
  assert.equal(game.restore(saved.data.game), true);
  assert.ok(game.snapshot().actions.rest);
  assert.equal(reader.begin({ game: game.checkpoint() }, saved), true);
  assert.equal(reader.inspect().saved.format, 1);
  assert.equal(reader.inspect().data.game.commands, undefined);
  const migrated = JSON.parse(device.getItem(KEY));
  assert.equal(migrated.version, 2);
  assert.deepEqual(migrated.cases, fromV1.cases);
  const future = { format: 20 };
  store.saveRun(sample.id, future);
  assert.equal(reader.inspect().status, "future-run");
  reader.begin({ game: game.checkpoint() });
  reader.save({ game: game.checkpoint() });
  reader.complete({ ending: "recovered" });
  assert.deepEqual(store.read().runs[sample.id], future);
});

test("a new JSON checkpoint restores without dispatching extension or start events", () => {
  let calls = 0;
  registerExtension("save-test-plugin", { onEvent() { calls++; } });
  const data = { ...sample, extensions: ["save-test-plugin"] };
  const first = createCase(data);
  first.perform({ type: "act", id: "ask" });
  const checkpoint = first.checkpoint();
  const beforeRestore = calls;
  const after = createCase(data, { deferStart: true });
  assert.equal(after.restore(checkpoint), true);
  assert.equal(calls, beforeRestore);
  assert.deepEqual(after.checkpoint(), checkpoint);
});
