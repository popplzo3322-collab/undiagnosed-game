const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");
const { isolateLegacyRules } = require("./v1-playwright.cjs");
const { open, action, submit } = require("./browser.cjs");
const { minimums } = require("./logic-fixtures.cjs");

const host = process.env.CASE_TARGET ?? "http://127.0.0.1:3000";
const size = process.env.CASE_SCREENSHOTS;
const sizes = [{ width: 1920, height: 1080 }, { width: 2560, height: 1440 }, { width: 1366, height: 768 }];
const gameState = page => page.evaluate(() => JSON.stringify(g, (_, value) => value instanceof Set ? [...value] : value));
const room = page => page.locator(".cr-room");
const openRoom = page => page.getByRole("button", { name: "임상 추론실" }).click();
const closeRoom = async page => {
  await page.keyboard.press("Escape");
  await room(page).waitFor({ state: "hidden" });
};
const review = page => page.getByRole("region", { name: "최종 진료 평가보고서" });

async function perform(page, number, token) {
  await page.evaluate(() => UGReports.close());
  await action(page, number, token);
}

async function addNote(page, text, color = "yellow") {
  await room(page).getByRole("button", { name: /새 메모/ }).click();
  const editor = page.locator(".cr-editor");
  await editor.getByRole("textbox", { name: "메모 내용" }).fill(text);
  await editor.getByLabel("메모 색상").selectOption(color);
  await editor.getByRole("button", { name: "메모 저장" }).click();
}

