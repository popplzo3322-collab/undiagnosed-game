const assert = require("node:assert/strict");
const { existsSync, mkdtempSync, rmSync } = require("node:fs");
const { tmpdir } = require("node:os");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { chromium, devices, webkit } = require("playwright");
const { stageSeason1 } = require("../scripts/stage-season1.cjs");
const { submit } = require("./browser.cjs");
const { clickLegacy, seedPreviousCase } = require("./legacy-controls.cjs");
const { minimums, variants } = require("./logic-fixtures.cjs");
const { deaths, survivalMinimums } = require("./season1-endings.cjs");

const target = process.env.CASE_TARGET ?? "http://127.0.0.1:3000";
const expected = Array.from({ length: 10 }, (_, i) => "case-" + String(i + 1).padStart(3, "0"));
const release = process.env.CASE_RELEASE_TARGET;
const card = (page, id) => page.locator('.world-case[data-case-id="' + id + '"]');
const assignment = page => page.getByRole("dialog", { name: "신규 환자 배정 알림" });
const finalRecord = page => page.getByRole("region", { name: "최종 진료 기록" });
const survivalMessage = "환자가 생존하는 엔딩에 도달해야 다음 증례를 진행할 수 있습니다.";

async function expectOrder(page) {
  const cards = page.locator('[data-package-id="season-1"] .world-case');
  await cards.nth(9).waitFor();
  assert.deepEqual(await cards.evaluateAll(items => items.map(item => item.dataset.caseId)), expected);
  assert.match(await cards.nth(3).textContent(), /입문 · 낮은 난이도/);
  assert.equal(await page.locator('[data-package-id="season-2"]').count(), 0);
  assert.equal(await page.locator('[href*="case011.html"]').count(), 0);
}

async function expectThumbnails(page) {
  for (const id of expected) {
    const locked = id !== expected[0];
    const picture = card(page, id).locator(".world-case-image");
    await picture.scrollIntoViewIfNeeded();
    await page.waitForFunction(id => {
      const image = document.querySelector(`[data-case-id="${id}"] .world-case-image`);
      return image?.complete && image.naturalWidth > 0;
    }, id);
    const visual = await picture.evaluate(image => {
      const bounds = image.getBoundingClientRect();
      const lock = image.nextElementSibling?.getBoundingClientRect();
      return {
        path: new URL(image.currentSrc).pathname,
        filter: getComputedStyle(image).filter,
        cardOpacity: getComputedStyle(image.closest(".world-case")).opacity,
        loading: image.loading,
        aspectError: Math.abs(bounds.width * 9 / 16 - bounds.height),
        fits: bounds.left >= 0 && bounds.right <= innerWidth + 1,
        lockCentered: lock && Math.abs(lock.x + lock.width / 2 - bounds.x - bounds.width / 2) < 1 &&
          Math.abs(lock.y + lock.height / 2 - bounds.y - bounds.height / 2) < 1
      };
    });
    const cut = id === "case-002" ? "02" : "01";
    assert.match(visual.path, new RegExp(`/assets/season-1/noir/opening/${id.replace("-", "")}_${cut}_[a-z_]+\\.webp$`));
    assert.equal(visual.filter, locked ? "grayscale(1) brightness(0.62)" : "none", id);
    assert.equal(visual.cardOpacity, "1", id);
    assert.equal(Boolean(visual.lockCentered), locked, id);
    assert.equal(visual.loading, "lazy");
    assert.ok(visual.aspectError < 1 && visual.fits, id);
  }
}

async function missingThumbnailCheck(browser) {
  const page = await browser.newPage();
  try {
    await page.route("**/assets/season-1/noir/opening/case001*.webp", route => route.fulfill({ status: 404 }));
    await page.goto(target + "/?cases");
    const first = card(page, expected[0]);
    await first.waitFor();
    await first.locator(".world-case-visual").waitFor({ state: "detached" });
    assert.match(await first.textContent(), /조용한 복통/);
    await first.click();
    await page.locator("#startCase").waitFor();
  } finally { await page.close(); }
}

