const assert = require("node:assert/strict");
const { existsSync } = require("node:fs");
const { chromium, devices, webkit } = require("playwright");
const { clickLegacy, seedPreviousCase } = require("./legacy-controls.cjs");

const target = process.env.CASE_TARGET ?? "http://127.0.0.1:3000";
const patient = "#case002PatientScene";
const journal = "#journal";
const fatalScenePath = /\/case002_16_ending_respiratory_failure\./;
const scene = (page, scope, number) => page.locator(`${scope} [data-case002-scene="${number}"]`);
const start = page => page.locator("#start").click();

async function play(page, route) {
  await page.evaluate("(" + clickLegacy.toString() + ")(2," + JSON.stringify(route.trim().split(/\s+/)) + ")");
}

async function verifyScenes(browser, options) {
  const seen = new Set();

  async function expectScene(page, scope, number) {
    const picture = scene(page, scope, number);
    await picture.scrollIntoViewIfNeeded();
    const layout = await picture.evaluate(async image => {
      await image.decode();
      const bounds = image.getBoundingClientRect();
      return {
        natural: [image.naturalWidth, image.naturalHeight], width: bounds.width,
        ratioError: Math.abs(bounds.width * 9 / 16 - bounds.height),
        fits: bounds.left >= 0 && bounds.right <= innerWidth + 1, fit: getComputedStyle(image).objectFit
      };
    });
    assert.deepEqual(layout.natural, [960, 540]);
    assert.ok(layout.width > 0 && layout.fits && layout.ratioError < 1 && layout.fit === "contain", `Full frame for scene ${number}`);
    seen.add(number);
    return picture;
  }

  async function expectEnding(page, id, number, ap) {
    await expectScene(page, "#ending", number);
    assert.equal(await page.locator("#ending img[data-case002-scene]").count(), 1);
    const result = await page.evaluate(() => UGProgress.readPersisted().cases["case-002"]);
    assert.deepEqual([result.lastEnding, result.apSpent, result.plays], [id, ap, 1]);
  }

  async function expectTreatmentScene(page, number, title) {
    const picture = await expectScene(page, journal, number);
    assert.equal(await picture.locator("xpath=ancestor::div[contains(@class,'entry')]/b").textContent(), "진행 · " + title);
    assert.equal(await page.locator(`img[data-case002-scene="${number}"]`).count(), 1);
  }

  async function fresh(run) {
    const page = await browser.newPage(options);
    const requests = [];
    const errors = [];
    page.on("request", request => requests.push(request.url()));
    page.on("pageerror", error => errors.push(error.message));
    try {
      await page.goto(target + "/case002.html");
      await page.evaluate(seedPreviousCase, 2);
      await run(page, requests);
      const endedFatally = await page.evaluate(() => UGProgress.readPersisted().cases["case-002"]?.lastEnding === "D-respiratory-failure");
      assert.equal(requests.some(url => fatalScenePath.test(url)), endedFatally);
      assert.deepEqual(errors, []);
    } finally { await page.close(); }
  }

  await fresh(async (page, requests) => {
    await expectScene(page, "#intro", 2);
    assert.equal(await page.locator("#intro [data-case002-scene]").count(), 1);
    await start(page);
    await expectScene(page, patient, 3);
    await page.evaluate(() => tx(6));
    assert.equal(await page.locator("#ap").textContent(), "4 AP");
    await play(page, "h3 x7");
    const history = await expectScene(page, journal, 4);
    assert.match(await history.locator("xpath=ancestor::div[contains(@class,'entry')]/b").textContent(), /^H-04 · /);
    assert.equal(await page.evaluate(() => g.reportList.find(report => report.index === 7).status), "pending");
    await play(page, "|");
    await expectScene(page, patient, 5);
    assert.equal(await page.evaluate(() => g.reportList.find(report => report.index === 7).status), "done");
    await play(page, "x8 t2 |");
    await expectScene(page, patient, 7);
    assert.ok(!requests.some(url => /case002_1[1-5]_/.test(url)));
    assert.equal(await scene(page, journal, 11).count(), 0);
    await play(page, "t3 t6");
    await expectTreatmentScene(page, 11, "난소 병변 수술");
    await play(page, "|");
    await expectScene(page, patient, 10);
    assert.equal(await scene(page, "#ending", 10).count(), 0);
    await play(page, "|");
    await expectEnding(page, "A", 10, 11);
  });

  await fresh(async page => {
    await start(page);
    await play(page, "x8 t2 | t3 t6 | |");
    await expectScene(page, patient, 10);
    await play(page, "|");
    await expectEnding(page, "B", 13, 8);
  });

  await fresh(async page => {
    await start(page);
    await play(page, "h3 x7 | x8 t2 | t4 t6 |");
    await expectScene(page, patient, 9);
    await play(page, "|");
    await expectEnding(page, "A", 10, 11);
  });

  await fresh(async (page, requests) => {
    await start(page);
    await play(page, "t5 t7");
    await page.evaluate(() => tx(8));
    assert.equal(await scene(page, journal, 12).count(), 0);
    assert.ok(!requests.some(url => /case002_12_/.test(url)));
    await play(page, "| t8");
    await expectTreatmentScene(page, 12, "디아제팜 투여(벤조디아제핀계)");
    await page.reload();
    await page.locator("#resumeRun").click();
    await expectTreatmentScene(page, 12, "디아제팜 투여(벤조디아제핀계)");
    await play(page, "|");
    await expectScene(page, patient, 6);
    await play(page, "| |");
    await expectEnding(page, "C", 14, 6);
  });

  await fresh(async page => {
    await start(page);
    await play(page, "t5 | | |");
    await expectScene(page, patient, 8);
    await play(page, "x7 |");
    assert.equal(await page.evaluate(() => g.reportList.find(report => report.index === 7).status), "done");
    assert.equal(await page.locator("#ending").isVisible(), false);
    await play(page, "|");
    await expectEnding(page, "D", 15, 4);
  });

  await fresh(async (page, requests) => {
    await start(page);
    await play(page, "| | |");
    async function expectUnrevealed() {
      await expectScene(page, patient, 8);
      assert.equal(await page.locator("#ending").isVisible(), false);
      assert.equal(await page.locator('img[data-case002-scene="16"]').count(), 0);
      assert.equal(requests.some(url => fatalScenePath.test(url)), false);
    }
    await expectUnrevealed();
    await page.reload();
    await page.locator("#resumeRun").click();
    await expectUnrevealed();
    await play(page, "|");
    await expectEnding(page, "D-respiratory-failure", 16, 0);
    const ending = page.locator("#ending");
    assert.equal(await ending.locator("h2").textContent(), "ENDING D · 짧아지는 숨");
    assert.match(await ending.locator(":scope > p").textContent(), /호흡부전과 순환 불안정이 지속되어 환자는 사망했습니다\.[\s\S]*어머니는 병실 문 앞에서 한동안 딸의 이름을 부르지 못했습니다\./);
    const record = page.getByRole("region", { name: "최종 진료 기록" });
    await record.getByText("환자는 끝내 회복하지 못했습니다.").waitFor();
    await record.getByText("보류", { exact: true }).waitFor();
    await record.getByRole("button", { name: "현재 증례 다시 도전" }).click();
    assert.equal(await page.locator('img[data-case002-scene="16"]').count(), 0);
    assert.equal(await page.locator("#intro").evaluate(intro => intro.scrollTop), 0);
    await expectScene(page, "#intro", 2);
    await start(page);
    await expectScene(page, patient, 3);
    assert.equal(await page.locator("#ap").textContent(), "4 AP");
  });

  assert.deepEqual([...seen].sort((left, right) => left - right), Array.from({ length: 15 }, (_, i) => i + 2));
}

(async () => {
  const executablePath = process.env.CHROMIUM_PATH || (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined);
  const desktop = await chromium.launch({ executablePath, args: ["--no-sandbox"] });
  try {
    await verifyScenes(desktop, { viewport: { width: 1300, height: 870 } });
    console.log("Desktop Chromium · 15 CASE 002 scenes, five endings, treatment gates, reports, resume and restart passed.");
  } finally { await desktop.close(); }

  const mobile = await webkit.launch();
  try {
    const { defaultBrowserType, ...iphone } = devices["iPhone 13"];
    await verifyScenes(mobile, iphone);
    console.log("iPhone 13 WebKit · 15 CASE 002 scenes, five endings, treatment gates, reports, resume and restart passed.");
  } finally { await mobile.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
