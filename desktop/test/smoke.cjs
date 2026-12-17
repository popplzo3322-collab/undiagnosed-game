const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { _electron } = require("playwright");
const { clickLegacy } = require("../../tests/legacy-controls.cjs");
const { signReport } = require("../../tests/v1-playwright.cjs");
const { minimums } = require("../../tests/logic-fixtures.cjs");
const { currentRows } = require("../../tests/season1-endings.cjs");

const home = "misdiagnosed://game/";
const application = path.resolve(__dirname, "..");

function address(n) {
  return n === 1 ? home : home + "case" + String(n).padStart(3, "0") + ".html";
}

async function getPage(app, errors) {
  const page = await app.firstWindow();
  page.on("pageerror", error => errors.push(error.message));
  page.on("requestfailed", request => {
    if (request.url().startsWith(home) && request.failure()?.errorText !== "net::ERR_ABORTED") {
      errors.push(request.url() + " " + request.failure()?.errorText);
    }
  });
  return page;
}

async function play(page, n, route) {
  const tokens = route.split(/\s+/).filter(Boolean);
  for (const token of tokens) {
    await page.evaluate("(" + clickLegacy.toString() + ")(" + JSON.stringify(n) + "," + JSON.stringify([token]) + ")");
    if (await page.locator(".ug-diagnostic-dialog[open]").count()) await signReport(page);
  }
}

async function submit(page, answers = {}) {
  const button = page.locator("#submit");
  if (!await button.count() || !await button.isVisible() || await button.isDisabled()) return;
  for (const field of await page.locator("#ending select:visible").all()) {
    const id = await field.getAttribute("id");
    await field.selectOption(answers[id] ?? await field.locator("option").nth(1).getAttribute("value"));
  }
  await button.click();
  if (await page.locator(".ug-diagnostic-dialog[open]").count()) await signReport(page);
}

function runDesktop(profile) {
  const headless = process.platform === "linux" && !process.env.DISPLAY;
  return _electron.launch({
    args: [application, ...(headless ? ["--ozone-platform=headless", "--disable-gpu"] : [])],
    env: { ...process.env, MISDIAGNOSED_TEST_PROFILE: profile }
  });
}

async function checkRoutes(page) {
  let count = 0, endings = 0;
  const achievements = new Set();
  for (let n = 1; n <= 20; n++) {
    const id = "case-" + String(n).padStart(3, "0");
    const rows = currentRows(n);
    const ids = new Set();
    for (const row of rows) {
      await page.goto(address(n));
      if (n === 1) await page.locator("#chooseCase001").click();
      await page.locator(n === 1 ? "#startCase" : "#start").click();
      const previous = await page.evaluate(id => UGProgress.read().cases[id]?.apSpent ?? 0, id);
      await play(page, n, row.route);
      await submit(page, row.answers);
      const result = await page.evaluate(id => UGProgress.read().cases[id], id);
      assert.equal(result.lastEnding, row.ending, id);
      assert.ok(["A","B","C","F","S"].includes(result.lastAssessment?.grade), id + " report saved");
      await page.getByRole("region", {name:"최종 진료 평가보고서"}).waitFor();
      if (n === 1 && row === minimums[n]) {
        await page.getByRole("dialog", { name: "신규 환자 배정 알림" }).waitFor();
        assert.deepEqual(result.unlockedCases, ["case-002"]);
      }
      if (n === 3 && ["none", "dog"].includes(row.ending)) {
        await page.locator(".ug-emr-final").getByText("해금 유지", { exact: true }).waitFor();
        assert.equal(await page.locator("dialog.ug-emr").count(), 0);
        assert.deepEqual(result.unlockedCases, ["case-004"]);
      }
      if (row.text) assert.match(await page.locator("#ending").textContent(), new RegExp(row.text));
      if (row.ap !== undefined) assert.equal(result.apSpent - previous, row.ap, id);
      for (const achievement of result.achievements) achievements.add(achievement);
      ids.add(result.lastEnding);
    }
    count += rows.length;
    endings += ids.size;
  }
  assert.deepEqual([count, endings, achievements.size], [145, 112, 10]);
  console.log("145 desktop routes · 112 ending IDs · 10 achievements · 20 minimum AP routes");
}

