const assert = require("node:assert/strict");
const { existsSync } = require("node:fs");
const { chromium, devices, webkit } = require("playwright");
const { clickLegacy, seedPreviousCase } = require("./legacy-controls.cjs");

const target = process.env.CASE_TARGET ?? "http://127.0.0.1:3000";
const scene = (page, slot, number) => page.locator(`${slot} [data-scene="${number}"]`);
const start = page => page.locator("#start").click();

async function play(page, number, route) {
  const tokens = JSON.stringify(route.trim().split(/\s+/));
  await page.evaluate(`(${clickLegacy.toString()})(${number}, ${tokens})`);
}

async function verifyScenes(browser, options) {
  const visited = [new Set(), new Set()];

  async function show(page, number, slot, cut) {
    const image = scene(page, slot, cut);
    await image.scrollIntoViewIfNeeded();
    const layout = await image.evaluate(async node => {
      await node.decode();
      const box = node.getBoundingClientRect();
      return {
        natural: [node.naturalWidth, node.naturalHeight],
        fits: box.width > 0 && box.left >= 0 && box.right <= innerWidth + 1,
        proportional: Math.abs(box.height - box.width * 9 / 16) < 1
      };
    });
    assert.deepEqual(layout.natural, [960, 540], `CASE ${number} scene ${cut}`);
    assert.ok(layout.fits && layout.proportional, `CASE ${number} scene ${cut} fits`);
    visited[number - 3].add(cut);
    return image;
  }

  async function fresh(number, run) {
    const page = await browser.newPage(options);
    const errors = [];
    const requests = [];
    page.on("pageerror", error => errors.push(error.message));
    page.on("request", request => requests.push(request.url()));
    try {
      await page.goto(`${target}/case00${number}.html`);
      await page.evaluate(seedPreviousCase, number);
      await run(page, requests);
      assert.deepEqual(errors, []);
    } finally { await page.close(); }
  }

  async function clue(page, number, cut, code) {
    const image = await show(page, number, "#journal", cut);
    const heading = await image.locator("xpath=ancestor::div[contains(@class,'entry')]/strong").textContent();
    assert.ok(heading.startsWith(`${code} · `));
    assert.equal(await image.evaluate(node => node.closest("figure").previousElementSibling.tagName), "P");
  }

  async function ending(page, number, key, cut, ap) {
    await show(page, number, "#final", cut);
    const result = await page.evaluate(number => UGProgress.readPersisted().cases[`case-00${number}`], number);
    assert.deepEqual([result.lastEnding, result.apSpent, result.plays], [key, ap, 1]);
  }

  async function replay(page, number, initialAp) {
    await page.getByRole("button", { name: "현재 증례 다시 도전" }).click();
    assert.equal(await page.locator("#intro").evaluate(node => node.scrollTop), 0);
    await show(page, number, "#intro", 1);
    assert.equal(await page.locator("#final img, #journal img").count(), 0);
    await start(page);
    assert.equal(await page.locator("#ap").textContent(), `${initialAp} AP`);
  }

  const human = "#case003HumanScene";
  const dog = "#case003DogScene";
  const patient = "#case004PatientScene";

  await fresh(3, async (page, requests) => {
    await show(page, 3, "#intro", 1);
    assert.equal(await page.locator("#intro [data-scene]").count(), 1);
    await start(page);
    await show(page, 3, human, 4);
    await show(page, 3, dog, 7);
    await play(page, 3, "t1");
    assert.equal(await scene(page, human, 5).count(), 0);
    assert.equal(await scene(page, dog, 8).count(), 0);
    await play(page, 3, "d6 d1 d2");
    await show(page, 3, dog, 8);
    assert.ok(!requests.some(url => /case003_09_/.test(url)));
    assert.equal(await scene(page, "#journal", 9).count(), 0);
    await play(page, 3, "h2");
    await clue(page, 3, 9, "H-03");
    assert.equal(await page.evaluate(() => g.reportList.find(report => report.key === "doglepto").status), "pending");
    await play(page, 3, "|");
    await show(page, 3, human, 5);
    await show(page, 3, dog, 8);
    assert.equal(await page.evaluate(() => g.reportList.find(report => report.key === "doglepto").status), "done");
    await page.reload();
    await page.locator("#resumeRun").click();
    await show(page, 3, human, 5);
    await show(page, 3, dog, 8);
    await clue(page, 3, 9, "H-03");
    assert.equal(await page.locator("#ap").textContent(), "6 AP");
    await play(page, 3, "h3 t3 x7 | | |");
    assert.equal(await page.locator("#final img").count(), 0);
    await page.locator("#humanGuess").selectOption("sfts");
    await page.locator("#linkGuess").selectOption("distinct");
    await page.locator("#submit").click();
    await ending(page, 3, "both", 10, 11);
  });

  for (const row of [
    { key: "bothIncomplete", cut: 11, ap: 11, route: "t1 d6 d1 d2 h2 | h3 t3 x7 | | |", guess: true },
    { key: "human", cut: 12, ap: 4, route: "t1 t3 | | | |" },
    { key: "dog", cut: 13, ap: 2, route: "d6 d1 | | | |" },
    { key: "none", cut: 14, ap: 0, route: "| | | |" }
  ]) {
    await fresh(3, async page => {
      await start(page);
      const [first, ...turns] = row.route.split("|");
      await play(page, 3, `${first} |`);
      if (row.key === "human" || row.key === "dog") {
        await show(page, 3, human, row.key === "human" ? 5 : 6);
        await show(page, 3, dog, row.key === "dog" ? 8 : 7);
      }
      await play(page, 3, turns.join("|"));
      if (row.guess) {
        await page.locator("#humanGuess").selectOption("sfts");
        await page.locator("#linkGuess").selectOption("same");
        await page.locator("#submit").click();
      }
      await ending(page, 3, row.key, row.cut, row.ap);
      if (row.key === "none") {
        await replay(page, 3, 6);
        await show(page, 3, human, 4);
        await show(page, 3, dog, 7);
      }
    });
  }

  async function report(page) {
    assert.equal(await page.locator("#final img").count(), 0);
    await page.locator("#guess").selectOption("co");
    await page.locator("#priority").selectOption("oxygen");
    await page.locator("#submit").click();
  }

  await fresh(4, async (page, requests) => {
    await show(page, 4, "#intro", 1);
    assert.equal(await page.locator("#intro [data-scene]").count(), 1);
    await start(page);
    await show(page, 4, patient, 3);
    assert.ok(!requests.some(url => /case004_(0[4569]|1[01])_/.test(url)));
    await page.evaluate(() => { history(3); history(6); });
    assert.equal(await page.locator("#journal img").count(), 0);
    await page.locator("#actions").getByRole("button", { name: /^H-02 · / }).click();
    await clue(page, 4, 4, "H-02");
    assert.equal(await scene(page, "#journal", 5).count(), 0);
    await play(page, 4, "h2 h3");
    await clue(page, 4, 5, "H-04");
    assert.equal(await scene(page, "#journal", 6).count(), 0);
    await play(page, 4, "h6");
    await clue(page, 4, 6, "H-07");
    await page.evaluate(() => treat(0));
    assert.equal(await scene(page, patient, 9).count(), 0);
    await play(page, 4, "|");
    await show(page, 4, patient, 7);
    await play(page, 4, "t0");
    await show(page, 4, patient, 9);
    await play(page, 4, "|");
    await show(page, 4, patient, 10);
    await play(page, 4, "| |");
    await report(page);
    await ending(page, 4, "B", 13, 6);
  });

  await fresh(4, async page => {
    await start(page);
    await play(page, 4, "t0 t5");
    await show(page, 4, patient, 9);
    await play(page, 4, "|");
    await show(page, 4, patient, 9);
    await play(page, 4, "h2 h3 x9 |");
    await show(page, 4, patient, 10);
    await play(page, 4, "t3 | |");
    await report(page);
    await ending(page, 4, "A", 12, 10);
  });

  await fresh(4, async page => {
    await start(page);
    await play(page, 4, "| |");
    await show(page, 4, patient, 8);
    await play(page, 4, "t0");
    await show(page, 4, patient, 9);
    await play(page, 4, "|");
    await show(page, 4, patient, 11);
    assert.match(await page.locator("#statecode").textContent(), /-D$/);
    await page.reload();
    await page.locator("#resumeRun").click();
    await show(page, 4, patient, 11);
    assert.equal(await page.locator("#ap").textContent(), "4 AP");
    await play(page, 4, "|");
    await ending(page, 4, "C", 14, 2);
  });

  for (const row of [
    { key: "C-followup", cut: 15, ap: 4, route: "| | t0 t4 | |" },
    { key: "D", cut: 16, ap: 2, route: "t4 | | | |" },
    { key: "D-missed-exposure", cut: 17, ap: 4, route: "x0 t4 | | | |" },
    { key: "D-hypoxia", cut: 18, ap: 0, route: "| | | |" }
  ]) {
    await fresh(4, async page => {
      await start(page);
      await play(page, 4, row.route);
      await ending(page, 4, row.key, row.cut, row.ap);
      if (row.key === "D-hypoxia") {
        await replay(page, 4, 4);
        await show(page, 4, patient, 3);
      }
    });
  }

  for (const [index, count] of [14, 18].entries()) {
    const reserve = index === 0 ? [2, 3] : [2];
    assert.deepEqual([...visited[index]].sort((a, b) => a - b), Array.from({ length: count }, (_, i) => i + 1).filter(cut => !reserve.includes(cut)));
  }
}

(async () => {
  const executablePath = process.env.CHROMIUM_PATH || (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined);
  const desktop = await chromium.launch({ executablePath, args: ["--no-sandbox"] });
  try {
    await verifyScenes(desktop, { viewport: { width: 1300, height: 870 } });
    console.log("Desktop Chromium · 29 scenes, 12 ending routes, gated clues, save/resume and restart passed.");
  } finally { await desktop.close(); }

  const mobile = await webkit.launch();
  try {
    const { defaultBrowserType, ...iphone } = devices["iPhone 13"];
    await verifyScenes(mobile, iphone);
    console.log("iPhone 13 WebKit · 29 scenes, 12 ending routes, gated clues, save/resume and restart passed.");
  } finally { await mobile.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
