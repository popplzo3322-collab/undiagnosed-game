const assert = require("node:assert/strict");
const { existsSync } = require("node:fs");
const { chromium } = require("playwright");
const { open, action, submit } = require("./browser.cjs");
const { minimums, variants, delayedReports } = require("./logic-fixtures.cjs");
const { currentOutcome } = require("./season1-endings.cjs");

const target = process.env.CASE_TARGET ?? "http://127.0.0.1:3000";



async function play(page, n, route) {
  for (const token of route.split(/\s+/)) {
    if (token === "|") await page.evaluate(() => UGReports.close());
    await action(page, n, token);
  }
}

async function checkVariant(browser, row) {
  const context = await browser.newContext();
  try {
    const { page, errors } = await open(context, target, row.n);
    await play(page, row.n, row.route);
    await submit(page, row.answers);
    assert.match(await page.locator("#ending").textContent(), new RegExp(row.text));
    const id = "case-" + String(row.n).padStart(3, "0");
    const record = await page.evaluate(id => UGProgress.read().cases[id], id);
    assert.equal(record.lastEnding, row.id);
    if (row.achievements) assert.deepEqual(record.achievements, row.achievements);
    await page.reload();
    assert.deepEqual(await page.evaluate(id => UGProgress.read().cases[id], id), record);
    assert.deepEqual(errors, []);
  } finally {
    await context.close();
  }
}

async function checkEarlyAchievement(browser) {
  const context = await browser.newContext();
  try {
    const { page } = await open(context, target, 1);
    await play(page, 1, "tT-05 | eEPI");
    assert.equal(await page.evaluate(() => UGProgress.read().cases["case-001"]), undefined);
    const epi = page.getByRole("button", { name: /에피네프린 근육주사/ });
    assert.equal(await epi.isDisabled(), true);
    const ap = await page.evaluate(() => g.ap);
    await action(page, 1, "eEPI");
    assert.equal(await page.evaluate(() => g.ap), ap);
    await play(page, 1, "eFLUID");
    await page.reload();
    const record = await page.evaluate(() => UGProgress.read().cases["case-001"]);
    assert.deepEqual(record.achievements, ["emergency-response"]);
    assert.equal(record.plays, 0);
    assert.deepEqual(record.endings, []);
  } finally {
    await context.close();
  }
}

async function checkSupportDialogue(browser) {
  const context = await browser.newContext();
  try {
    const { page } = await open(context, target, 9);
    await play(page, 9, "t1 | h11");
    assert.match(await page.locator("#latestDialogue").textContent(), /아직 숨이 답답하고/);
    assert.doesNotMatch(await page.locator("#latestDialogue").textContent(), /산소를 받고/);
  } finally {
    await context.close();
  }
}

async function checkCollectionTime(browser) {
  for (const [route, label] of [["x8 t0 | t2 | |", "항독소 투여 전 혈청"], ["t2 x8 | t0 | |", "투여 전 혈청 · 처치에 포함"]]) {
    const context = await browser.newContext();
    try {
      const { page } = await open(context, target, 19);
      await play(page, 19, route);
      const report = await page.evaluate(() => g.labs.find(report => report.key === "toxin"));
      assert.equal(report.sample, label);
      assert.equal(report.taken, 1);
      assert.equal(report.status, "done");
      assert.match(report.note, /투여 전 확보한 혈청/);
    } finally {
      await context.close();
    }
  }
}

async function checkFinalReports(browser) {
  for (const { n, study } of delayedReports) {
    const context = await browser.newContext();
    try {
      const { page } = await open(context, target, n);
      await play(page, n, "| | | " + study + " |");
      const autoFinal = n === 11;
      assert.equal(await page.evaluate(() => g.ended), autoFinal);
      if (!autoFinal) await play(page, n, "|");
      assert.equal(await page.evaluate(() => g.ended), true);
    } finally {
      await context.close();
    }
  }
}

async function checkMinimums(browser) {
  for (const [number, expected] of Object.entries(minimums)) {
    const n = Number(number);
    const context = await browser.newContext();
    try {
      const { page, errors } = await open(context, target, n);
      await play(page, n, expected.route);
      await submit(page, expected.answers);
      const id = "case-" + String(n).padStart(3, "0");
      const record = await page.evaluate(id => UGProgress.read().cases[id], id);
      assert.equal(record.lastEnding, expected.ending, "Optimal ending for Case " + n);
      assert.equal(record.apSpent, expected.ap, "Minimum AP witness for Case " + n);
      assert.deepEqual(errors, []);
    } finally {
      await context.close();
    }
  }
  console.log("Minimum AP witnesses passed for all 20 cases");
}

async function main() {
  const executablePath = process.env.CHROMIUM_PATH || (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined);
  const browser = await chromium.launch({ executablePath, args: ["--no-sandbox"] });
  try {
    for (const row of variants) {
      await checkVariant(browser, currentOutcome(row.n, row));
      console.log("Case", row.n, row.id);
    }
    await checkEarlyAchievement(browser);
    await checkCollectionTime(browser);
    await checkSupportDialogue(browser);
    await checkFinalReports(browser);
    await checkMinimums(browser);
  } finally {
    await browser.close();
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
