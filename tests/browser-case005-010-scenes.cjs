const assert = require("node:assert/strict");
const { existsSync } = require("node:fs");
const { chromium, devices, webkit } = require("playwright");
const catalog = require("../cases/catalog.json");
const { clickLegacy, seedPreviousCase } = require("./legacy-controls.cjs");
const { currentRows, deaths } = require("./season1-endings.cjs");
const { minimums } = require("./logic-fixtures.cjs");
const { submit } = require("./browser.cjs");

const target = process.env.CASE_TARGET ?? "http://127.0.0.1:3000";
const baseline = process.env.CASE_BASELINE;
const cases = [
  { number: 5, count: 10, endings: { A: 7, B: 8, C: 9, D: 10 } },
  { number: 6, count: 10, endings: { A: 6, B: 7, C: 8, D: 9, "D-systemic-complications": 10 } },
  { number: 7, count: 10, endings: { A: 8, B: 7, "B-recovery": 6, C: 3, D: 3, "D-alarm": 5, "D-arrhythmia": 9, "D-untreated": 10 } },
  { number: 8, count: 10, endings: { A: 7, B: 6, "B-heart-failure": 8, "B-stroke": 9, C: 3, "C-stroke": 5, D: 10 } },
  { number: 9, count: 11, endings: { A: 6, B: 7, "B-rescue": 8, "B-source": 9, C: 4, D: 10, "D-support": 3, "D-circulatory-failure": 11 } },
  { number: 10, count: 10, endings: { A: 6, B: 5, "B-rescue": 7, "B-no-dialysis": 8, C: 4, D: 9, "D-electrolyte-crisis": 10 } }
];

async function open(page, number, address = target) {
  await page.goto(`${address}/case${String(number).padStart(3, "0")}.html`);
  await page.evaluate(seedPreviousCase, number);
}

async function act(page, number, token) {
  await page.evaluate(`(${clickLegacy.toString()})(${number}, ${JSON.stringify([token])})`);
}

async function snapshot(page, id) {
  return page.evaluate(id => {
    const state = JSON.parse(JSON.stringify(g, (_, value) => value instanceof Set ? [...value] : value));
    const ids = ["speech", "statecode", "statetitle", "statehint", "vitals", "journal", "reports", "evidence", "ap", "count", "next", "endingTitle", "endingBody", "final"];
    const ui = ids.map(key => document.getElementById(key).textContent);
    const saved = UGProgress.readPersisted().cases[id];
    const progress = saved && [saved.lastEnding, saved.apSpent, saved.plays, saved.endings, saved.achievements, saved.unlockedCases];
    return { state, ui, progress };
  }, id);
}