async function caseListRetryCheck(browser) {
  const page = await browser.newPage();
  try {
    await page.route("**/cases/catalog.json", route => route.fulfill({ status: 503 }), { times: 1 });
    await page.goto(target + "/?cases");
    const error = page.locator("#case-packages").getByRole("alert");
    assert.equal(await error.textContent(), "사건 목록을 불러오지 못했습니다.");
    await page.getByRole("button", { name: "사건 목록 다시 불러오기" }).click();
    await expectOrder(page);
    await card(page, expected[0]).click();
    await start(page, 1);
    await play(page, 1, minimums[1]);
    await assignment(page).getByRole("link").click();
    await page.waitForURL(/case002\.html$/);
    await start(page, 2);
  } finally { await page.close(); }
}

async function localFileHelpCheck(browser) {
  const directory = mkdtempSync(path.join(tmpdir(), "misdiagnosed-web-package-"));
  const page = await browser.newPage();
  try {
    stageSeason1(path.resolve(__dirname, ".."), directory);
    await page.goto(pathToFileURL(path.join(directory, "index.html")).href + "?cases");
    await page.getByText(/START-HERE\.txt/).waitFor();
  } finally {
    await page.close();
    rmSync(directory, { recursive: true, force: true });
  }
}

async function playActions(page, n, route) {
  await page.evaluate("(" + clickLegacy.toString() + ")(" + n + "," + JSON.stringify(route.split(/\s+/)) + ")");
}

async function play(page, n, { route, answers }) {
  await playActions(page, n, route);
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
    await expectThumbnails(page);
    await directLockCheck(page);
    await page.reload();
    await page.getByText(/앞선 증례에서 환자가 생존/).waitFor();
    assert.equal(await page.locator("#start").isDisabled(), true);

    await page.goto(target + "/?cases");
    await card(page, expected[0]).click();
    await start(page, 1);
    await play(page, 1, { route: "| | | |" });
    await finalRecord(page).getByText("보류", { exact: true }).waitFor();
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
    const warning = finalRecord(page).getByText(survivalMessage, { exact: true });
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
    const picture = revealed.locator(".world-case-image");
    await picture.scrollIntoViewIfNeeded();
    await page.locator('.world-case-reveal[data-case-id="case-004"]').waitFor();
    assert.equal(await revealed.isEnabled(), true);
    assert.doesNotMatch(await revealed.textContent(), /잠김/);
    assert.equal(await picture.evaluate(image => getComputedStyle(image).animationDuration), "1.5s");
    assert.equal(await revealed.locator(".world-case-image-lock").count(), 0);
    await picture.evaluate(image => Promise.all(image.getAnimations().map(animation => animation.finished)));
    await page.waitForFunction(() => getComputedStyle(document.querySelector(
      '.world-case-reveal[data-case-id="case-004"] .world-case-image')).filter === "none");
    await page.reload();
    await expectOrder(page);
    assert.equal(await revealed.isEnabled(), true);
    assert.equal(await page.locator(".world-case-reveal").count(), 0);

    await page.goto(target + "/case003.html");
    await start(page, 3);
    await play(page, 3, { route: "| | | | |" });
    await finalRecord(page).getByText("해금 유지", { exact: true }).waitFor();
    assert.equal(await warning.count(), 0);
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
    await page.goto(target + "/case010.html");
    await start(page, 10);
    await play(page, 10, deaths[10][0]);
    await finalRecord(page).getByText("사망", { exact: true }).waitFor();
    assert.doesNotMatch(await finalRecord(page).textContent(), /다음 환자 배정|보류|해금 유지/);
    assert.equal(await assignment(page).count(), 0);
    assert.equal(await page.locator('[href*="case011.html"]').count(), 0);
    await page.goto(target + "/?cases");
    await expectOrder(page);
  } finally { await context.close(); }
}

