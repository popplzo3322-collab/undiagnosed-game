const assert = require("node:assert/strict");
const { existsSync } = require("node:fs");
const { chromium } = require("playwright");
const { isolateLegacyRules } = require("./v1-playwright.cjs");
const scenarios = require("./legacy-scenarios.cjs");
const { seedPreviousCase } = require("./legacy-controls.cjs");
const { currentOutcome, revisedNarrative } = require("./season1-endings.cjs");

const target = process.env.CASE_TARGET ?? "http://127.0.0.1:3000";
const baseline = process.env.CASE_BASELINE ?? "http://127.0.0.1:3001";
const currentBaseline = process.env.CASE_BASELINE_RULES === "current";
const cases = process.argv.length > 2 ? process.argv.slice(2).map(Number) : Array.from({ length: 20 }, (_, i) => i + 1);
const url = (base, number) => base + (number === 1 ? "/" : "/case" + String(number).padStart(3, "0") + ".html");

async function open(context, base, number) {
  const page = await context.newPage();
  await isolateLegacyRules(page);
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("response", response => { if (response.status() >= 400) errors.push(response.url() + " " + response.status()); });
  await page.goto(url(base, number));
  await page.evaluate(seedPreviousCase, number);
  if (number === 1) await page.locator("#chooseCase001").click();
  await page.locator(number === 1 ? "#startCase" : "#start").click();
  assert.deepEqual(errors, [], "Page initialization");
  return { page, errors };
}

async function snapshot(page) {
  return page.evaluate(() => {
    const ids = ["turn", "turnNo", "ap", "apNo", "count", "testsNo", "tabs", "actions", "vitals", "patientQuote", "speech",
      "journal", "reports", "ug-report-list", "ending", "achievement", "credits", "labmodal"];
    const nodes = Object.fromEntries(ids.map(id => {
      const element = document.getElementById(id);
      return [id, element && [element.className, element.textContent.trim(), [...element.querySelectorAll("button")].map(b => b.disabled)]];
    }));
    const state = JSON.parse(JSON.stringify(g, (_, value) => value instanceof Set ? [...value] : value));
    return { state, nodes };
  });
}

async function action(page, n, token) {
  let [kind, ...parts] = token;
  const value = parts.join("");
  const index = Number(value);
  const expressions = {
    1: { h: "doHistory(value)", x: "doStudy(value)", t: "doTreatment(value)", e: "emergency(value)", "|": "nextTurn()" },
    2: { h: "hist(index)", x: "test(index)", t: "tx(index)" },
    3: { h: 'act("h",index)', x: 'act("x",index)', t: 'act("t",index)', d: 'act("d",index)' },
    4: { h: "history(index)", x: "test(index)", t: "treat(index)" },
    16: { v: "unlockChannel()", s: "selectVideo(index); seekVideo(120);closeVideo();" },
    17: { r: "openAlbum()" },
    18: { r: "openRec(index)" },
    19: { f: "history(index,1)", s: "history(index,2)" },
    20: { h: "interview()", r: "readHistory(index)" }
  };
  const expression = expressions[n]?.[kind] ?? {
    h: "history(index)", x: "study(index)", t: "treat(index)", r: "record(index)", "|": "next()"
  }[kind];
  assert.ok(expression, token);
  // The baseline exposes lexical globals. Use the same public handlers the buttons invoke.
  await page.evaluate(({ expression, value, index }) => {
    const source = "{const index=" + JSON.stringify(index) + ";const value=" + JSON.stringify(value) + ";" + expression + "}";
    (0, eval)(source);
  }, { expression, value, index });
}

async function submit(page, answers) {
  const button = page.locator("#submit");
  if (!await button.count() || !await button.isVisible() || await button.isDisabled()) return;
  for (const field of await page.locator("#ending select:visible").all()) {
    const id = await field.getAttribute("id");
    const selected = answers?.[id] ?? await field.locator("option").nth(1).getAttribute("value");
    await field.selectOption(selected);
  }
  await button.click();
}

