const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { chromium, devices, webkit } = require("playwright");
const { seedPreviousCase } = require("./legacy-controls.cjs");
const season = require("../cases/catalog.json").packages.find(pack => pack.id === "season-1");

const target = process.env.CASE_TARGET ?? "http://127.0.0.1:3000";
const screenshots = process.env.CASE_SCREENSHOTS;
const openingFolder = "assets/season-1/noir/opening/";
const sceneFolder = "assets/season-1/noir/scene/";

async function checkPicture(locator, expected) {
  await locator.scrollIntoViewIfNeeded();
  const actual = await locator.evaluate(async image => {
    await image.decode();
    const bounds = image.getBoundingClientRect();
    const style = getComputedStyle(image);
    return {
      source: image.currentSrc,
      dimensions: [image.naturalWidth, image.naturalHeight],
      reserved: image.hasAttribute("width") && image.hasAttribute("height"),
      wholeFrame: bounds.width > 0 && bounds.left >= 0 && bounds.right <= innerWidth + 1 &&
        Math.abs(bounds.width * 9 / 16 - bounds.height) < 1 && style.objectFit === "contain",
      transform: style.transform
    };
  });
  if (expected) assert.equal(actual.source, `${target}/${expected}`);
  assert.deepEqual(actual.dimensions, [960, 540], actual.source);
  assert.ok(actual.reserved && actual.wholeFrame, actual.source);
  assert.equal(actual.transform, "none", actual.source);
}

async function verify(browser, options, platform) {
  const page = await browser.newPage(options);
  const errors = [];
  const assets = new Set();
  page.on("pageerror", error => errors.push(error.message));
  page.on("response", response => {
    if (response.status() >= 400 && response.url().endsWith(".webp")) errors.push(response.url());
  });
  try {
    await page.goto(target + "/?cases");
    for (const entry of season.cases) {
      const thumbnail = page.locator(`.world-case[data-case-id="${entry.id}"] .world-case-image`);
      await checkPicture(thumbnail, entry.thumbnail);
    }

    for (const [index, entry] of season.cases.entries()) {
      const number = index + 1;
      await page.goto(`${target}/${entry.legacyRoute}${number === 1 ? "?case1" : ""}`);
      await page.evaluate(seedPreviousCase, number);
      const intro = page.locator(number === 1 ? "#introScreen" : "#intro");
      const art = intro.locator("figure img");
      assert.equal(await art.count(), 1, entry.id);
      await checkPicture(art, entry.thumbnail);
      const templateSources = await page.locator("template[id$='SceneImages']").evaluate(template =>
        [...template.content.querySelectorAll("img")].map(image => image.getAttribute("src").slice(2)));
      for (const asset of [entry.thumbnail, ...templateSources]) assets.add(asset);

      if (screenshots && number === 2) {
        await page.screenshot({ path: path.join(screenshots, platform + "-case002-prologue.png") });
      }
      await page.locator(number === 1 ? "#startCase" : "#start").click();
      const patient = page.locator(".ug-patient figure img").first();
      await checkPicture(patient);
      if (screenshots && number === 6) {
        await patient.scrollIntoViewIfNeeded();
        await page.locator(".ug-patient").screenshot({ path: path.join(screenshots, platform + "-case006-exam.png") });
      }
      await page.reload();
      await page.locator("#resumeRun").click();
      await checkPicture(patient);
      await page.locator("#reset").click();
      await checkPicture(art, entry.thumbnail);
      assert.equal(await art.count(), 1, entry.id);
    }

    assert.equal([...assets].filter(asset => asset.startsWith(openingFolder)).length, 10);
    assert.equal([...assets].filter(asset => asset.startsWith(sceneFolder)).length, 110);
    const paths = [...assets];
    for (let index = 0; index < paths.length; index += 8) {
      const failed = await page.evaluate(async urls => {
        const images = await Promise.all(urls.map(async src => {
          const image = new Image();
          image.src = src;
          return image.decode().then(() => image.naturalWidth === 960 && image.naturalHeight === 540 ? null : src, () => src);
        }));
        return images.filter(Boolean);
      }, paths.slice(index, index + 8).map(asset => `${target}/${asset}`));
      assert.deepEqual(failed, []);
    }
    assert.deepEqual(errors, []);
    console.log(`${platform}: 10 single-image prologues, matching thumbnails, resume/restart, and ${assets.size} decoded WebP files.`);
  } finally { await page.close(); }
}

(async () => {
  if (screenshots) fs.mkdirSync(screenshots, { recursive: true });
  const { defaultBrowserType, ...iphone } = devices["iPhone 13"];
  const executablePath = process.env.CHROMIUM_PATH || (fs.existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined);
  for (const [type, launch, options] of [
    [chromium, { executablePath, args: ["--no-sandbox"] }, { viewport: { width: 1366, height: 900 } }],
    [webkit, {}, iphone]
  ]) {
    const browser = await type.launch(launch);
    try { await verify(browser, options, type.name()); } finally { await browser.close(); }
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
