const assert = require("node:assert/strict");
const { existsSync } = require("node:fs");
const { chromium, devices } = require("playwright");
const { clickLegacy } = require("./legacy-controls.cjs");

const target = process.env.CASE_TARGET ?? "http://127.0.0.1:3000";
const expected = Array.from({ length: 10 }, (_, i) => "case-" + String(i + 1).padStart(3, "0"));
const release = process.env.CASE_RELEASE_TARGET;

async function expectOrder(page) {
  const cards = page.locator('[data-package-id="season-1"] .world-case');
  await cards.nth(9).waitFor();
  assert.deepEqual(await cards.evaluateAll(items => items.map(item => item.dataset.caseId)), expected);
  assert.match(await cards.nth(3).textContent(), /입문 · 낮은 난이도/);
  assert.equal(await page.locator('[data-package-id="season-2"]').count(), 0);
  assert.equal(await page.locator('[href*="case011.html"]').count(), 0);
}

async function finish(page, number) {
  await page.evaluate("(" + clickLegacy.toString() + ")(" + number + ',["|","|","|","|","|"])');
  if (await page.locator("#submit").isVisible() && await page.locator("#submit").isEnabled()) {
    for (const field of await page.locator("#ending select:visible").all()) await field.selectOption({ index: 1 });
    await page.locator("#submit").click();
  }
}

async function desktopCheck(browser) {
  const context = await browser.newContext();
  try {
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.goto(target + "/?cases");
    await expectOrder(page);
    await page.locator("#chooseCase001").click();
    await page.locator("#startCase").click();
    await finish(page, 1);
    await page.locator('.ug-case-next a[data-case-id="case-002"]').click();
    await page.waitForURL(/case002\.html$/);
    assert.equal(await page.locator("#start").isVisible(), true);
    assert.equal(await page.locator("dialog.ug-emr").count(), 0);
    await page.goto(target + "/case010.html");
    await page.locator("#start").click();
    await finish(page, 10);
    assert.equal(await page.locator(".ug-case-next").count(), 0);
    assert.equal(await page.evaluate(() => UGProgress.read().cases["case-011"]), undefined);
    assert.equal(await page.evaluate(() => UGProgress.read().cases["case-010"]?.plays), 1);
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
}

async function mobileAndOldSaveCheck(browser) {
  const context = await browser.newContext(devices["iPhone 13"]);
  try {
    const page = await context.newPage();
    await page.goto(target + "/");
    await page.evaluate(() => {
      const record = { plays: 1, clears: 1, endings: ["A"], achievements: ["existing"],
        lastEnding: "A", apSpent: 11, testsOrdered: 1, turnsPlayed: 4 };
      localStorage.setItem("misdiagnosed.progress", JSON.stringify({
        version: 2, settings: {}, cases: { "case-004": record, "case-011": record }, runs: {}
      }));
    });
    const saved = await page.evaluate(() => localStorage.getItem("misdiagnosed.progress"));
    await page.reload();
    await expectOrder(page);
    assert.match(await page.locator('[data-case-id="case-004"]').textContent(), /✓ 클리어/);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
    await page.goto(target + "/progress.html");
    await page.getByText("99%", { exact: true }).first().waitFor();
    assert.equal(await page.getByText("이제 괜찮은 줄 알았어요", { exact: true }).count(), 0);
    assert.equal(await page.evaluate(() => localStorage.getItem("misdiagnosed.progress")), saved);
  } finally { await context.close(); }
}

async function assignmentWithPolicy(browser) {
  const page = await browser.newPage();
  try {
    await page.goto(target + "/case003.html");
    await page.locator("#start").waitFor();
    await page.evaluate(async () => {
      const eligible = ({ previous }, progress) => progress.cases[previous.id]?.plays > 0;
      const flow = UGCaseFlow.connect("case-003", eligible);
      const settings = { language: "ko" };
      const before = { cases: {}, runs: {}, settings };
      const after = { cases: { "case-003": { plays: 1 } }, runs: {}, settings };
      await flow.complete(before, after);
    });
    const dialog = page.getByRole("dialog", { name: "신규 환자 배정 알림" });
    assert.match(await dialog.textContent(), /CASE 004 · 99%/);
    await dialog.getByRole("button", { name: "나중에 확인" }).click();
    await page.locator('.ug-case-next a[data-case-id="case-004"]').waitFor({ state: "attached" });
    await page.evaluate(async () => {
      const flow = UGCaseFlow.connect("case-003", ({ previous }, progress) => progress.cases[previous.id]?.plays > 0);
      const after = { cases: { "case-003": { plays: 1 } }, runs: {}, settings: { language: "ko" } };
      await flow.complete(after, after);
    });
    assert.equal(await dialog.count(), 0);
  } finally { await page.close(); }
}

(async () => {
  const executablePath = process.env.CHROMIUM_PATH || (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined);
  const browser = await chromium.launch({ executablePath, args: ["--no-sandbox"] });
  try {
    await desktopCheck(browser);
    await mobileAndOldSaveCheck(browser);
    await assignmentWithPolicy(browser);
    if (release) {
      const page = await browser.newPage();
      try {
        await page.goto(release + "/");
        await expectOrder(page);
        for (const asset of ["/case011.html", "/cases/case011.js", "/cases/case011-data.js", "/case-reference-season2.js"]) {
          assert.equal((await page.request.get(release + asset)).status(), 404, asset);
        }
      } finally { await page.close(); }
    }
    console.log("Season 1 desktop/mobile order, next case, old saves, and release boundaries passed.");
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
