const assert = require("node:assert/strict");
const { existsSync } = require("node:fs");
const { chromium } = require("playwright");
const { open } = require("./browser.cjs");
const { clickLegacy, seedPreviousCase } = require("./legacy-controls.cjs");
const witnesses = require("./legacy-action-witnesses.json");
const { normalizeClinicalSnapshot } = require("./pc-playtest-deltas.cjs");

const target = process.env.CASE_TARGET ?? "http://127.0.0.1:3000";
const baseline = process.env.CASE_LOGIC_BASELINE ?? "http://127.0.0.1:3001";
const numbers = process.argv.length > 2 ? process.argv.slice(2).map(Number) : Object.keys(witnesses).map(Number);

async function states(page, n) {
  return page.evaluate(
    "(() => { const click = " + clickLegacy.toString() + "; const seed = " + seedPreviousCase.toString() + "; const n = " + n +
    "; const witnesses = " + JSON.stringify(witnesses[n]) + "; return (" + probe.toString() + ")(click, seed, n, witnesses); })()"
  );
}

function probe(click, seed, n, witnesses) {
  return Object.fromEntries(Object.entries(witnesses).map(([name, route]) => {
    localStorage.clear();
    UGProgress.settings({clinician:"QA"});
    UGReports.close();
    document.getElementById("reset").click();
    seed(n);
    document.getElementById(n === 1 ? "startCase" : "start").click();
    click(n, route.split(/\s+/));
    return [name, JSON.stringify({ state: g, stats: gameplay.summary() },
      (_, value) => value instanceof Set ? [...value] : value)];
  }));
}

async function checkCase(browser, n) {
  const context = await browser.newContext();
  try {
    const [before, after] = await Promise.all([open(context, baseline, n), open(context, target, n)]);
    const snapshots = await Promise.all([states(before.page, n), states(after.page, n)]);
    const entries = data => Object.entries(data).map(([name, value]) => [name, JSON.parse(value)]);
    const verified = entries(snapshots[1]);
    if (process.env.CASE_APPROVED_PLAYTEST === "1") {
      for (const [,row] of verified) normalizeClinicalSnapshot(n,row.state);
    }
    assert.deepEqual(verified, entries(snapshots[0]), "Case " + n);
    assert.deepEqual([...before.errors, ...after.errors], []);
    return Object.keys(snapshots[1]).length;
  } finally {
    await context.close();
  }
}

(async function () {
  const executablePath = process.env.CHROMIUM_PATH || (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined);
  const browser = await chromium.launch({ executablePath, args: ["--no-sandbox"] });
  let total = 0;
  try {
    for (let i = 0; i < numbers.length; i += 4) {
      const group = numbers.slice(i, i + 4);
      const counts = await Promise.all(group.map(n => checkCase(browser, n)));
      for (const [index, count] of counts.entries()) console.log("Case", group[index], count);
      total += counts.reduce((sum, count) => sum + count, 0);
    }
    if (numbers.length === 20) assert.equal(total, 638);
    console.log(total, "action witnesses passed");
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
