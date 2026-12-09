const assert = require("node:assert/strict");
const { existsSync } = require("node:fs");
const { chromium, devices, webkit } = require("playwright");
const { submit } = require("./browser.cjs");
const { clickLegacy, seedPreviousCase } = require("./legacy-controls.cjs");
const { minimums, variants } = require("./logic-fixtures.cjs");

const target = process.env.CASE_TARGET ?? "http://127.0.0.1:3000";
const expected = Array.from({ length: 10 }, (_, i) => "case-" + String(i + 1).padStart(3, "0"));
const release = process.env.CASE_RELEASE_TARGET;
const card = (page, id) => page.locator('.world-case[data-case-id="' + id + '"]');
const assignment = page => page.getByRole("dialog", { name: "신규 환자 배정 알림" });

async function expectOrder(page) {
  const cards = page.locator('[data-package-id="season-1"] .world-case');
  await cards.nth(9).waitFor();
  assert.deepEqual(await cards.evaluateAll(items => items.map(item => item.dataset.caseId)), expected);
  assert.match(await cards.nth(3).textContent(), /입문 · 낮은 난이도/);
  assert.equal(await page.locator('[data-package-id="season-2"]').count(), 0);
  assert.equal(await page.locator('[href*="case011.html"]').count(), 0);
}

async function play(page, n, { route, answers }) {
  await page.evaluate("(" + clickLegacy.toString() + ")(" + n + "," + JSON.stringify(route.split(/\s+/)) + ")");
  await submit(page, answers);
}

async function start(page, n) {
  await page.locator(n === 1 ? "#startCase" : "#start").click();
}

async function directLockCheck(page) {
  await page.goto(target + "/case002.html");
  await page.getByText(/앞선 증례에서 환자가 생존/).waitFor();
  assert.equal(await page.locator("#start").isDisabled(), true);
  assert.equal(await page.locator("#resumeRun").isVisible(), false);
  assert.equal(await page.locator("main").evaluate(main => main.inert), true);
}

