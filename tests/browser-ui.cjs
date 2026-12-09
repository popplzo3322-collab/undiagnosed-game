const assert = require("node:assert/strict");
const { existsSync } = require("node:fs");
const { chromium, devices } = require("playwright");
const { seedPreviousCase } = require("./legacy-controls.cjs");

const base = process.env.CASE_TARGET ?? "http://127.0.0.1:3000";
const address = page => new URL(page, base).href;
const filename = n => n === 1 ? "/" : "/case" + String(n).padStart(3, "0") + ".html";

async function checkWidth(page, label) {
  const dimensions = await page.evaluate(() => ({
    width: document.documentElement.clientWidth,
    content: document.documentElement.scrollWidth
  }));
  assert.ok(dimensions.content <= dimensions.width + 1,
    label + " page width " + dimensions.content + " > " + dimensions.width);
}

async function legacyPage(browser, n, viewport, mobile) {
  const context = await browser.newContext(mobile ? { ...devices["Pixel 7"], viewport } : { viewport });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  try {
    await page.goto(address(filename(n)));
    await page.evaluate(seedPreviousCase, n);
    if (n === 1) {
      await page.locator("#chooseCase001").click();
      await page.locator("#startCase").click();
    } else {
      await page.locator("#start").click();
    }
    await checkWidth(page, "Case " + n);
    if (n >= 16) {
      await page.evaluate(() => {
        const log = UGSFX.log;
        window.testCueEvents = [];
        UGSFX.log = (...args) => { window.testCueEvents.push(args[0]); log(...args); };
      });
    }
    const tab = page.locator("#tabs button").filter({ hasText: /검사/ }).first();
    assert.ok(await tab.isVisible(), "Tests tab " + n);
    await tab.click();
    const action = page.locator("#actions button:not(:disabled)").first();
    await action.click();
    if (n >= 16) {
      assert.ok(await page.evaluate(() => window.testCueEvents.some(title => /^검사/.test(title))),
        "V2 case cues " + n);
    }
    const box = page.locator("#labmodal");
    if (!await box.isVisible()) {
      await page.locator("#reports button, #ug-report-list button").first().click();
    }
    assert.ok(await box.isVisible(), "Test report " + n);
    const panel = await box.locator(".ug-report-panel").boundingBox();
    assert.ok(panel.x >= 0 && panel.x + panel.width <= viewport.width + 1, "Report panel " + n);
    assert.ok(panel.height <= viewport.height + 1, "Report height " + n);
    await page.keyboard.press("Escape");
    assert.equal(await box.isVisible(), false, "Dismiss report " + n);
    await page.locator('#ugSoundToggle + button').click();
    const settings = page.locator("#game-audio-panel");
    assert.ok(await settings.isVisible(), "Audio settings " + n);
    await settings.getByRole("button", { name: "닫기" }).click();
    await checkWidth(page, "Case " + n + " after report");
    assert.deepEqual(errors, []);
  } finally {
    await context.close();
  }
}