async function checkCase(browser, number) {
  const context = await browser.newContext({ viewport: sizes[(number - 1) % sizes.length] });
  try {
    let { page, errors } = await open(context,host,number);
    const issues = [];
    page.on("console", item => { if (item.type() === "error" && !item.location().url.endsWith("/favicon.ico")) issues.push(item.location().url + " " + item.text()); });
    const before = await gameState(page);
    await openRoom(page);
    const art = await room(page).locator(".cr-room-decor").evaluate(async decor => {
      const css = getComputedStyle(decor);
      const url = css.backgroundImage.match(/url\("([^"]+)"\)/)?.[1];
      if (!url) return null;
      const image = new Image();
      image.src = url;
      await image.decode();
      const area = decor.parentElement.querySelector(".cr-viewport").getBoundingClientRect();
      return { path: new URL(url).pathname, width: image.naturalWidth, height: image.naturalHeight,
        sizing: css.backgroundSize, boardLeft: area.left, boardRight: area.right };
    });
    assert.deepEqual([art?.path, art?.width, art?.height, art?.sizing],
      ["/assets/shared/clinical-reasoning/room-background.png", 1672, 941, "contain"]);
    const viewportWidth = page.viewportSize().width;
    assert.ok(art.boardLeft > viewportWidth * .1 && art.boardLeft < viewportWidth * .3 && art.boardRight > viewportWidth * .9);
    assert.equal(await room(page).locator(".cr-card").count(), 0);
    assert.equal(await page.evaluate(() => document.querySelector("main").inert), true);
    assert.equal(await gameState(page), before);
    await addNote(page, "초기 소견을 확인하자.", "blue");
    await closeRoom(page);
    assert.equal(await gameState(page), before);

    if (number === 1) {
      await perform(page, number, "hH-02");
      await openRoom(page);
      assert.equal(await room(page).locator(".cr-card:not(.cr-note)").count(), 0);
      await room(page).getByRole("button", { name: /H-02/ }).click();
      const evidence = room(page).locator(".cr-card:not(.cr-note)");
      const note = room(page).locator(".cr-note");
      await evidence.getByRole("button", { name: "상세 보기" }).click();
      await page.locator(".cr-editor[open]").waitFor();
      assert.match(await page.locator(".cr-editor").textContent(), /H-02/);
      await page.keyboard.press("Escape");
      await page.locator(".cr-editor[open]").waitFor({ state: "hidden" });
      assert.equal(await room(page).isVisible(), true);
      await evidence.getByRole("button", { name: "연결", exact: true }).click();
      await note.getByRole("button", { name: "연결", exact: true }).click();
      assert.equal(await room(page).locator(".cr-line").count(), 1);
      const grip = note.locator(".cr-grip");
      const point = await grip.boundingBox();
      const start = await note.evaluate(item => [item.style.left,item.style.top]);
      await page.mouse.move(point.x+7,point.y+6);
      await page.mouse.down();
      await page.mouse.move(point.x+285,point.y+270,{ steps: 8 });
      await page.mouse.up();
      assert.notDeepEqual(await note.evaluate(item => [item.style.left,item.style.top]), start);
      await note.click({ button: "right" });
      await room(page).getByRole("button",{ name: "메모 수정 및 색상 변경" }).click();
      await page.locator(".cr-editor textarea").fill("식사 후 통증과 발현 시점을 비교한다.");
      await page.locator(".cr-editor select").selectOption("green");
      await page.locator(".cr-editor").getByRole("button", { name:"메모 저장" }).click();
      assert.equal(await room(page).locator(".cr-line").count(), 1);
      await note.click({ button: "right" });
      await room(page).getByRole("button",{ name: "메모 삭제" }).click();
      assert.equal(await room(page).locator(".cr-line").count(), 0);
      await page.keyboard.press("Control+z");
      assert.equal(await room(page).locator(".cr-line").count(), 1);
      await page.keyboard.press("Control+y");
      assert.equal(await room(page).locator(".cr-line").count(), 0);
      await page.keyboard.press("Control+z");
      await room(page).getByRole("button", { name:"확대",exact:true }).click();
      const viewport = room(page).locator(".cr-viewport"), bounds = await viewport.boundingBox();
      await page.mouse.move(bounds.x + bounds.width *.55,bounds.y + bounds.height*.65);
      await page.mouse.down({button:"middle"});
      await page.mouse.move(bounds.x+bounds.width*.48,bounds.y+bounds.height*.52,{steps:4});
      await page.mouse.up({button:"middle"});
      const middlePan = await viewport.evaluate(el => [el.scrollLeft,el.scrollTop]);
      await page.keyboard.down("Space");
      await page.mouse.move(bounds.x + bounds.width * .5,bounds.y + bounds.height * .65);
      await page.mouse.down();
      await page.mouse.move(bounds.x + bounds.width * .45,bounds.y + bounds.height * .6,{steps:4});
      await page.mouse.up();
      await page.keyboard.up("Space");
      const camera = await viewport.evaluate(el => [el.scrollLeft,el.scrollTop]);
      assert.ok(camera[0] > middlePan[0] && camera[1] > middlePan[1]);
      assert.ok(camera.some(value => value > 0));
      await closeRoom(page);
      await page.reload();
      await page.locator("#chooseCase001").click();
      await page.locator("#resumeRun").click();
      await openRoom(page);
      assert.deepEqual(await viewport.evaluate(el => [el.scrollLeft,el.scrollTop]),camera);
      assert.equal(await room(page).locator(".cr-note.cr-green").count(), 1);
      assert.equal(await room(page).locator(".cr-line").count(), 1);
      await room(page).getByRole("button",{name:"자동 정렬"}).click();
      assert.equal(await room(page).locator(".cr-line").count(), 1);
      if (size) await page.screenshot({ path: path.join(size,"clinical-reasoning-1920.png"), animations:"disabled" });
      await closeRoom(page);
      // Reset to the original route and verify that clinical and board state start fresh.
      await page.locator("#reset").click();
      page.once("dialog", dialog => dialog.accept());
      await page.locator("#startCase").click();
      await openRoom(page);
      assert.equal(await room(page).locator(".cr-card").count(), 0);
      await closeRoom(page);
    }
    if (number === 2) {
      await perform(page, number, "x7");
      await page.evaluate(() => UGReports.close());
      await openRoom(page);
      assert.equal(await room(page).locator("[data-card-id^=report]").count(), 0);
      await closeRoom(page);
      await perform(page, number, "|");
      await openRoom(page);
      await room(page).getByRole("button", { name: /항체/ }).click();
      const result = room(page).locator("[data-card-id^=report]");
      assert.equal(await result.count(), 1);
      assert.match(await result.textContent(), /2턴/);
      await result.getByRole("button", { name: "상세 보기" }).click();
      await page.locator("#labmodal:not(.hidden)").waitFor();
      await page.keyboard.press("Escape");
      await page.locator("#labmodal:not(.hidden)").waitFor({ state: "hidden" });
      assert.equal(await room(page).isVisible(), true);
      if (size) await page.screenshot({ path: path.join(size,"clinical-reasoning-2560.png"), animations:"disabled" });
      await closeRoom(page);
      await page.locator("#reset").click();
      page.once("dialog", dialog => dialog.accept());
      await page.locator("#start").click();
    }
    if (number === 3 && size) {
      await openRoom(page);
      await page.screenshot({ path: path.join(size,"clinical-reasoning-1366.png"), animations:"disabled" });
      await closeRoom(page);
    }
    for (const token of minimums[number].route.split(/\s+/)) await perform(page,number,token);
    await page.evaluate(() => UGReports.close());
    await submit(page,minimums[number].answers);
    await review(page).waitFor();
    assert.match(await review(page).textContent(), /진료 평가/);
    const id = "case-" + String(number).padStart(3,"0");
    const saved = await page.evaluate(id => UGProgress.read().cases[id], id);
    assert.equal(saved.lastEnding, minimums[number].ending);
    if (minimums[number].ap !== undefined) assert.equal(saved.apSpent, minimums[number].ap);
    assert.equal(saved.bestAssessment.grade, "S");
    await page.evaluate(() => document.querySelector("dialog.ug-emr[open]")?.close());
    await review(page).getByRole("button", { name:"최종 화이트보드 보기" }).click();
    assert.match(await room(page).textContent(), /읽기 전용/);
    assert.equal(await room(page).getByRole("button", { name: /새 메모/ }).count(), 0);
    await closeRoom(page);
    if (size && number === 1) {
      await review(page).scrollIntoViewIfNeeded();
      await page.screenshot({ path: path.join(size,"clinical-final-review.png") });
    }
    assert.deepEqual(errors, []);
    assert.deepEqual(issues, []);
    console.log("CASE", id.slice(-3), "room · AP/turn unchanged · assessment · minimum route");
  } finally { await context.close(); }
}

