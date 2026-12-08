const assert = require("node:assert/strict");
const { existsSync } = require("node:fs");
const { chromium } = require("playwright");
const { open } = require("./browser.cjs");
const { clickLegacy } = require("./legacy-controls.cjs");

const target = process.env.CASE_TARGET ?? "http://127.0.0.1:3000";
const key = "misdiagnosed.progress";

async function click(page, n, ...tokens) {
  await page.evaluate("("+clickLegacy.toString()+")(" + JSON.stringify(n) + "," + JSON.stringify(tokens) + ")");
}

async function run(browser, check) {
  const context = await browser.newContext();
  try {
    await check(context);
    console.log(check.name, "passed");
  } finally {
    await context.close();
  }
}

async function newRunAndBackup(context) {
  const { page, errors } = await open(context, target, 2);
  await click(page, 2, "x7");
  const saved = await page.evaluate(key => localStorage.getItem(key), key);
  await page.evaluate(key => localStorage.setItem(key, "{damaged"), key);
  await page.reload();
  await page.getByText("백업에서 저장 기록을 복구했습니다.").filter({ visible: true }).waitFor();
  page.once("dialog", dialog => dialog.dismiss());
  await page.locator("#start").click();
  assert.equal(await page.evaluate(key => localStorage.getItem(key), key), "{damaged");
  await page.locator("#resumeRun").click();
  assert.equal(await page.evaluate(() => g.ap), 2);
  assert.equal(await page.evaluate(() => g.reportList.length), 1);
  assert.notEqual(await page.evaluate(key => localStorage.getItem(key), key), saved);
  await page.reload();
  page.once("dialog", dialog => dialog.accept());
  await page.locator("#start").click();
  assert.equal(await page.evaluate(() => g.ap), 4);
  assert.equal(await page.evaluate(() => g.reportList.length), 0);
  assert.equal(await page.evaluate(() => UGProgress.read().cases["case-002"]), undefined);
  assert.deepEqual(errors, []);
}

async function staleTab(context) {
  const first = (await open(context, target, 2)).page;
  await click(first, 2, "x7");
  const second = await context.newPage();
  await second.goto(first.url());
  await second.locator("#resumeRun").click();
  await click(first, 2, "|");
  assert.equal(await first.evaluate(() => g.turn), 1);
  await first.getByText("다른 탭에서 이 증례의 진행 기록이 변경되었습니다.", { exact: false }).filter({ visible: true }).waitFor();
  await click(second, 2, "|", "|", "|", "|");
  const saved = await second.evaluate(() => UGProgress.read().cases["case-002"]);
  assert.equal(saved.plays, 1);
  assert.equal(saved.testsOrdered, 1);
  await click(first, 2, "|");
  await first.reload();
  assert.deepEqual(await first.evaluate(() => UGProgress.read().cases["case-002"]), saved);
  assert.equal(await first.locator("#resumeRun").isVisible(), false);
}

async function videoPosition(context) {
  const { page, errors } = await open(context, target, 16);
  await click(page, 16, "h2", "v");
  await page.locator("#videoList button").nth(5).click();
  const clue = await page.evaluate(() => V[5].scenes.at(-1)[0]);
  const seek = page.locator("#videoSeek");
  await seek.fill(String(clue - 1));
  assert.equal(await page.evaluate(() => g.viewed.has(5)), false);
  await page.reload();
  await page.locator("#resumeRun").click();
  assert.equal(await page.locator("#videoModal").isVisible(), true);
  assert.equal(await seek.inputValue(), String(clue - 1));
  await seek.fill(String(clue));
  assert.equal(await page.evaluate(() => g.viewed.has(5)), true);
  await page.reload();
  await page.locator("#resumeRun").click();
  assert.equal(await page.locator("#videoModal").isVisible(), true);
  assert.equal(await seek.inputValue(), String(clue));
  assert.deepEqual(await page.evaluate(() => [g.ap, g.logs.filter(log => log.title === "영상 기록 · 식사 장면").length]), [2, 1]);
  assert.deepEqual(errors, []);
}

async function specialReportFigures(context) {
  for (const [n, route, selector] of [
    [17, ["t0", "t1", "h1", "|", "t6", "h0", "h2", "h3", "r0"], "figure svg"],
    [18, ["x0", "t0", "t1", "|", "h3", "h4", "r2"], "figure td"]
  ]) {
    const { page, errors } = await open(context, target, n);
    await click(page, n, ...route);
    const parts = page.locator("#labmodal " + selector);
    const count = await parts.count();
    assert.ok(count > 1, "Case " + n + " displayed its special report");
    const grid = page.locator("#labmodal figure > div");
    assert.equal(await grid.evaluate(node => getComputedStyle(node).display), "grid");
    await page.reload();
    await page.locator("#resumeRun").click();
    assert.equal(await parts.count(), count);
    assert.equal(await grid.evaluate(node => getComputedStyle(node).display), "grid");
    assert.deepEqual(errors, []);
  }
}

async function reportModal(context) {
  const { page, errors } = await open(context, target, 9);
  await click(page, 9, "x0");
  if (!await page.locator("#labmodal").isVisible()) await page.locator("#reports button").first().click();
  assert.equal(await page.locator("#labmodal svg").count(), 1);
  await page.locator("#ug-report-zoom").click();
  const title = await page.locator("#labtitle").textContent();
  await page.reload();
  await page.locator("#resumeRun").click();
  assert.equal(await page.locator("#labmodal").isVisible(), true);
  assert.equal(await page.locator("#labtitle").textContent(), title);
  assert.equal(await page.locator("#ug-report-zoom").getAttribute("aria-expanded"), "true");
  assert.equal(await page.locator("#labmodal svg").count(), 1);
  assert.deepEqual(await page.evaluate(() => [g.ap, g.labs.length]), [2, 1]);
  assert.deepEqual(errors, []);
}

(async function () {
  const executablePath = process.env.CHROMIUM_PATH || (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined);
  const browser = await chromium.launch({ executablePath, args: ["--no-sandbox"] });
  try {
    for (const check of [newRunAndBackup, staleTab, videoPosition, reportModal, specialReportFigures]) await run(browser, check);
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
