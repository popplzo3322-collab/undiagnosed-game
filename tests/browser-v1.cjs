const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");
const { action } = require("./browser.cjs");
const { signReport } = require("./v1-playwright.cjs");
const { minimums } = require("./logic-fixtures.cjs");

const target = process.env.CASE_TARGET ?? "http://127.0.0.1:8867";
const shots = process.env.CASE_SCREENSHOTS;
const saveShot = async (page, name) => { if (shots) await page.screenshot({path:path.join(shots,name)}); };
const pauseCase = page => page.evaluate(() => UGReports.close());
const report = page => page.locator(".ug-diagnostic-dialog[open]");

async function play(page, number, route) {
  for (const token of route.split(/\s+/)) {
    await pauseCase(page);
    await action(page,number,token);
  }
  await pauseCase(page);
}

(async () => {
  if (shots) fs.mkdirSync(shots,{recursive:true});
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH ?? "/usr/bin/chromium",args:["--no-sandbox"]});
  const context = await browser.newContext({viewport:{width:Number(process.env.CASE_WIDTH ?? 1920),height:Number(process.env.CASE_HEIGHT ?? 1080)}});
  try {
    const page = await context.newPage();
    page.on("pageerror", error => console.error("Page error",error));
    await require("./v1-playwright.cjs").disableTours(page);
    await page.goto(target);
    const registration = page.locator(".ug-clinician[open]");
    await registration.waitFor();
    await registration.getByLabel("담당 의료진 성명").fill("윤서 山田");
    await saveShot(page,"v1-01-registration.png");
    await registration.getByRole("button",{name:"의료진 등록"}).click();
    await page.reload();
    assert.equal(await page.locator(".ug-clinician[open]").count(),0);
    await saveShot(page,"v1-02-title.png");
    await page.locator("#chooseCase001").click();
    await page.locator("#startCase").click();
    await page.getByRole("button",{name:"의학참고서",exact:true}).click();
    const book = page.locator(".ug-reference-dialog[open]");
    await book.getByRole("searchbox").fill("혈액");
    assert.ok(await book.locator(".ug-book-index button").count()>0);
    await book.locator(".ug-book-index button").first().click();
    await book.getByRole("button",{name:"책갈피 추가"}).click();
    await saveShot(page,"v1-03-reference.png");
    await page.keyboard.press("Escape");
    await page.getByRole("button",{name:"임상 추론실"}).click();
    const room = page.locator(".cr-room:not([hidden])");
    await room.getByRole("button",{name:"의학참고서"}).click();
    await book.waitFor();
    await book.getByRole("button",{name:"책갈피",exact:true}).click();
    assert.ok(await book.locator(".ug-book-index button").count()>0);
    await page.keyboard.press("Escape");
    await room.waitFor();
    await saveShot(page,"v1-04-room.png");
    await page.keyboard.press("Escape");
    await room.waitFor({state:"hidden"});

    await page.getByRole("button",{name:"진단보고서 작성"}).click();
    await report(page).getByLabel("주진단명").fill("위 천공");
    await report(page).getByLabel("발병 원인").fill("생선 가시");
    await page.keyboard.press("Escape");
    await page.reload();
    await page.locator("#chooseCase001").click();
    await page.locator("#resumeRun").click();
    await page.getByRole("button",{name:"진단보고서 작성"}).click();
    assert.equal(await report(page).getByLabel("주진단명").inputValue(),"위 천공");
    await report(page).getByRole("button",{name:"의학참고서"}).click();
    await book.waitFor();
    await page.keyboard.press("Escape");
    assert.equal(await report(page).getByLabel("발병 원인").inputValue(),"생선 가시");
    await page.keyboard.press("Escape");

    await play(page,1,minimums[1].route);
    await report(page).waitFor();
    assert.equal(await page.locator("#ending").isVisible(),false);
    assert.equal(await page.evaluate(() => UGProgress.read().cases["case-001"]?.lastEnding),undefined);
    await report(page).getByLabel("합병증 및 동반 질환").fill("농양");
    await report(page).locator(".ug-diagnostic-evidence>summary").click();
    await report(page).getByRole("checkbox").first().check();
    await saveShot(page,"v1-05-diagnostic-report.png");
    const signature = report(page).locator("canvas");
    await signature.scrollIntoViewIfNeeded();
    const bounds = await signature.boundingBox();
    await page.mouse.move(bounds.x + 18,bounds.y + 18);
    await page.mouse.down();
    await page.mouse.move(bounds.x + 85,bounds.y + 49,{steps:9});
    await page.mouse.up();
    await saveShot(page,"v1-06-signature.png");
    // The gate is restored with the signature before the legacy ending has fired.
    await page.reload();
    await page.locator("#chooseCase001").click();
    await page.locator("#resumeRun").click();
    await report(page).waitFor();
    await report(page).getByRole("button",{name:"최종 진단 제출"}).click();
    await page.locator(".ug-diagnostic-confirmation[open]").getByRole("button",{name:"최종 진단 제출"}).click();
    const ending = await page.evaluate(() => UGProgress.read().cases["case-001"]);
    assert.equal(ending.plays,1); assert.equal(ending.lastEnding,"A");
    assert.deepEqual(ending.unlockedCases,["case-002"]);
    assert.equal(ending.diagnosticReports.length,1);
    assert.equal(ending.diagnosticReports[0].clinician,"윤서 山田");
    assert.equal(ending.diagnosticReports[0].evaluation[0].fields.primary.status,"exact");
    assert.equal(ending.diagnosticReports[0].evaluation[0].fields.complications.status,"exact");
    assert.equal(ending.diagnosticReports[0].evidence.length,1);
    await page.evaluate(() => document.querySelector("dialog.ug-emr[open]")?.close());
    await page.locator(".ug-diagnostic-review>summary").click();
    await page.locator(".ug-diagnostic-review").scrollIntoViewIfNeeded();
    await saveShot(page,"v1-07-performance.png");
    await page.goto(target + "/progress.html");
    await page.locator("#progress-list>li>details>summary").first().click();
    assert.match(await page.locator("#progress-list").textContent(),/윤서 山田/);
    const progress = await page.evaluate(() => UGProgress.read());
    assert.equal(progress.cases["case-001"].plays,1);

    // The untreated CASE 002 path completes before the optional post-event report.
    await page.goto(target + "/case002.html");
    await page.locator("#start").click();
    await play(page,2,"| | | |");
    assert.equal(await page.evaluate(() => UGProgress.read().cases["case-002"]?.lastEnding),"D-respiratory-failure");
    await page.getByRole("button",{name:"사후 진단보고서"}).click();
    await report(page).getByLabel("주진단명").fill("위 천공을 배제하고 급성 위염으로 진단함");
    await page.reload();
    await page.locator("[data-posthoc]").click();
    assert.equal(await report(page).getByLabel("주진단명").inputValue(),"위 천공을 배제하고 급성 위염으로 진단함");
    await signReport(page);
    const death = await page.evaluate(() => UGProgress.read().cases["case-002"]);
    assert.equal(death.plays,1);
    assert.equal(death.diagnosticReports[0].posthoc,true);
    assert.equal(death.diagnosticReports[0].evaluation[0].fields.primary.status,"deferred");
    assert.equal(death.unlockedCases,undefined);
    await page.reload();
    await page.locator("#start").click();
    await play(page,2,minimums[2].route);
    await signReport(page,"항-NMDA 수용체 뇌염");
    await page.goto(target + "/case003.html");
    await page.locator("#start").click();
    await play(page,3,minimums[3].route);
    for (const [key,value] of Object.entries(minimums[3].answers)) await page.locator("#" + key).selectOption(value);
    await page.locator("#submit").click();
    assert.equal(await report(page).locator("fieldset").count(),2);
    await report(page).getByLabel("주진단명").nth(0).fill("중증열성혈소판감소증후군");
    await report(page).getByLabel("주진단명").nth(1).fill("렙토스피라증");
    await signReport(page);
    const multi = await page.evaluate(() => UGProgress.read().cases["case-003"]);
    assert.equal(multi.lastEnding,"both");
    assert.deepEqual(multi.diagnosticReports[0].evaluation.map(subject => subject.fields.primary.status),["exact","exact"]);
    if (process.env.CASE_TRIAL === "1") {
      assert.equal(multi.unlockedCases,undefined);
      for (let n = 4; n <= 20; n++) {
        const stem = "case" + String(n).padStart(3,"0");
        for (const route of [`/${stem}.html`,`/cases/${stem}.js`]) assert.equal((await page.request.get(target+route)).status(),404);
      }
      assert.equal((await page.request.get(target+"/cases/diagnosis-full.js")).status(),404);
    }
    console.log("V1 registration, reference, report draft/signature resume, two-subject submission, survival unlock and posthoc resume passed");
  } finally {
    await context.close();
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