async function checkTrialSequence(browser) {
  const context = await browser.newContext({viewport:sizes[2]});
  const page = await context.newPage();
  await isolateLegacyRules(page);
  try {
    await page.goto(host + "/");
    const logo = page.getByRole("img", { name: "UNDIAGNOSED · 미확진" });
    await logo.evaluate(img => img.decode());
    assert.deepEqual(await logo.evaluate(img => [img.naturalWidth, img.naturalHeight]), [2172, 724]);
    if (size) await page.screenshot({ path: path.join(size,"undiagnosed-title-1366.png"), animations:"disabled" });
    await page.goto(host + "/?cases");
    const choice = number => page.locator(`.world-case[data-case-id="case-00${number}"]`);
    await choice(1).waitFor();
    assert.equal(await choice(2).isDisabled(), true);
    assert.equal(await choice(3).isDisabled(), true);
    for (let number = 1; number <= 3; number++) {
      await choice(number).click();
      await page.locator(number === 1 ? "#startCase" : "#start").click();
      await openRoom(page);
      await addNote(page, "체험판 진료 가설");
      await closeRoom(page);
      const fixture = minimums[number];
      for (const token of fixture.route.split(/\s+/)) await perform(page, number, token);
      await page.evaluate(() => UGReports.close());
      await submit(page, fixture.answers);
      await review(page).waitFor();
      if (number < 3) {
        await page.getByRole("dialog", { name:"신규 환자 배정 알림" }).waitFor();
      } else {
        assert.equal(await page.locator("dialog.ug-emr[open]").count(), 0);
      }
      await page.goto(host + "/?cases");
      if (number < 3) assert.equal(await choice(number + 1).isDisabled(), false);
    }
    for (let n = 4; n <= 20; n++) {
      const route = "/case" + String(n).padStart(3, "0");
      for (const file of [route, route + ".html", "/cases" + route + ".js"]) {
        assert.equal((await page.request.get(host + file)).status(),404,file);
      }
    }
    assert.equal((await page.request.get(host + "/engine/clinical-review-full.js")).status(),404);
    console.log("Trial 001 → 002 → 003 unlocked by play; CASE 004–020 unavailable");
  } finally { await context.close(); }
}

(async () => {
  if (size) fs.mkdirSync(size,{ recursive:true });
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH ?? "/usr/bin/chromium", args:["--no-sandbox"] });
  try {
    const cases = process.argv.length > 2 ? process.argv.slice(2).map(Number) : Object.keys(minimums).map(Number);
    for (const number of cases) await checkCase(browser, number);
    if (process.env.CASE_TRIAL === "1") await checkTrialSequence(browser);
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