async function verifyCase(browser, options, { number, count, endings }, reference) {
  const id = `case-${String(number).padStart(3, "0")}`;
  const entry = catalog.packages.flatMap(pack => pack.cases).find(item => item.id === id);
  assert.deepEqual(Object.keys(endings).sort(), Object.keys(entry.endingSurvival).sort());
  const visited = new Set();
  let comparisons = 0;

  async function picture(page, area, cut) {
    const selector = `${area} img[data-scene="${cut}"]`;
    const image = page.locator(selector);
    await image.scrollIntoViewIfNeeded();
    await page.waitForFunction(selector => {
      const node = document.querySelector(selector);
      return node?.complete && node.naturalWidth > 0;
    }, selector);
    const geometry = await image.evaluate(node => {
      const bounds = node.getBoundingClientRect();
      const style = getComputedStyle(node);
      return {
        dimensions: [node.naturalWidth, node.naturalHeight],
        fits: bounds.width > 0 && bounds.left >= 0 && bounds.right <= innerWidth + 1,
        fullFrame: Math.abs(bounds.width * 9 / 16 - bounds.height) < 1 && style.objectFit === "contain",
        transform: style.transform
      };
    });
    assert.deepEqual(geometry.dimensions, [960, 540], `${id} scene ${cut}`);
    assert.ok(geometry.fits && geometry.fullFrame, `${id} scene ${cut} fits`);
    assert.equal(geometry.transform, "none");
    visited.add(cut);
  }

  async function statePicture(page) {
    const current = page.locator("#patientScene img");
    if (await current.count()) await picture(page, "#patientScene", Number(await current.getAttribute("data-scene")));
  }

  async function fresh(run, compareVersion = false) {
    const page = await browser.newPage(options);
    const old = compareVersion && reference ? await browser.newPage(options) : null;
    const errors = [];
    const requests = [];
    page.on("pageerror", error => errors.push(error.message));
    page.on("request", request => requests.push(request.url()));
    try {
      await open(page, number);
      if (old) await open(old, number, reference);
      await run(page, old, requests);
      assert.deepEqual(errors, []);
    } finally {
      await page.close();
      await old?.close();
    }
  }

  async function expectNoCut(page, cut) {
    assert.equal(await page.locator(`#patientScene img[data-scene="${cut}"], #endingScene img[data-scene="${cut}"]`).count(), 0);
  }

  async function resume(page) {
    const before = await snapshot(page, id);
    await page.reload();
    await page.locator("#resumeRun").click();
    assert.deepEqual(await snapshot(page, id), before, `${id} resumed state`);
  }

  const witnesses = [...currentRows(number), ...deaths[number]];
  for (const [ending, cut] of Object.entries(endings)) {
    const row = witnesses.find(item => item.ending === ending);
    assert.ok(row, `${id} witness for ${ending}`);
    await fresh(async (page, old, requests) => {
      async function compare(label) {
        if (!old) return;
        assert.deepEqual(await snapshot(page, id), await snapshot(old, id), `${id} ${ending} after ${label}`);
        comparisons++;
      }
      await picture(page, "#intro", 1);
      assert.equal(await page.locator("#intro [data-scene]").count(), 1);
      await page.locator("#start").click();
      if (old) await old.locator("#start").click();
      await compare("start");
      await statePicture(page);
      assert.equal(await page.locator("#endingScene img").count(), 0);
      if (number === 9) assert.ok(!requests.some(url => /case009_(03|09)_/.test(url)));
      let resumed = false;
      for (const token of row.route.trim().split(/\s+/)) {
        await act(page, number, token);
        if (old) await act(old, number, token);
        await compare(token);
        await statePicture(page);
        if (ending === "A" && token === "|" && !resumed) {
          await resume(page);
          await statePicture(page);
          resumed = true;
        }
      }
      if (number === 6 && ["A", "B", "C"].includes(ending)) {
        await picture(page, "#endingScene", 5);
        if (ending === "A") {
          await resume(page);
          await picture(page, "#endingScene", 5);
        }
      }
      await submit(page, row.answers ?? minimums[number].answers);
      if (old) await submit(old, row.answers ?? minimums[number].answers);
      await compare("submission");
      const result = await page.evaluate(key => UGProgress.readPersisted().cases[key], id);
      assert.equal(result.lastEnding, ending);
      if (row.ap !== undefined) assert.equal(result.apSpent, row.ap);
      await picture(page, "#endingScene", cut);
      if (entry.endingSurvival[ending] === "DECEASED" && ending === deaths[number][0].ending) {
        await page.getByRole("button", { name: "현재 증례 다시 도전" }).click();
        assert.equal(await page.locator("#intro").evaluate(node => node.scrollTop), 0);
        await picture(page, "#intro", 1);
        assert.equal(await page.locator("#endingScene img").count(), 0);
        await page.locator("#start").click();
        assert.equal(await page.locator("#ap").textContent(), "4 AP");
      }
    }, true);
  }

  await fresh(async (page, _, requests) => {
    await page.locator("#start").click();
    async function play(route) {
      for (const token of route.trim().split(/\s+/)) await act(page, number, token);
    }
    if (number === 5) {
      await play("t5 | t0 t1 |");
      await picture(page, "#patientScene", 6);
    } else if (number === 6) {
      await page.evaluate(() => treat(3));
      await expectNoCut(page, 5);
    } else if (number === 7) {
      await expectNoCut(page, 5);
      await play("|");
      await picture(page, "#patientScene", 4);
      await play("| t6");
      await picture(page, "#patientScene", 7);
    } else if (number === 8) {
      assert.ok(!requests.some(url => /case008_0[4589]_/.test(url)));
      await play("| | |");
      await picture(page, "#patientScene", 4);
      await play("t10");
      await picture(page, "#patientScene", 8);
    } else if (number === 9) {
      await expectNoCut(page, 3);
      await play("t0");
      await picture(page, "#patientScene", 3);
      await expectNoCut(page, 9);
    } else if (number === 10) {
      await expectNoCut(page, 4);
      await play("| | | x4");
      const culture = () => page.evaluate(() => {
        const lab = g.labs.find(report => report.type === "infection");
        return [lab.status, Boolean(lab.cultureInterim), lab.rows[1][1]];
      });
      assert.deepEqual(await culture(), ["preliminary", false, "배양 진행 중"]);
      await play("|");
      assert.deepEqual(await culture(), ["preliminary", true, "현재까지 균 미검출"]);
      assert.equal(await page.locator("#ending").isVisible(), false);
      await play("|");
      await submit(page, minimums[number].answers);
      await picture(page, "#endingScene", 10);
    }
  });

  if (number === 5) await fresh(async page => {
    await page.locator("#start").click();
    for (const token of minimums[5].route.trim().split(/\s+/)) await act(page, number, token);
    await picture(page, "#endingScene", 7);
    await resume(page);
    await picture(page, "#endingScene", 7);
    await submit(page, { guess: "dehydration" });
    await picture(page, "#endingScene", 8);
    assert.equal(await page.evaluate(key => UGProgress.readPersisted().cases[key].lastEnding, id), "B");
  });

  assert.deepEqual([...visited].sort((a, b) => a - b), Array.from({ length: count }, (_, i) => i + 1), id);
  console.log(`${browser.browserType().name()} ${id}: ${count} scenes, ${Object.keys(endings).length} endings, ${comparisons} baseline comparisons`);
}

(async () => {
  const executablePath = process.env.CHROMIUM_PATH || (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined);
  const { defaultBrowserType, ...iphone } = devices["iPhone 13"];
  const selectedCases = process.env.CASE_NUMBER ? cases.filter(entry => entry.number === Number(process.env.CASE_NUMBER)) : cases;
  assert.ok(selectedCases.length, "CASE_NUMBER must identify a case from 5 to 10");
  assert.ok(!process.env.CASE_BROWSER || ["chromium", "webkit"].includes(process.env.CASE_BROWSER), "CASE_BROWSER must be chromium or webkit");
  for (const [type, launch, options, reference] of [
    [chromium, { executablePath, args: ["--no-sandbox"] }, { viewport: { width: 1300, height: 870 } }, baseline],
    [webkit, {}, iphone, undefined]
  ]) {
    if (process.env.CASE_BROWSER && process.env.CASE_BROWSER !== type.name()) continue;
    const browser = await type.launch(launch);
    try {
      for (const entry of selectedCases) await verifyCase(browser, options, entry, reference);
    } finally { await browser.close(); }
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