async function smoke(profile) {
  let app = await runDesktop(profile);
  const errors = [];
  try {
    let page = await getPage(app, errors);
    await page.locator("#chooseCase001").waitFor();
    const startup = await page.evaluate(async () => {
      const logo = document.querySelector("img[src$='studio-pinetree-hill.svg']");
      const titleArt = document.querySelector(".world-title-media img");
      await titleArt.decode();
      const catalog = await UGCatalog.load();
      return {
        origin: location.origin,
        hasProcess: typeof process !== "undefined",
        logo: logo?.complete && logo.naturalWidth > 0,
        titleArt: [titleArt.naturalWidth, titleArt.naturalHeight],
        cases: catalog.packages.flatMap(pack => pack.cases).filter(item => /^case-\d{3}$/.test(item.id)).length
      };
    });
    const profileDialog = page.locator(".ug-clinician[open]");
    if (await profileDialog.count()) {
      await profileDialog.getByLabel("담당 의료진 성명").fill("서연 QA");
      await profileDialog.getByRole("button", {name:"의료진 등록"}).click();
    }
    assert.deepEqual(startup, { origin: "misdiagnosed://game", hasProcess: false, logo: true, titleArt: [2172, 724], cases: 20 });
    // Use the player preference here. browser-guide.cjs covers the default guided path.
    await page.locator("#worldScreen").getByRole("button",{name:"설정",exact:true}).click();
    await profileDialog.getByRole("checkbox").uncheck();
    await profileDialog.getByRole("button",{name:"닫기",exact:true}).click();
    await page.evaluate(() => UGProgress.settings({ bgmVolume: 0.27, sfxVolume: 0.63 }));
    await page.locator("#chooseCase001").click();
    await page.locator("#startCase").click();
    await play(page, 1, "xI-03");
    await page.evaluate(() => UGReports.close());
    await page.getByRole("button", { name:"임상 추론실" }).click();
    const roomArt = await page.locator(".cr-room-decor").evaluate(async scene => {
      const image = new Image();
      image.src = getComputedStyle(scene).backgroundImage.match(/url\("([^"]+)"\)/)[1];
      await image.decode();
      return [new URL(image.src).origin, image.naturalWidth, image.naturalHeight];
    });
    assert.deepEqual(roomArt, ["misdiagnosed://game", 1672, 941]);
    await page.getByRole("button", { name:/새 메모/ }).click();
    await page.getByLabel("메모 내용").fill("앱을 다시 실행한 뒤 영상과 비교");
    await page.getByRole("button", { name:"메모 저장" }).click();
    await page.keyboard.press("Escape");
    await page.locator(".cr-room").waitFor({state:"hidden"});
    const savePath = path.join(profile, "saves", "progress.json");
    assert.equal(JSON.parse(fs.readFileSync(savePath, "utf8")).runs["case-001"].format, 1);
    assert.equal(fs.readFileSync(savePath, "utf8"), fs.readFileSync(path.join(profile, "saves", "progress.backup.json"), "utf8"));
    await app.close();
    app = await runDesktop(profile);
    page = await getPage(app, errors);
    await page.locator("#chooseCase001").click();
    await page.locator("#resumeRun").click();
    assert.equal(await page.evaluate(() => UGProgress.read().settings.clinician), "서연 QA");
    assert.equal(await page.locator("#apNo").textContent(), "2 AP");
    assert.deepEqual(await page.evaluate(() => [g.testCount, g.reportList.length,
      UGProgress.read().settings.bgmVolume, UGProgress.read().settings.sfxVolume]), [1, 1, 0.27, 0.63]);
    await page.getByRole("button", { name:"임상 추론실" }).click();
    assert.match(await page.locator(".cr-note").textContent(), /앱을 다시 실행한 뒤/);
    assert.equal(await page.locator(".cr-card:not(.cr-note)").count(),1);
    await page.keyboard.press("Escape");
    await page.locator(".cr-room").waitFor({state:"hidden"});
    await play(page, 1, "| | | |");
    assert.equal(await page.evaluate(() => UGProgress.read().cases["case-001"].plays), 1);
    assert.equal(await page.evaluate(() => UGProgress.read().runs["case-001"]), undefined);
    await page.locator(".ug-emr-final").getByText("보류", { exact: true }).waitFor();
    assert.equal(await page.locator("dialog.ug-emr").count(), 0);
    await app.close();
    app = await runDesktop(profile);
    page = await getPage(app, errors);
    await page.locator("#chooseCase001").waitFor();
    assert.equal(await page.locator('.world-case[data-case-id="case-002"]').isDisabled(), true);
    assert.deepEqual(await page.evaluate(() => UGProgress.readPersisted().cases["case-001"].endings), ["D"]);

    const display = await app.evaluate(({ BrowserWindow, Menu }) => {
      const window = BrowserWindow.getAllWindows()[0];
      const menu = Menu.getApplicationMenu();
      menu.getMenuItemById("zoom-in").click();
      menu.getMenuItemById("size-1024x768").click();
      return {
        zoom: window.webContents.getZoomFactor(),
        width: window.getContentSize()[0],
        fullScreenMenu: !!menu.getMenuItemById("full-screen"),
        backupMenu: !!menu.getMenuItemById("export-progress") && !!menu.getMenuItemById("import-progress")
      };
    });
    assert.ok(Math.abs(display.zoom - 1.1) < 0.01);
    assert.ok(display.width <= 1024);
    assert.ok(display.fullScreenMenu && display.backupMenu);
    if (process.platform === "win32") {
      const modes = await app.evaluate(async ({ BrowserWindow, Menu }) => {
        const window = BrowserWindow.getAllWindows()[0];
        const item = Menu.getApplicationMenu().getMenuItemById("full-screen");
        const change = event => new Promise(resolve => {
          window.once(event, () => resolve(window.isFullScreen()));
          item.click();
        });
        return [await change("enter-full-screen"), await change("leave-full-screen")];
      });
      assert.deepEqual(modes, [true, false]);
    }
    await page.goto(home + "play.html?case=example-water-break");
    await page.getByRole("heading", { name: "짧은 휴식" }).waitFor();
    assert.equal(await page.evaluate(async () => (await fetch("cases/example/waiting-room.ogg", {
      headers: { Range: "bytes=0-15" }
    })).status), 206);
    assert.ok(await page.evaluate(async () => {
      const audio = new OfflineAudioContext(1, 1, 44100);
      const response = await fetch("cases/example/waiting-room.ogg");
      return (await audio.decodeAudioData(await response.arrayBuffer())).duration > 0;
    }));
    assert.equal(await page.evaluate(() => fetch("https://example.invalid/").then(() => false, () => true)), true);
    await page.goto(home + "tutorial002.html");
    assert.ok(await page.locator("button").count() > 0);
    if (process.argv.includes("--all-routes")) await checkRoutes(page);
    assert.deepEqual(errors, []);
    console.log("Desktop startup · local assets · durable game and board save/restart · display controls · network block");
  } finally {
    await app.close();
  }
}

(async () => {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), "misdiagnosed-electron-"));
  try { await smoke(profile); }
  finally { fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); }
})().catch(error => { console.error(error); process.exitCode = 1; });