async function run(browser, n, scenario) {
  const context = await browser.newContext({ viewport: { width: 1100, height: 860 } });
  try {
    const [left, right] = await Promise.all([open(context, baseline, n), open(context, target, n)]);
    const id = "case-" + String(n).padStart(3, "0");
    const expected = currentOutcome(n, scenario);
    const endingId = page => page.evaluate(id => globalThis.UGProgress?.read().cases[id]?.lastEnding, id);
    const compare = async (stage) => {
      const [before, after] = await Promise.all([snapshot(left.page), snapshot(right.page)]);
      const original = before.state.ended ? await endingId(left.page) : undefined;
      const observed = after.state.ended ? await endingId(right.page) : undefined;
      if (!currentBaseline && n === 1 && scenario.achievements?.includes("emergency-response") && !original) {
        const ending = after.nodes.ending;
        if (!ending[0].includes("hidden")) {
          assert.match(ending[1], /획득한 성취: 응급 상황 대응/);
          ending[1] = ending[1].replace("획득한 성취: 응급 상황 대응", "");
        }
      }
      if (!currentBaseline && n === 7 && expected.ending === "D-untreated" && after.state.turn >= 2) {
        // Detailed new vital signs, warnings and rescue gates are checked separately in browser-season-flow.
        for (const key of ["speech", "vitals"]) {
          assert.notEqual(after.nodes[key][1], before.nodes[key][1], "Untreated CASE 007 deteriorates");
          after.nodes[key][1] = before.nodes[key][1];
        }
      }
      if (!currentBaseline && observed && expected.previousEnding && observed === expected.ending) {
        assert.equal(original ?? scenario.ending ?? expected.previousEnding, expected.previousEnding, "Reviewed predecessor outcome");
        assert.match(after.nodes.ending[1], new RegExp(expected.text));
        assert.match(after.nodes.ending[1], /사망/);
        // Replace the reviewed terminal narrative and outcome field only. Control state and all treatment data still match.
        after.nodes.ending[1] = before.nodes.ending[1];
        if (Object.hasOwn(after.state, "outcome")) {
          assert.equal(after.state.outcome, observed);
          after.state.outcome = before.state.outcome;
        }
      } else if (!currentBaseline && revisedNarrative[n]?.[observed]) {
        const [oldText, newText] = revisedNarrative[n][observed];
        assert.ok(before.nodes.ending[1].includes(oldText));
        assert.ok(after.nodes.ending[1].includes(newText));
        after.nodes.ending[1] = after.nodes.ending[1].replace(newText, oldText);
        if (n === 1) {
          after.nodes.journal[1] = after.nodes.journal[1].replace(newText, oldText);
          after.state.events[0].txt = after.state.events[0].txt.replace(newText, oldText);
          after.state.latest.txt = after.state.latest.txt.replace(newText, oldText);
        }
      }
      if (n === 5 && !observed && ["A","B"].includes(after.state.outcome)) {
        // The new pre-submission view withholds the ending text. The resolved ending is compared below.
        assert.match(after.nodes.ending[1], /확보한 기록으로 진단을 제출하세요/);
        after.nodes.ending[1] = before.nodes.ending[1];
      }
      assert.deepEqual(after, before, "Case " + n + " " + stage);
      if (currentBaseline) assert.equal(observed, original, "Case " + n + " " + stage + " saved ending");
      assert.ok(after.state.ap >= 0 && (after.state.count ?? after.state.testCount) <= 2);
      assert.deepEqual([...left.errors, ...right.errors], []);
    };
    await compare("initial");
    for (const token of scenario.route.split(/\s+/).filter(Boolean)) {
      if (token === "|") {
        for (const { page } of [left, right]) {
          if (await page.locator("#labmodal:not(.hidden)").count()) await page.keyboard.press("Escape");
        }
      }
      await Promise.all([action(left.page, n, token), action(right.page, n, token)]);
      await compare(token);
    }
    await Promise.all([submit(left.page, scenario.answers), submit(right.page, scenario.answers)]);
    await compare("ending");
    const saved = await right.page.evaluate(id => UGProgress.read().cases[id], id);
    assert.ok(saved?.lastEnding, "Case " + n + " completed and recorded");
    if (expected.ending) assert.equal(saved.lastEnding, expected.ending, "Case " + n + " outcome");
    if (scenario.achievements) assert.deepEqual(saved.achievements, scenario.achievements);
    if (n === 1 && saved.lastEnding === "A") assert.equal(saved.achievements.length, 5);
    if (n >= 17 && saved.lastEnding === "A") assert.deepEqual(saved.achievements, [id + "-achievement"]);
    await right.page.reload();
    const reloaded = await right.page.evaluate(id => UGProgress.read().cases[id], id);
    assert.deepEqual(reloaded, saved, "Progress after reload");
    return saved.lastEnding;
  } finally {
    await context.close();
  }
}

async function main() {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined), args: ["--no-sandbox"] });
  try {
    for (const n of cases) {
      const results = [];
      for (const scenario of scenarios[n] ?? []) {
        results.push(await run(browser, n, scenario));
      }
      if (![1, 8, 20].includes(n)) results.push(await run(browser, n, { route: "| | | | |" }));
      console.log("Case", n, results.join(", "));
    }
  } finally {
    await browser.close();
  }
}

if (require.main === module) main().catch(error => { console.error(error); process.exitCode = 1; });
module.exports = { open, action, submit };
