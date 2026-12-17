const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { _electron, chromium, webkit, devices } = require("playwright");
const { clickLegacy, seedPreviousCase } = require("./legacy-controls.cjs");
const { signReport } = require("./v1-playwright.cjs");
const { tracks } = require("../engine/season1-bgm.js");

const desktop = process.env.BGM_ELECTRON;
const home = desktop ? "misdiagnosed://game" : (process.env.CASE_TARGET ?? "http://127.0.0.1:8892");
const mobile = process.env.BGM_MOBILE === "1";
const trial = process.env.BGM_TRIAL === "1";
const clinical = ["clinical", "deterioration", "emergency-1", "emergency-2"];

async function expectTrack(page, name, { playing = true } = {}) {
  const { path, loop } = tracks[name];
  await page.waitForFunction(({ path, loop, playing }) => {
    const audio = window.testMusic;
    return audio?.src.endsWith(path) && audio.loop === loop &&
      (!playing || (!audio.paused && audio.readyState >= audio.HAVE_CURRENT_DATA));
  }, { path, loop, playing }).catch(async error => {
    const state = await page.evaluate(() => {
      const audio = window.testMusic;
      return audio && { src:audio.src, paused:audio.paused, loop:audio.loop, ready:audio.readyState,
        time:audio.currentTime, ended:audio.ended, mediaError:audio.error?.message, activation:navigator.userActivation?.hasBeenActive };
    });
    throw new Error("Expected " + name + " but got " + JSON.stringify(state), { cause:error });
  });
}

async function action(page, n, tokens) {
  for (const token of tokens.split(" ")) {
    await page.evaluate("(" + clickLegacy.toString() + ")(" + JSON.stringify(n) + "," + JSON.stringify([token]) + ")");
  }
}

const checkpoint = page => page.evaluate(() =>
  UGRuns.open(UGProgress, "case-001", "legacy", 1).inspect().data.music);

async function register(page) {
  const register = page.locator(".ug-clinician[open]");
  if (!await register.count()) return;
  await register.getByLabel("담당 의료진 성명").fill("QA");
  await register.getByRole("button", { name:"의료진 등록" }).click();
}

async function openCase001(page, resume = false) {
  await page.goto(home, {waitUntil:"domcontentloaded"});
  await register(page);
  await page.locator("#chooseCase001").click();
  await expectTrack(page, "prologue");
  await page.locator(resume ? "#resumeRun" : "#startCase").click();
}