async function progressionCheck(browser, options) {
  const context = await browser.newContext(options);
  try {
    const page = await context.newPage();
    const errors = [];
    await page.addInitScript(() => { window.assignmentCues = []; });
    page.on("pageerror", error => errors.push(error.message));
    await page.goto(target + "/?cases");
    await expectOrder(page);
    for (const id of expected.slice(1)) assert.equal(await card(page, id).isDisabled(), true);
    assert.equal(await card(page, expected[0]).isEnabled(), true);
    await directLockCheck(page);
    await page.reload();
    await page.getByText(/앞선 증례에서 환자가 생존/).waitFor();
    assert.equal(await page.locator("#start").isDisabled(), true);

    await page.goto(target + "/?cases");
    await card(page, expected[0]).click();
    await start(page, 1);
    await play(page, 1, { route: "| | | |" });
    await page.getByText(/환자의 생존 여부가 확인되지 않아/).waitFor();
    assert.equal(await assignment(page).count(), 0);
    assert.equal(await page.evaluate(() => UGProgress.read().cases["case-001"].lastEnding), "D");
    await page.locator(".ug-case-next button").click();
    await start(page, 1);
    await play(page, 1, minimums[1]);
    await assignment(page).getByRole("link").click();
    await page.waitForURL(/case002\.html$/);
    await page.goBack();
    assert.equal(await assignment(page).count(), 0);
    await page.goForward();
    await page.waitForURL(/case002\.html$/);
    await start(page, 2);
    await play(page, 2, minimums[2]);
    await assignment(page).getByRole("link").click();
    await page.waitForURL(/case003\.html$/);
    await page.evaluate(() => {
      const cue = UGSFX.cue;
      UGSFX.cue = (...args) => { window.assignmentCues.push(args[0]); return cue(...args); };
    });
    await start(page, 3);
    await play(page, 3, { route: "| | | | |" });
    const warning = page.getByText("다음 증례를 진행하려면 환자가 생존하는 엔딩에 도달해야 합니다.", { exact: true });
    await warning.waitFor();
    assert.equal(await assignment(page).count(), 0);
    assert.deepEqual(await page.evaluate(() => UGProgress.read().cases["case-003"].endings), ["none"]);
    assert.equal(await page.evaluate(() => UGProgress.read().cases["case-003"].unlockedCases), undefined);
    assert.equal(await page.evaluate(() => window.assignmentCues.includes("assignment")), false);
    await page.locator(".ug-case-next button").click();
    await start(page, 3);
    await play(page, 3, variants.find(row => row.n === 3 && row.id === "bothIncomplete"));
    assert.match(await assignment(page).textContent(), /CASE 004 · 99%/);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
    await assignment(page).getByRole("button", { name: "나중에 확인" }).click();
    await page.locator('.ug-case-next a[data-case-id="case-004"]').waitFor();
    assert.equal(await page.evaluate(() => window.assignmentCues.filter(cue => cue === "assignment").length), 1);
    assert.deepEqual(await page.evaluate(() => UGProgress.read().cases["case-003"].unlockedCases), ["case-004"]);

    await page.getByRole("link", { name: "전체 사건 목록" }).click();
    const revealed = card(page, "case-004");
    await page.locator('.world-case-reveal[data-case-id="case-004"]').waitFor();
    assert.equal(await revealed.isEnabled(), true);
    assert.doesNotMatch(await revealed.textContent(), /잠김/);
    assert.equal(await revealed.evaluate(node => getComputedStyle(node.querySelector("img") ?? node).animationDuration), "1.5s");
    await page.reload();
    await expectOrder(page);
    assert.equal(await revealed.isEnabled(), true);
    assert.equal(await page.locator(".world-case-reveal").count(), 0);

    await page.goto(target + "/case003.html");
    await start(page, 3);
    await play(page, 3, { route: "| | | | |" });
    await warning.waitFor();
    assert.equal(await assignment(page).count(), 0);
    assert.deepEqual(await page.evaluate(() => UGProgress.read().cases["case-003"].unlockedCases), ["case-004"]);
    await page.locator(".ug-case-next button").click();
    await start(page, 3);
    await play(page, 3, minimums[3]);
    await page.locator('.ug-case-next a[data-case-id="case-004"]').waitFor();
    assert.equal(await assignment(page).count(), 0);
    assert.deepEqual(await page.evaluate(() => UGProgress.read().cases["case-003"].unlockedCases), ["case-004"]);
    await page.goto(target + "/case004.html");
    await start(page, 4);
    assert.equal(await page.locator("#next").isVisible(), true);
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
}

async function oldSaveAndFinalCheck(browser) {
  const context = await browser.newContext(devices["iPhone 13"]);
  try {
    const page = await context.newPage();
    await page.goto(target + "/?cases");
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
    assert.match(await card(page, "case-004").textContent(), /✓ 클리어/);
    assert.equal(await card(page, "case-005").isEnabled(), true);
    assert.equal(await card(page, "case-002").isDisabled(), true);
    assert.equal(await assignment(page).count(), 0);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
    await page.goto(target + "/progress.html");
    await page.getByText("99%", { exact: true }).first().waitFor();
    assert.equal(await page.getByText("이제 괜찮은 줄 알았어요", { exact: true }).count(), 0);
    assert.equal(await page.evaluate(() => localStorage.getItem("misdiagnosed.progress")), saved);

    await page.goto(target + "/case010.html");
    await page.evaluate(seedPreviousCase, 10);
    await start(page, 10);
    await play(page, 10, minimums[10]);
    assert.equal(await page.evaluate(() => UGProgress.read().cases["case-010"]?.lastEnding), "A");
    assert.equal(await page.evaluate(() => UGProgress.read().cases["case-010"]?.unlockedCases), undefined);
    assert.equal(await page.locator(".ug-case-next, dialog.ug-emr").count(), 0);
    await page.goto(target + "/?cases");
    await expectOrder(page);
  } finally { await context.close(); }
}

(async () => {
  const executablePath = process.env.CHROMIUM_PATH || (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined);
  const browser = await chromium.launch({ executablePath, args: ["--no-sandbox"] });
  try {
    await progressionCheck(browser, { viewport: { width: 1300, height: 870 } });
    await oldSaveAndFinalCheck(browser);
    const mobile = process.env.CASE_WEBKIT === "1" ? await webkit.launch() : browser;
    try {
      const { defaultBrowserType, ...iphone } = devices["iPhone 13"];
      await progressionCheck(mobile, iphone);
    } finally { if (mobile !== browser) await mobile.close(); }
    if (release) {
      const page = await browser.newPage();
      try {
        await page.goto(release + "/?cases");
        await expectOrder(page);
        for (const asset of ["/case011.html", "/cases/case011.js", "/cases/case011-data.js", "/case-reference-season2.js"]) {
          assert.equal((await page.request.get(release + asset)).status(), 404, asset);
        }
      } finally { await page.close(); }
    }
    console.log("Season 1 survival progression, retry and persistence passed on desktop and mobile viewports.");
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