async function demo(browser) {
  const context = await browser.newContext({ ...devices["Pixel 7"], viewport: { width: 360, height: 800 } });
  const page = await context.newPage();
  const errors = [];
  const music = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("response", response => { if (response.ok() && response.url().endsWith("waiting-room.ogg")) music.push(response.url()); });
  try {
    await page.goto(address("/"));
    await page.getByRole("link", { name: /짧은 휴식/ }).click();
    await page.getByRole("heading", { name: "짧은 휴식" }).waitFor();
    await checkWidth(page, "Declarative case");
    await page.getByRole("button", { name: "처치", exact: true }).click();
    assert.equal(await page.locator('#actions [data-action-id="rest"]').count(), 0);
    await page.getByRole("button", { name: "음향", exact: true }).click();
    const dialog = page.locator("#game-audio-panel");
    await dialog.getByRole("combobox", { name: "언어", exact: true }).selectOption("en");
    await page.getByRole("heading", { name: "A Short Break" }).waitFor();
    await page.getByRole("button", { name: "Audio", exact: true }).click();
    const setRange = async (label, value) => dialog.getByLabel(label, { exact: true }).evaluate((input, v) => {
      input.value = v;
      input.dispatchEvent(new Event("input", { bubbles: true }));
    }, value);
    await setRange("Music", "25");
    await setRange("Sound effects", "40");
    await dialog.getByRole("button", { name: "Close" }).click();
    await page.getByRole("button", { name: "Interview", exact: true }).click();
    await page.locator('#actions [data-action-id="ask"]').click();
    await page.getByRole("button", { name: "Treat", exact: true }).click();
    await page.locator('#actions [data-action-id="rest"]').click();
    await page.getByRole("button", { name: "Test", exact: true }).click();
    await page.locator('#actions [data-action-id="pulse"]').click();
    const next = () => page.getByRole("button", { name: "Next turn →", exact: true }).click();
    await next();
    await page.locator('#actions [data-action-id="panel"]').click();
    await page.getByRole("button", { name: /Pending.*Request the observation report/ }).click();
    assert.equal(await page.getByText("No warning signs recorded", { exact: true }).count(), 0);
    await page.getByRole("button", { name: "Close", exact: true }).click();
    await page.reload();
    await page.getByRole("heading", { name: "A Short Break" }).waitFor();
    await page.locator("#resumeRun").click();
    assert.equal(await page.locator("#ap").textContent(), "2 AP");
    assert.equal(await page.locator("#turn").textContent(), "2 / 4");
    await next();
    await page.getByRole("button", { name: /Request the observation report.*Turn 2/ }).click();
    await page.getByText("No warning signs recorded", { exact: true }).waitFor();
    await page.getByRole("button", { name: "Close", exact: true }).click();
    await next();
    await next();
    await page.getByRole("combobox", { name: "Assessment", exact: true }).selectOption("exertion");
    await page.getByRole("button", { name: "Submit", exact: true }).click();
    await page.getByRole("heading", { name: "It's Okay to Take a Break" }).waitFor();
    await page.getByText("Read the full record", { exact: true }).waitFor();
    await checkWidth(page, "Declarative ending");
    let saved = await page.evaluate(() => UGProgress.read());
    assert.equal(saved.runs["example-water-break"], undefined);
    assert.equal(saved.cases["example-water-break"].clears, 1);
    assert.deepEqual(saved.settings, { language: "en", bgmVolume: 0.25, sfxVolume: 0.4, sfxEnabled: true });
    await page.getByRole("link", { name: "Play history" }).click();
    await page.locator("summary").filter({ hasText: "A Short Break" }).click();
    await page.getByText("It's Okay to Take a Break", { exact: true }).waitFor();
    await page.getByText("Read the full record", { exact: true }).waitFor();
    await page.getByRole("link", { name: "A Short Break" }).click();
    await page.getByRole("heading", { name: "A Short Break" }).waitFor();
    await page.getByRole("button", { name: "Restart", exact: true }).click();
    assert.equal(await page.locator("#ap").textContent(), "4 AP");
    saved = await page.evaluate(() => UGProgress.read());
    assert.equal(saved.cases["example-water-break"].clears, 1);
    assert.ok(music.length > 0, "Example BGM loaded from its package");
    assert.deepEqual(errors, []);
  } finally {
    await context.close();
  }
}

async function main() {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined), args: ["--no-sandbox"] });
  try {
    if (!process.argv.includes("--legacy-only")) {
      await demo(browser);
      console.log("Declarative case passed · gating, report delay, resume, localization, audio and progress");
    }
    if (process.argv.includes("--demo-only")) return;
    for (let n = 1; n <= 20; n++) {
      await legacyPage(browser, n, { width: 360, height: 800 }, true);
      console.log("Mobile Case", n);
    }
    for (const n of [1, 8, 15, 16, 20]) {
      await legacyPage(browser, n, { width: 1440, height: 900 }, false);
      console.log("Desktop Case", n);
    }
  } finally {
    await browser.close();
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
