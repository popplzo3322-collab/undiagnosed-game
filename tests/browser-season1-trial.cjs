const assert = require("node:assert/strict");
const { devices, webkit } = require("playwright");
const { clickLegacy } = require("./legacy-controls.cjs");
const { createStore } = require("../engine/progress.js");

const origin = process.env.CASE_TRIAL_ORIGIN ?? "http://127.0.0.1:3000";
const trial = new URL(process.env.CASE_TRIAL_PATH ?? "/trial/", origin).href;
const ids = ["case-001", "case-002", "case-003"];
const card = (page, id) => page.locator(`.world-case[data-case-id="${id}"]`);
const assignment = page => page.getByRole("dialog", { name: "신규 환자 배정 알림" });

async function play(page, n, route) {
  await page.evaluate(`(${clickLegacy.toString()})(${n},${JSON.stringify(route.trim().split(/\s+/))})`);
}

async function image(page, selector) {
  await page.locator(selector).scrollIntoViewIfNeeded();
  const layout = await page.waitForFunction(selector => {
    const image = document.querySelector(selector);
    if (!image?.complete || !image.naturalWidth) return;
    const box = image.getBoundingClientRect();
    return { natural: [image.naturalWidth, image.naturalHeight], fits: box.left >= 0 && box.right <= innerWidth + 1 };
  }, selector).then(handle => handle.jsonValue());
  assert.deepEqual(layout, { natural: [960, 540], fits: true }, selector);
}

async function resume(page, counter, reopen) {
  const before = await page.locator(counter).textContent();
  await page.reload();
  if (reopen) await reopen();
  await page.locator("#resumeRun").click();
  assert.equal(await page.locator(counter).textContent(), before);
}

async function accept(page, id, route) {
  const dialog = assignment(page);
  assert.match(await dialog.textContent(), new RegExp(`CASE ${id}`));
  await dialog.getByRole("link").click();
  const target = new URL(route, trial);
  await page.waitForURL(url => url.origin === target.origin &&
    (url.pathname === target.pathname || url.pathname === target.pathname.replace(/\.html$/, "")));
}

(async () => {
  const browser = await webkit.launch();
  try {
    const { defaultBrowserType, ...iphone } = devices["iPhone 13"];
    const page = await browser.newPage(iphone);
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    const previousStorage = new Map();
    const previousGame = createStore({ getItem: key => previousStorage.get(key), setItem: (key, value) => previousStorage.set(key, value) });
    previousGame.complete("case-001", { ending: "A", clear: true, achievements: [], apSpent: 11, testsOrdered: 3, turnsPlayed: 4 });
    const original = previousStorage.get("misdiagnosed.progress");
    assert.ok(original);
    await require("./v1-playwright.cjs").disableTours(page);
    await page.addInitScript(save => {
      if (localStorage.getItem("misdiagnosed.progress") === null) localStorage.setItem("misdiagnosed.progress", save);
    }, original);
    await page.goto(trial + "?cases");
    await card(page, ids[2]).waitFor();
    assert.deepEqual(await page.locator(".world-case").evaluateAll(items => items.map(item => item.dataset.caseId)), ids);
    for (const n of [2, 3]) {
      assert.equal(await card(page, ids[n - 1]).isDisabled(), true);
      await page.goto(trial + `case00${n}.html`);
      await page.getByText(/앞선 증례에서 환자가 생존/).waitFor();
      assert.equal(await page.locator("#start").isDisabled(), true);
      await page.goto(trial + "?cases");
    }

    await card(page, ids[0]).click();
    await image(page, '#introScreen img[data-case001-scene="1"]');
    await page.locator("#startCase").click();
    await play(page, 1, "| | | |");
    await page.getByRole("region", { name: "최종 진료 기록" }).getByText("보류", { exact: true }).waitFor();
    assert.equal(await assignment(page).count(), 0);
    await page.getByRole("button", { name: "현재 증례 다시 도전" }).click();
    await page.locator("#startCase").click();
    assert.equal(await page.locator('#journal img[data-case001-scene="16"]').count(), 0);
    await play(page, 1, "hH-02");
    await image(page, '#journal img[data-case001-scene="16"]');
    await resume(page, "#apNo", () => card(page, ids[0]).click());
    await image(page, '#journal img[data-case001-scene="16"]');
    await play(page, 1, "tT-02 | | | |");
    await accept(page, "002", "case002.html");

    await image(page, '#intro img[data-case002-scene="2"]');
    await page.locator("#start").click();
    await play(page, 2, "x8 t2 |");
    assert.equal(await page.locator('#journal img[data-case002-scene="11"]').count(), 0);
    assert.equal(await page.locator('#journal img[data-case002-scene="12"]').count(), 0);
    await play(page, 2, "t6");
    await image(page, '#journal img[data-case002-scene="11"]');
    await resume(page, "#ap");
    await image(page, '#journal img[data-case002-scene="11"]');
    await play(page, 2, "t8");
    await image(page, '#journal img[data-case002-scene="12"]');
    await play(page, 2, "| | |");
    await accept(page, "003", "case003.html");

    await image(page, '#intro img[data-scene="1"]');
    await page.locator("#start").click();
    await image(page, '#case003HumanScene img[data-scene="4"]');
    await image(page, '#case003DogScene img[data-scene="7"]');
    assert.equal(await page.locator('#journal img[data-scene="9"]').count(), 0);
    await play(page, 3, "t1 d6 d1 d2 h2 |");
    await image(page, '#case003HumanScene img[data-scene="5"]');
    await image(page, '#case003DogScene img[data-scene="8"]');
    await image(page, '#journal img[data-scene="9"]');
    await resume(page, "#ap");
    await image(page, '#journal img[data-scene="9"]');
    await play(page, 3, "h3 t3 x7 | | |");
    await page.locator("#humanGuess").selectOption("sfts");
    await page.locator("#linkGuess").selectOption("distinct");
    await page.locator("#submit").click();
    await image(page, '#final img[data-scene="10"]');
    assert.equal(await assignment(page).count(), 0);
    assert.equal(await page.locator('.ug-case-next a[data-case-id="case-004"]').count(), 0);
    assert.deepEqual(await page.evaluate(ids => ids.map(id => UGProgress.readPersisted().cases[id].lastEnding), ids), ["B", "B", "both"]);
    assert.deepEqual(await page.evaluate(() => UGProgress.readPersisted().cases["case-003"].unlockedCases ?? []), []);
    assert.equal(await page.evaluate(() => localStorage.getItem("misdiagnosed.progress")), original);
    await page.goto(trial + "?cases");
    await card(page, ids[2]).waitFor();
    assert.deepEqual(await page.locator(".world-case").evaluateAll(items => items.map(item => item.dataset.caseId)), ids);
    for (const id of ids) assert.equal(await card(page, id).isEnabled(), true);

    const status = path => page.evaluate(async url => (await fetch(url)).status, trial + path);
    for (let n = 4; n <= 20; n++) {
      const file = `case${String(n).padStart(3, "0")}`;
      for (const path of [`${file}.html`, `cases/${file}.js`, `cases/${file}-data.js`]) {
        assert.equal(await status(path), 404, path);
      }
    }
    assert.equal(await status("assets/season-1/noir/opening/case004_01_campsite_opening.webp"), 404);
    assert.equal(await status("assets/season-1/noir/scene/case004_03_initial_neurological.webp"), 404);
    assert.equal((await page.goto(trial + "case004.html")).status(), 404);
    assert.deepEqual(errors, []);
    console.log("iPhone 13 WebKit: three trial cases, gated scenes, survival unlock, resume, separate saves, and later direct URLs passed.");
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
