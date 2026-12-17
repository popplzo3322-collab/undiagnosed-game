const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const { spawn } = require("node:child_process");
const { once } = require("node:events");
const { setTimeout: delay } = require("node:timers/promises");
const { chromium } = require("playwright");
const { clickLegacy, seedPreviousCase } = require("../../tests/legacy-controls.cjs");
const { signReport } = require("../../tests/v1-playwright.cjs");

const seasonOne = process.argv.includes("--season-1");
const executable = path.resolve(__dirname, "../dist", seasonOne ? "season-1" : ".",
  "UNDIAGNOSED-win32-x64/UNDIAGNOSED.exe");

async function devToolsEndpoint(child, profile, output) {
  for (let retry = 0; retry < 120; retry++) {
    if (child.exitCode !== null) throw Error("Windows executable exited: " + output());
    const logged = /DevTools listening on (ws:\/\/127\.0\.0\.1:\d+\/\S+)/.exec(output());
    if (logged) return logged[1];
    try {
      const [port, suffix] = (await fs.readFile(path.join(profile, "DevToolsActivePort"), "utf8")).trim().split(/\r?\n/);
      if (/^\d+$/.test(port) && suffix?.startsWith("/devtools/browser/")) return "ws://127.0.0.1:" + port + suffix;
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
    await delay(250);
  }
  throw Error("Windows executable did not open its game window: " + output());
}

async function verify() {
  if (process.platform !== "win32") throw Error("Run this packaged Windows check on Windows");
  await fs.access(executable);
  const profile = await fs.mkdtemp(path.join(os.tmpdir(), "misdiagnosed-package-"));
  const processHandle = spawn(executable, [
    "--remote-debugging-port=0", "--enable-logging=stderr", "--user-data-dir=" + profile
  ], { cwd: path.dirname(executable), stdio: ["ignore", "pipe", "pipe"] });
  let logs = "";
  let browser;
  for (const stream of [processHandle.stdout, processHandle.stderr]) {
    stream.on("data", chunk => { logs = (logs + chunk.toString()).slice(-12000); });
  }
  const exited = once(processHandle, "exit");
  try {
    const endpoint = await devToolsEndpoint(processHandle, profile, () => logs);
    browser = await chromium.connectOverCDP(endpoint);
    const context = browser.contexts()[0];
    const page = context.pages()[0] ?? await context.waitForEvent("page");
    assert.ok(await page.evaluate(() => /Windows NT.*Win64.*x64/.test(navigator.userAgent)));
    await page.locator("#chooseCase001").waitFor();
    await page.getByLabel("담당 의료진 성명").fill("Windows 검수");
    await page.getByRole("button",{name:"의료진 등록"}).click();
    const local = await page.evaluate(async () => {
      const catalog = await UGCatalog.load();
      const gameEntries = catalog.packages.flatMap(pack => pack.cases).filter(entry => /^case-\d{3}$/.test(entry.id));
      const responses = await Promise.all(gameEntries.map(entry => fetch(UGCatalog.asset(entry.legacyRoute))));
      return { origin: location.origin, count: responses.filter(response => response.ok).length,
        sandboxed: typeof process === "undefined", bridge: typeof UGDesktopProgress.getItem === "function" };
    });
    assert.deepEqual(local, { origin: "misdiagnosed://game", count: seasonOne ? 10 : 20, sandboxed: true, bridge: true });
    const ids = await page.locator('[data-package-id="season-1"] .world-case').evaluateAll(cards =>
      cards.map(card => card.dataset.caseId));
    assert.deepEqual(ids, Array.from({ length: 10 }, (_, index) => "case-" + String(index + 1).padStart(3, "0")));
    assert.equal(await page.locator('[data-package-id="season-2"]').count(), 0);
    if (seasonOne) {
      const future = await page.evaluate(async () => Promise.all(["case011.html", "cases/case011-data.js",
        "case-reference-season2.js"].map(file => fetch(file).then(response => response.status))));
      assert.deepEqual(future, [404, 404, 404]);
      await page.goto("misdiagnosed://game/?cases");
      await page.locator("#chooseCase001").waitFor();
      assert.equal(await page.locator(".world-case:disabled").count(), 9);
      for (const [index, id] of ids.entries()) {
        const picture = page.locator(`[data-case-id="${id}"] .world-case-image`);
        await picture.scrollIntoViewIfNeeded();
        await page.waitForFunction(id => {
          const image = document.querySelector(`[data-case-id="${id}"] .world-case-image`);
          return image?.complete && image.naturalWidth > 0;
        }, id);
        const cut = id === "case-002" ? "02" : "01";
        assert.match(await picture.evaluate(image => image.currentSrc), new RegExp(
          `^misdiagnosed://game/assets/season-1/noir/opening/${id.replace("-", "")}_${cut}_[a-z_]+\\.webp$`));
        assert.equal(await picture.evaluate(image => getComputedStyle(image).filter),
          index === 0 ? "none" : "grayscale(1) brightness(0.62)");
        assert.equal(await page.locator(`[data-case-id="${id}"] .world-case-image-lock`).count(), index === 0 ? 0 : 1);
      }
      await page.locator("#chooseCase001").click();
      await page.locator("#startCase").click();
      await page.evaluate("(" + clickLegacy.toString() + ') (1,["|","|","|","|"])');
      const record = page.getByRole("region", { name: "최종 진료 기록" });
      await record.getByText("보류", { exact: true }).waitFor();
      assert.deepEqual(await page.evaluate(() => UGProgress.readPersisted().cases["case-001"].endings), ["D"]);
      assert.equal(await page.locator("dialog.ug-emr").count(), 0);
      await record.getByRole("button", { name: "현재 증례 다시 도전" }).click();
      await page.locator("#startCase").click();
      await page.evaluate(() => {
        const cue = UGSFX.cue;
        window.assignmentCues = 0;
        UGSFX.cue = (...args) => {
          if (args[0] === "assignment") window.assignmentCues++;
          return cue(...args);
        };
      });
      await page.evaluate("(" + clickLegacy.toString() + ') (1,["tT-02","|","|","|","|"])');
      await signReport(page);
      const dialog = page.getByRole("dialog", { name: "신규 환자 배정 알림" });
      assert.match(await dialog.textContent(), /CASE 002/);
      const saved = await page.evaluate(() => UGProgress.readPersisted().cases["case-001"]);
      assert.equal(saved.lastEnding, "B");
      assert.equal(saved.clears, 0);
      assert.deepEqual(saved.unlockedCases, ["case-002"]);
      assert.equal(await page.evaluate(() => window.assignmentCues), 1);
      await dialog.getByRole("button", { name: "나중에 확인" }).click();
      await page.locator("#homeCases").click();
      const nextThumbnail = page.locator('[data-case-id="case-002"] .world-case-image');
      await nextThumbnail.scrollIntoViewIfNeeded();
      await page.locator('.world-case-reveal[data-case-id="case-002"]').waitFor();
      assert.equal(await nextThumbnail.evaluate(image => getComputedStyle(image).animationDuration), "1.5s");
      assert.equal(await page.locator('[data-case-id="case-002"] .world-case-image-lock').count(), 0);
      await page.reload();
      await page.locator('.world-case[data-case-id="case-002"][href]').waitFor({ state: "attached" });
      assert.equal(await page.locator("dialog.ug-emr").count(), 0);
      assert.equal(await page.locator('[data-case-id="case-002"].world-case-reveal').count(), 0);

      await page.goto("misdiagnosed://game/case007.html");
      await page.evaluate(seedPreviousCase, 7);
      await page.locator("#start").click();
      await page.evaluate("(" + clickLegacy.toString() + ') (7,["|","|","|","|"])');
      await page.locator("#guess").selectOption("dka");
      await page.locator("#plan").selectOption("continue");
      await page.locator("#submit").click();
      await signReport(page);
      await record.getByText("보류", { exact: true }).waitFor();
      assert.match(await page.locator("#endingTitle").textContent(), /멈추지 못한 산증/);
      assert.equal(await page.evaluate(() => UGProgress.readPersisted().cases["case-007"].lastEnding), "D-untreated");
      await record.getByRole("link", { name: "증례 목록으로 돌아가기" }).click();
      const nextCase = page.locator('.world-case[data-case-id="case-008"]');
      await nextCase.waitFor();
      assert.equal(await nextCase.isDisabled(), true);
    }
    console.log("Native Windows x64 UNDIAGNOSED.exe launched and read " + local.count + " bundled routes.");
  } finally {
    try { await browser?.close(); }
    finally {
      if (processHandle.exitCode === null) processHandle.kill();
      await exited;
      await fs.rm(profile, { recursive: true, force: true, maxRetries: 6, retryDelay: 200 });
    }
  }
}

verify().catch(error => { console.error(error); process.exitCode = 1; });
