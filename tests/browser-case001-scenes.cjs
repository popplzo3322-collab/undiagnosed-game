const assert = require("node:assert/strict");
const { existsSync } = require("node:fs");
const { chromium, devices, webkit } = require("playwright");
const { clickLegacy } = require("./legacy-controls.cjs");
const { minimums } = require("./logic-fixtures.cjs");

const target = process.env.CASE_TARGET ?? "http://127.0.0.1:3000";
const goToCase = page => page.goto(target + "/?case1");
const start = page => page.locator("#startCase").click();
const scene = (page, scope, number) => page.locator(`${scope} [data-case001-scene="${number}"]`);
const patientScene = "#case001PatientScene";

async function play(page, route) {
  await page.evaluate("(" + clickLegacy.toString() + ")(1," + JSON.stringify(route.trim().split(/\s+/)) + ")");
}

async function expectScene(page, scope, number) {
  const image = scene(page, scope, number);
  await image.scrollIntoViewIfNeeded();
  const geometry = await image.evaluate(async node => {
    await node.decode();
    const bounds = node.getBoundingClientRect();
    return { size: [node.naturalWidth, node.naturalHeight], width: bounds.width, right: bounds.right, viewport: innerWidth };
  });
  assert.deepEqual(geometry.size, [960, 540], `Scene ${number}`);
  assert.ok(geometry.width > 0 && geometry.right <= geometry.viewport + 1, `Scene ${number} fits`);
  return image;
}

async function verifyScenes(browser, options) {
  const visited = new Set();
  async function show(page, scope, number) {
    const image = await expectScene(page, scope, number);
    visited.add(number);
    return image;
  }

  async function expectEnding(page, id, number, ap) {
    await show(page, "#ending", number);
    const saved = await page.evaluate(() => UGProgress.readPersisted().cases["case-001"]);
    assert.deepEqual([saved.lastEnding, saved.apSpent, saved.plays], [id, ap, 1]);
  }

  async function playFresh(run) {
    const page = await browser.newPage(options);
    const errors = [];
    const requests = [];
    page.on("pageerror", error => errors.push(error.message));
    page.on("request", request => requests.push(request.url()));
    try {
      await goToCase(page);
      await run(page, requests);
      assert.deepEqual(errors, []);
    } finally { await page.close(); }
  }

  await playFresh(async (page, requests) => {
    await show(page, "#introScreen", 1);
    assert.equal(await page.locator("#introScreen [data-case001-scene]").count(), 1);
    await start(page);
    await show(page, patientScene, 2);
    await play(page, "hH-01");
    assert.equal(await scene(page, "#journal", 16).count(), 0);
    assert.ok(!requests.some(url => /case001_(03|1[0-6])_/.test(url)));
    await play(page, "hH-02");
    const meal = await show(page, "#journal", 16);
    const answer = await meal.evaluate(image => image.closest("figure").previousElementSibling.textContent);
    assert.match(answer, /환자:.*생선구이를 먹었어요/s);
    await page.reload();
    await page.locator("#resumeRun").click();
    await show(page, "#journal", 16);
    assert.equal(await page.locator("#apNo").textContent(), "2 AP");
    await play(page, "|");
    await show(page, patientScene, 5);
    await play(page, "|");
    await show(page, patientScene, 5);
    await play(page, "|");
    await show(page, patientScene, 6);
    await play(page, "|");
    await expectEnding(page, "D", 15, 2);
    await page.locator("#ending button").click();
    await show(page, "#introScreen", 1);
    assert.equal(await scene(page, "#journal", 16).count(), 0);
    assert.equal(await page.locator("#ending img").count(), 0);
    await start(page);
    await show(page, patientScene, 2);
    assert.equal(await page.locator("#apNo").textContent(), "4 AP");
  });

  await playFresh(async page => {
    await start(page);
    assert.equal(await scene(page, patientScene, 10).count(), 0);
    await play(page, "tT-05");
    const reaction = await show(page, patientScene, 10);
    const precedingDialogue = await reaction.evaluate(image => image.closest("#case001PatientScene").previousElementSibling.textContent);
    assert.match(precedingDialogue, /숨이 잘 안 쉬어져요.*의식이 흐려집니다/s);
    await play(page, "| eEPI");
    assert.equal(await scene(page, patientScene, 10).count(), 0);
    await play(page, "| | |");
    await expectEnding(page, "D-shock", 14, 4);
  });

  await playFresh(async page => {
    await start(page);
    await play(page, "tT-05 | eEPI eFLUID");
    await show(page, patientScene, 11);
    await page.reload();
    await page.locator("#resumeRun").click();
    await show(page, patientScene, 11);
    await play(page, "| | |");
    await expectEnding(page, "D", 15, 6);
  });

  await playFresh(async page => {
    await start(page);
    await play(page, "tT-01");
    await show(page, patientScene, 7);
    await play(page, "tT-02 |");
    await show(page, patientScene, 7);
    await play(page, "|");
    await show(page, patientScene, 7);
    await play(page, "|");
    await show(page, patientScene, 8);
    await play(page, "|");
    await expectEnding(page, "B", 8, 4);
  });

  await playFresh(async page => {
    await start(page);
    const [beforeSurgery, afterSurgery] = minimums[1].route.split("tT-08");
    await play(page, beforeSurgery + "tT-08");
    await show(page, patientScene, 9);
    await play(page, afterSurgery);
    await expectEnding(page, "A", 3, minimums[1].ap);
  });

  for (const row of [
    { id: "A2", number: 12, route: "xI-03 tT-02 | | tT-08 | |", ap: 6 },
    { id: "C", number: 13, route: "xI-03 tT-08 | | | |", ap: 4 }
  ]) {
    await playFresh(async page => {
      await start(page);
      await play(page, row.route);
      await expectEnding(page, row.id, row.number, row.ap);
    });
  }

  assert.deepEqual([...visited].sort((left, right) => left - right), Array.from({ length: 16 }, (_, i) => i + 1).filter(cut => cut !== 4));
}

(async () => {
  const executablePath = process.env.CHROMIUM_PATH || (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined);
  const desktop = await chromium.launch({ executablePath, args: ["--no-sandbox"] });
  try {
    await verifyScenes(desktop, { viewport: { width: 1300, height: 870 } });
    console.log("Desktop Chromium · 15 CASE 001 scenes, all endings, AP, resume and restart passed.");
  } finally { await desktop.close(); }

  const mobile = await webkit.launch();
  try {
    const { defaultBrowserType, ...iphone } = devices["iPhone 13"];
    await verifyScenes(mobile, iphone);
    console.log("iPhone 13 WebKit · 15 CASE 001 scenes, all endings, AP, resume and restart passed.");
  } finally { await mobile.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