async function play() {
  const profile = desktop && fs.mkdtempSync(path.join(os.tmpdir(), "season1-bgm-"));
  const browser = desktop ? await _electron.launch({ executablePath:desktop, args:[
    ...(process.platform === "linux" ? ["--ozone-platform=headless","--disable-gpu"] : []), "--user-data-dir=" + profile
  ] }) : mobile ? await webkit.launch() :
    await chromium.launch({ executablePath:process.env.CHROMIUM_PATH ?? "/usr/bin/chromium", args:["--no-sandbox"] });
  try {
    if (desktop) assert.equal(await browser.evaluate(({ app }) => app.isPackaged), true);
    const page = desktop ? await browser.firstWindow() :
      await browser.newPage(mobile ? devices["iPhone 13"] : { viewport:{width:1340,height:900} });
    await require("./v1-playwright.cjs").disableTours(page);
    page.setDefaultTimeout(25000);
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    page.on("dialog", dialog => dialog.type() === "confirm" ? dialog.accept() : dialog.dismiss());
    // Electron native confirm() is outside the renderer dialog event.
    if (desktop) await page.addInitScript(() => { window.confirm = () => true; });
    await page.addInitScript(() => {
      const createAudio = window.Audio;
      window.Audio = function (...args) {
        const audio = new createAudio(...args);
        if (window.testMusic) throw new Error("The background soundtrack created another audio element");
        window.testMusic = audio;
        return audio;
      };
      const NativeContext = window.AudioContext ?? window.webkitAudioContext;
      if (NativeContext) {
        window.AudioContext = class extends NativeContext {
          createGain(...args) {
            const gain = super.createGain(...args);
            (window.testGains ??= []).push(gain);
            return gain;
          }
        };
      }
    });
    await page.goto(home, {waitUntil:"domcontentloaded"});
    await register(page);
    await expectTrack(page, "menu");
    const menuPosition = await page.evaluate(() => testMusic.currentTime);
    await page.locator("#worldSoundSettings").click();
    const settings = page.locator("#game-audio-panel[open]");
    const bgm = settings.locator("input[type=range]").nth(0);
    const sfx = settings.locator("input[type=range]").nth(1);
    await bgm.fill("0");
    assert.equal(await page.evaluate(() => testMusic.paused && testMusic.muted), true);
    await sfx.fill("20");
    await bgm.fill("42");
    await expectTrack(page, "menu");
    await page.waitForFunction(() => testGains[0].gain.value > .419 && testGains[0].gain.value < .421);
    assert.ok(await page.evaluate(() => testMusic.currentTime) >= menuPosition);
    assert.deepEqual(await page.evaluate(() => {
      const {bgmVolume, sfxVolume} = UGProgress.read().settings;
      return [bgmVolume,sfxVolume];
    }), [.42,.20]);
    await settings.getByRole("button", { name:"닫기" }).click();
    await page.locator("#chooseCase001").click();
    await expectTrack(page, "prologue");
    await page.locator("#introToCases").click();
    await expectTrack(page, "menu");
    await page.locator("#chooseCase001").click();
    await expectTrack(page, "prologue");
    await page.locator("#startCase").click();
    await expectTrack(page, "clinical");

    await action(page,1,"tT-05");
    await expectTrack(page, "emergency-1");
    await page.waitForFunction(() => testMusic.currentTime > .3);
    const emergencyPosition = await page.evaluate(() => testMusic.currentTime);
    await action(page,1,"|");
    await expectTrack(page, "emergency-1");
    assert.deepEqual(await checkpoint(page), { episode:1, emergency:true });
    await page.getByRole("button", { name:"임상 추론실" }).click();
    await expectTrack(page, "reasoning");
    const roomPosition = await page.evaluate(() => testMusic.currentTime);
    await page.locator(".cr-room").getByRole("button", {name:"의학참고서"}).click();
    await page.waitForFunction(() => testMusic.paused);
    await page.locator(".ug-reference-dialog[open]").getByRole("button", {name:"닫기"}).click();
    await expectTrack(page, "reasoning");
    assert.ok(await page.evaluate(() => testMusic.currentTime) >= roomPosition);
    await page.keyboard.press("Escape");
    await expectTrack(page, "emergency-1");
    assert.ok(await page.evaluate(() => testMusic.currentTime) >= emergencyPosition);
    await openCase001(page, true);
    await expectTrack(page, "emergency-1");
    assert.deepEqual(await checkpoint(page), { episode:1, emergency:true });
    await action(page,1,"eFLUID eEPI");
    await expectTrack(page, "deterioration");
    assert.deepEqual(await checkpoint(page), { episode:1, emergency:false });
    await action(page,1,"| tT-05");
    await expectTrack(page, "emergency-2");
    await openCase001(page, true);
    await expectTrack(page, "emergency-2");
    assert.deepEqual(await checkpoint(page), { episode:2, emergency:true });
    await action(page,1,"| |");
    await page.getByRole("region", {name:"최종 진료 기록"}).waitFor();
    await expectTrack(page, "death");
    assert.equal(await page.evaluate(() => UGProgress.read().cases["case-001"].lastEnding), "D-shock");

    await openCase001(page);
    await action(page,1,"tT-02 | | | |");
    const diagnostic = page.locator(".ug-diagnostic-dialog[open]");
    await expectTrack(page, "diagnosis");
    await diagnostic.getByRole("button",{name:"닫기",exact:true}).click();
    await expectTrack(page, "deterioration");
    await action(page,1,"|");
    await expectTrack(page, "diagnosis");
    await diagnostic.getByRole("button",{name:"임상 추론실"}).click();
    await expectTrack(page, "reasoning");
    await page.keyboard.press("Escape");
    await expectTrack(page, "diagnosis");
    await signReport(page, "위 천공");
    await expectTrack(page, "survival");
    assert.equal(await page.evaluate(() => UGProgress.read().cases["case-001"].lastEnding), "B");

    for (const { path } of Object.values(tracks).filter(track => track.path)) {
      const payload = await page.evaluate(async path => {
        const response = await fetch("./" + path,{headers:{Range:"bytes=0-99"}});
        return [response.status,response.headers.get("content-type"),(await response.arrayBuffer()).byteLength];
      }, path);
      assert.deepEqual(payload,[206,"audio/mpeg",100],path);
    }

    for (let n = 2; n <= (trial ? 3 : 20); n++) {
      await page.goto(home + "/case" + String(n).padStart(3,"0") + ".html", {waitUntil:"domcontentloaded"});
      await page.evaluate(seedPreviousCase,n);
      await page.waitForFunction(() => !document.getElementById("start").disabled).catch(error => {
        throw new Error("CASE " + n + " did not open", { cause:error });
      });
      await page.locator("#introSoundSettings").click();
      await expectTrack(page, "prologue");
      await settings.getByRole("button", {name:"닫기"}).click();
      await page.locator("#start").click();
      await expectTrack(page, [15,17,20].includes(n) ? "emergency-1" : "clinical");
      await action(page,n,n===8 ? "| | |" : "|");
      const next = await page.evaluate(() => new URL(testMusic.src).pathname);
      assert.ok(clinical.some(name => next.endsWith(tracks[name].path)), "Case " + n + " failed to select clinical music");
    }

    if (!trial) {
      await page.goto(home + "/case007.html", {waitUntil:"domcontentloaded"});
      await page.evaluate(seedPreviousCase, 7);
      const playsBeforeReport = await page.evaluate(() => UGProgress.read().cases["case-007"]?.plays ?? 0);
      await page.locator("#start").click();
      await action(page, 7, "| | | |");
      await expectTrack(page, "emergency-2");
      assert.equal(await page.evaluate(() => UGProgress.read().cases["case-007"]?.plays ?? 0), playsBeforeReport);
      await page.locator("#guess").selectOption("dka");
      await page.locator("#plan").selectOption("continue");
      await page.locator("#submit").click();
      await expectTrack(page, "emergency-2");
      await page.reload({waitUntil:"domcontentloaded"});
      await page.locator("#resumeRun").click();
      await page.locator(".ug-diagnostic-dialog[open]").waitFor();
      await expectTrack(page, "emergency-2");
      await signReport(page, "당뇨병성 케톤산증");
      await expectTrack(page, "death");
      assert.equal(await page.evaluate(() => UGProgress.read().cases["case-007"].lastEnding),"D-untreated");

      await page.goto(home + "/case011.html", {waitUntil:"domcontentloaded"});
      await page.locator("#introSoundSettings").click();
      await expectTrack(page, "prologue");
      await page.locator("#game-audio-panel").getByRole("button",{name:"닫기"}).click();
      await page.locator("#start").click();
      await expectTrack(page, "clinical");
      await action(page,11,"| | | |");
      await expectTrack(page, "emergency-2");
      assert.equal(await page.evaluate(() => UGProgress.read().cases["case-011"]?.lastEnding), undefined);
    }

    // In CASE 003 only the human patient's verdict controls audio, even when the dog survives.
    for (const [route, ending, track] of [
      ["d6 d1 | | | |", "dog", "death"], ["t1 t3 | | | |", "human", "survival"]
    ]) {
      await page.goto(home + "/case003.html", {waitUntil:"domcontentloaded"});
      await page.locator("#start").click();
      await action(page,3,route);
      if (await page.locator(".ug-diagnostic-dialog[open]").count()) await signReport(page,"중증열성혈소판감소증후군");
      await expectTrack(page, track);
      assert.equal(await page.evaluate(() => UGProgress.read().cases["case-003"].lastEnding), ending);
    }
    assert.deepEqual(errors, []);
    console.log(`${desktop ? "Electron" : mobile ? "iPhone 13 WebKit" : "Chromium"}: menu, prologues, volume/mute, emergencies/resume, room/book, normal and emergency reports, and endings passed`);
  } finally {
    await browser.close();
    if (profile) fs.rmSync(profile,{recursive:true,force:true});
  }
}

play().catch(error => { console.error(error); process.exitCode = 1; });