async function checkEnding(browser, n, row, fatal, options) {
  const context = await browser.newContext(options);
  try {
    const page = await context.newPage();
    const id = expected[n - 1];
    await page.goto(target + (n === 1 ? "/?cases" : "/case" + id.slice(-3) + ".html"));
    await page.evaluate(seedPreviousCase, n);
    if (n === 1) await card(page, id).click();
    await start(page, n);
    await play(page, n, row);
    const result = await page.evaluate(id => UGProgress.readPersisted().cases[id], id);
    assert.deepEqual([result.lastEnding, result.apSpent, result.plays], [row.ending, row.ap, 1], id);
    if (fatal) {
      const record = finalRecord(page);
      await record.getByText("사망", { exact: true }).waitFor();
      assert.ok(await page.locator("#ending").isVisible());
      assert.ok(await record.evaluate(node => node.getBoundingClientRect().right <= window.innerWidth + 1));
      assert.match(await record.textContent(), /UNDIAGNOSED · EMR SYSTEM.*저장 완료/s);
      assert.equal(await assignment(page).count(), 0);
      assert.equal(result.unlockedCases, undefined);
      if (n !== 10) assert.match(await record.textContent(), new RegExp(survivalMessage));
      await record.getByRole("link", { name: "증례 목록으로 돌아가기" }).click();
      await expectOrder(page);
      if (n !== 10) assert.equal(await card(page, expected[n]).isDisabled(), true);
    }
  } finally { await context.close(); }
}

async function checkDkaProgression(browser, options) {
  const context = await browser.newContext(options);
  try {
    const page = await context.newPage();
    const address = target + "/case007.html";
    await page.goto(address);
    await page.evaluate(seedPreviousCase, 7);
    await start(page, 7);
    const therapy = page.getByRole("button", { name: "처치", exact: true });
    const handoff = page.getByRole("button", { name: /응급 안정화·집중치료 인계/ });
    await therapy.click();
    assert.equal(await handoff.count(), 0);
    assert.equal(await page.locator("#statetitle").textContent(), "복통과 빠른 호흡");
    await page.evaluate(() => treat(6));
    assert.equal(await page.locator("#ap").textContent(), "4 AP");

    for (const [title, pressure, warning] of [
      ["탈수와 순환 악화", "96/62", "체액 상태와 전해질"],
      ["산증 악화 의심 · 의식 변화", "90/56", "응급 안정화와 집중치료 인계"],
      ["중증 순환부전 위험", "78/46", "마지막 응급 대응 기회"]
    ]) {
      await page.locator("#next").click();
      assert.equal(await page.locator("#statetitle").textContent(), title);
      assert.match(await page.locator("#vitals").textContent(), new RegExp(pressure));
      assert.match(await page.locator("#statehint").textContent(), new RegExp(warning));
      assert.equal(await handoff.isVisible(), title !== "탈수와 순환 악화");
    }
    await page.locator("#next").click();
    await submit(page, { guess: "dka", plan: "continue" });
    const record = finalRecord(page);
    await record.getByText("보류", { exact: true }).waitFor();
    assert.match(await page.locator("#endingTitle").textContent(), /멈추지 못한 산증/);
    assert.equal(await assignment(page).count(), 0);
    await record.getByRole("link", { name: "증례 목록으로 돌아가기" }).click();
    await expectOrder(page);
    assert.equal(await card(page, "case-008").isDisabled(), true);

    await page.goto(address);
    await start(page, 7);
    await play(page, 7, survivalMinimums[7]);
    await assignment(page).getByRole("button", { name: "나중에 확인" }).click();
    await page.goto(address);
    await start(page, 7);
    await playActions(page, 7, "| | x2");
    await page.locator("#labmodal").getByText("7.08", { exact: true }).waitFor();
    await play(page, 7, { route: "| |" });
    await record.getByText("해금 유지", { exact: true }).waitFor();
    assert.equal(await record.getByText("보류", { exact: true }).count(), 0);
    assert.deepEqual(await page.evaluate(() => UGProgress.readPersisted().cases["case-007"].endings),
      ["D-untreated", "D"]);
    assert.equal(await assignment(page).count(), 0);
  } finally { await context.close(); }
}

