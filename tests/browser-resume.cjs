const assert = require("node:assert/strict");
const { existsSync } = require("node:fs");
const { chromium } = require("playwright");
const { open, submit } = require("./browser.cjs");
const { isolateLegacyRules } = require("./v1-playwright.cjs");
const { clickLegacy } = require("./legacy-controls.cjs");
const { currentRows } = require("./season1-endings.cjs");

const target = process.env.CASE_TARGET ?? "http://127.0.0.1:3000";
const allCases = Array.from({ length: 20 }, (_, index) => index + 1);
const selection = process.argv.slice(2).map(Number);
const caseId = n => "case-" + String(n).padStart(3, "0");

async function click(page, n, tokens) {
  await page.evaluate("("+clickLegacy.toString()+")(" + JSON.stringify(n) + "," + JSON.stringify(tokens) + ")");
}

async function snapshot(page, id) {
  return page.evaluate(id => {
    const visible = element => element && !element.classList.contains("hidden") && !element.hidden;
    const ids = ["vitals", "state", "stateNo", "speech", "patientQuote", "journal", "reports", "ug-report-list",
      "flags", "evidence", "ending", "diagnosisForm", "final", "achievement", "credits"];
    const dom = Object.fromEntries(ids.map(id => {
      const node = document.getElementById(id);
      return [id, visible(node) ? node.textContent.trim() : null];
    }));
    const selected = [...document.querySelectorAll("#tabs button.active, #patientTabs button.active, .speaker-tabs button.active")]
      .map(button => button.textContent);
    const controls = [...document.querySelectorAll("#actions button, #next, #endTurn, #ending select")]
      .map(node => [node.id, node.disabled, node.tagName === "SELECT" ? node.value : node.textContent]);
    const record = UGProgress.read().cases[id];
    return { state: UGRuns.pack(g), stats: gameplay.summary(), dom, selected, controls,
      report: UGReports.checkpoint(), record, completed: !gameplay.checkpoint() };
  }, id);
}

async function resume(page, n, newPage) {
  if (newPage) {
    const context = page.context(), address = page.url();
    await page.close();
    page = await context.newPage();
    await isolateLegacyRules(page);
    await page.goto(address);
  } else {
    await page.reload();
  }
  if (n === 1) await page.locator("#chooseCase001").click();
  await page.locator("#resumeRun").click();
  assert.equal(await page.locator(n === 1 ? "#introScreen" : "#intro").isVisible(), false);
  return page;
}

async function stageInputs(page, answers) {
  for (const field of await page.locator("#ending select:visible").all()) {
    const id = await field.getAttribute("id");
    await field.selectOption(answers?.[id] ?? await field.locator("option").nth(1).getAttribute("value"));
  }
}

async function run(browser, n, row, primary) {
  const contexts = await Promise.all([browser.newContext(), browser.newContext()]);
  const [a, b] = await Promise.all(contexts.map(context => open(context, target, n)));
  let after = b.page;
  const resumeErrors = [];
  const id = caseId(n);
  let resumed = 0;
  const tokens = row.route.split(/\s+/).filter(Boolean);
  try {
    const compareAt = async stage => {
      const [expected, actual] = await Promise.all([snapshot(a.page, id), snapshot(after, id)]);
      assert.deepEqual(actual, expected, id + " " + row.ending + " after " + stage);
      return actual;
    };
    async function interrupt(stage, reopen = false) {
      if ((await compareAt(stage)).completed) return;
      after = await resume(after, n, reopen);
      after.on("pageerror", err => resumeErrors.push(err.message));
      resumed++;
      await compareAt(stage + " + resume");
    }
    for (const [index, token] of tokens.entries()) {
      await Promise.all([click(a.page, n, [token]), click(after, n, [token])]);
      if (index === 0 || (primary && (token === "|" || ["v", "s5", "r0", "f1", "eEPI"].includes(token)))) {
        await interrupt(token, primary && index === 0);
      }
    }
    await Promise.all([stageInputs(a.page, row.answers), stageInputs(after, row.answers)]);
    await interrupt("assessment");
    await Promise.all([submit(a.page, row.answers), submit(after, row.answers)]);
    const result = await compareAt("submission");
    assert.equal(result.record?.lastEnding, row.ending);
    assert.equal(result.record.plays, 1);
    if (row.ap !== undefined) assert.equal(result.record.apSpent, row.ap);
    if (row.text) assert.match(result.dom.ending, new RegExp(row.text));
    assert.equal(await after.evaluate(id => UGProgress.read().runs[id], id), undefined);
    await after.reload();
    assert.deepEqual(await after.evaluate(id => UGProgress.read().cases[id], id), result.record);
    assert.equal(await after.locator("#resumeRun").count(), 1);
    assert.equal(await after.locator("#resumeRun").isVisible(), false);
    assert.deepEqual([...a.errors, ...b.errors, ...resumeErrors], []);
    return { ending: row.ending, achievements: result.record.achievements, resumed };
  } finally {
    await Promise.all(contexts.map(context => context.close()));
  }
}

async function main() {
  const executablePath = process.env.CHROMIUM_PATH || (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined);
  const browser = await chromium.launch({ executablePath, args: ["--no-sandbox"] });
  try {
    const verified = [];
    for (const n of selection.length ? selection : allCases) {
      const results = [];
      for (const [index, row] of currentRows(n).entries()) {
        const checkpoints = index === 0 || Boolean(row.previousEnding) || (n === 7 && row.route.includes("t6"));
        results.push(await run(browser, n, row, checkpoints));
      }
      verified.push({ n, results });
      console.log(caseId(n), results.length, new Set(results.map(x => x.ending)).size, results.reduce((a,x) => a+x.resumed,0));
    }
    if (!selection.length) {
      assert.equal(verified.reduce((total, { results }) => total + results.length, 0), 145);
      assert.equal(verified.reduce((total, { results }) => total + new Set(results.map(x => x.ending)).size, 0), 112);
      assert.equal(new Set(verified.flatMap(({ results }) => results.flatMap(x => x.achievements))).size, 10);
    }
  } finally {
    await browser.close();
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