async function checkMusicAndFinalTurn(browser) {
  const page = await browser.newPage({ reducedMotion: "reduce" });
  try {
    await page.goto(target + "/?cases");
    await page.evaluate(() => {
      const AudioElement = window.Audio;
      window.Audio = function () {
        window.musicFixture = { paused: true, volume: 1, play() { this.paused = false; return Promise.resolve(); },
          pause() { this.paused = true; } };
        return window.musicFixture;
      };
      UGProgress.settings({ bgmVolume: .4, sfxEnabled: false });
      UGAudio.setTrack("test-track");
      window.Audio = AudioElement;
    });
    await card(page, "case-001").click();
    await start(page, 1);
    await page.evaluate("(" + clickLegacy.toString() + ')(1,["|","|","|"])');
    await page.getByRole("button", { name: "치료", exact: true }).click();
    assert.equal(await page.locator("#actions").getByText(/T-05/).count(), 0);
    assert.deepEqual(await page.evaluate(() => {
      doTreatment("T-05");
      return [g.shock, g.ap, window.musicFixture.volume, window.musicFixture.paused];
    }), [false, 4, .4, false]);
    await page.locator("#endTurn").click();
    const record = finalRecord(page);
    await record.waitFor();
    assert.equal(await record.evaluate(node => getComputedStyle(node).animationName), "none");
    await page.waitForFunction(() => window.musicFixture.volume > 0 && window.musicFixture.volume < .4);
    await page.waitForFunction(() => window.musicFixture.paused && window.musicFixture.volume === 0);
    await record.getByRole("button", { name: "현재 증례 다시 도전" }).click();
    await start(page, 1);
    assert.deepEqual(await page.evaluate(() => [window.musicFixture.volume, window.musicFixture.paused]), [.4, false]);
  } finally { await page.close(); }
}

(async () => {
  const executablePath = process.env.CHROMIUM_PATH || (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined);
  const browser = await chromium.launch({ executablePath, args: ["--no-sandbox"] });
  try {
    await caseListRetryCheck(browser);
    await progressionCheck(browser, { viewport: { width: 1300, height: 870 } });
    await missingThumbnailCheck(browser);
    await checkDkaProgression(browser);
    await oldSaveAndFinalCheck(browser);
    await checkMusicAndFinalTurn(browser);
    for (let n = 1; n <= 10; n++) {
      for (const row of deaths[n]) await checkEnding(browser, n, row, true);
      await checkEnding(browser, n, survivalMinimums[n], false);
      console.log("Season 1 outcome and AP witnesses passed · CASE", n);
    }
    const mobile = process.env.CASE_WEBKIT === "1" ? await webkit.launch() : browser;
    try {
      const { defaultBrowserType, ...iphone } = devices["iPhone 13"];
      if (mobile !== browser) await localFileHelpCheck(mobile);
      await progressionCheck(mobile, iphone);
      await checkDkaProgression(mobile, iphone);
      for (let n = 1; n <= 10; n++) await checkEnding(mobile, n, deaths[n][0], true, iphone);
    } finally { if (mobile !== browser) await mobile.close(); }
    if (release) {
      const page = await browser.newPage();
      try {
        await page.goto(release + "/?cases");
        await expectOrder(page);
        await expectThumbnails(page);
        for (const asset of ["/case011.html", "/cases/case011.js", "/cases/case011-data.js", "/case-reference-season2.js"]) {
          assert.equal((await page.request.get(release + asset)).status(), 404, asset);
        }
      } finally { await page.close(); }
    }
    console.log("Season 1 survival progression, retry and persistence passed on desktop and mobile viewports.");
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
