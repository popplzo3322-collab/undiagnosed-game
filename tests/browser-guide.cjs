const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { chromium, _electron } = require("playwright");
const { clickLegacy, seedPreviousCase } = require("./legacy-controls.cjs");
const { signReport } = require("./v1-playwright.cjs");

const desktop = process.env.BGM_ELECTRON;
const home = desktop ? "misdiagnosed://game" : process.env.CASE_TARGET ?? "http://127.0.0.1:8894";
const shots = process.env.CASE_SCREENSHOTS;
const sizes=[[1366,768],[1920,1080],[2560,1440],[3440,1440]];
const role = (root,name) => root.getByRole("button",{name,exact:true});
const shot = async (page,name) => {
  if (shots) await page.screenshot({path:path.join(shots,name+".jpg"),quality:91,animations:"disabled"});
};
const play = (page,n,tokens) => page.evaluate("("+clickLegacy.toString()+")("+n+","+JSON.stringify(tokens.split(" "))+")");
const state = page => page.evaluate(() => UGRuns.pack(g));
const board = page => page.evaluate(() => UGRuns.open(UGProgress,"case-001","legacy",1).inspect().data.reasoning);
async function bounds(locator) {
  await locator.waitFor();
  assert(await locator.evaluate(e=>{
    const b=e.getBoundingClientRect();
    return b.x>=0 && b.y>=0 && b.right<=innerWidth+1 && b.bottom<=innerHeight+1;
  }),String(locator));
}
async function register(page) {
  const reg = page.locator(".ug-clinician[open]");
  await reg.getByLabel("담당 의료진 성명").fill("윤지");
  await role(reg,"의료진 등록").click();
}
async function tip(page,id) {
  const dialog = page.locator('.guide-tour[open][data-topic="'+id+'"]');
  await bounds(dialog.locator("section"));
  return dialog;
}
async function dismiss(page,id) {
  const box = await tip(page,id);
  await role(box,"닫기").click();
  await box.waitFor({state:"hidden"});
}
async function addNote(room,text) {
  await role(room,"＋ 새 메모").click();
  await room.getByLabel("메모 내용").fill(text);
  await role(room,"메모 저장").click();
}
async function practice(page) {
  const layer=page.locator(".cr-practice.cr-active");
  const controls=layer.locator(".guide-lesson");
  const next=()=>role(controls,"다음").click();
  const vp=layer.locator(".cr-viewport");
  await layer.waitFor();
  assert.equal(await layer.locator(".cr-inventory-item").count(),2);
  assert.doesNotMatch(await layer.innerText(),/H-0|위 천공|CASE 001|실제 메모/);
  await bounds(controls);
  await next();
  await layer.locator(".cr-inventory-item").first().click();
  await next();
  await role(layer,"상세 보기").click();
  await layer.locator(".cr-editor[open]").getByText(/오전 9시/).waitFor();
  await role(layer.locator(".cr-editor"),"닫기").click();
  await next();
  await addNote(layer,"안내대의 기록과 시각 확인");
  await next();
  async function move(selector) {
    const grip=layer.locator(selector+" .cr-grip");
    const b=await grip.boundingBox();
    const x=b.x+b.width/2, y=b.y+b.height/2;
    await page.mouse.move(x,y); await page.mouse.down();
    await page.mouse.move(x+25,y+60,{steps:8}); await page.mouse.up();
  }
  await move(".cr-card:not(.cr-note)");
  await move(".cr-note");
  await next();
  await role(layer,"연결").first().click();
  await layer.locator(".cr-note h3").click();
  await next();
  await shot(page,"04-practice-links");
  await layer.locator(".cr-marker").first().click();
  await role(layer,"선택 연결 삭제").click();
  assert.equal(await layer.locator(".cr-marker").count(),0);
  await next();
  await vp.hover();
  await page.mouse.wheel(0,-100);
  await page.waitForFunction(()=>document.querySelector(".cr-practice .cr-zoom").textContent!=="100%");
  await page.mouse.wheel(0,100);
  await next();
  const b=await vp.boundingBox();
  await page.mouse.move(b.x+430,b.y+120);
  await page.keyboard.down("Space");await page.mouse.down();
  await page.mouse.move(b.x+270,b.y+100,{steps:6});
  await page.mouse.up();await page.keyboard.up("Space");
  await next();
  await layer.locator(".cr-minimap").click();
  await role(layer,"화면 맞춤").click();await next();
  await role(layer,"자동 정렬").click();
  await role(layer,"실행 취소").click();await next();
  await role(controls,"진료실 복귀").click();
  await layer.waitFor({state:"hidden"});
  console.log("12 practice steps performed");
}

// Each case is a first visit. Only this disposable profile receives fixture unlocks.
async function checkEntrances(page) {
  const errors=[];
  page.setDefaultTimeout(12000);
  page.on("pageerror",e=>errors.push(e.message));
  if (desktop) await page.context().setOffline(true);
  await page.addInitScript(()=>localStorage.removeItem("undiagnosed.guide.v1"));
  for (let n=1;n<=20;n++) {
    const [width,height]=sizes[(n-1)%sizes.length];
    await page.setViewportSize({width,height});
    await page.goto(home+"/"+(n===1 ? "?cases" : "case"+String(n).padStart(3,"0")+".html"));
    if (n===1) {
      await register(page);
      await page.locator("#chooseCase001").click();
    }
    await page.evaluate(seedPreviousCase,n);
    await page.locator(n===1 ? "#startCase" : "#start").click();
    const first=page.locator(".guide-tour[open],.guide-urgent");
    await first.waitFor();
    const before=await state(page);
    const topic=await first.evaluate(e=>e.dataset.topic ?? "urgent");
    assert.equal(topic,[15,17,20].includes(n) ? "urgent" : "start");
    await role(first,"닫기").click();
    await page.locator(".ug-nav .guide-icon").click();
    const manual=page.locator(".guide-manual[open]");
    await bounds(manual);
    assert.equal(await manual.locator("nav button").count(),13);
    await role(manual,"닫기").click();
    assert.deepEqual(await state(page),before);
    assert.deepEqual(errors,[]);
    console.log(n,width,height,topic);
  }
}

async function run(page) {
  page.setDefaultTimeout(12000);
  await page.addInitScript(() => {
    const Audio = window.Audio;
    window.Audio = function (...args) {
      const audio = new Audio(...args);
      window.qaMusic = audio;
      return audio;
    };
  });
  const errors=[];
  page.on("pageerror",err=>errors.push(err.message));
  await page.setViewportSize({width:1366,height:768});
  await page.goto(home+"/?cases");
  await register(page);
  await role(page,"게임 가이드").click();
  const guide=page.locator(".guide-manual[open]");
  assert.equal(await guide.locator("nav button").count(),13);
  for (let i=0;i<13;i++) {
    await guide.locator("nav button").nth(i).click();
    await bounds(guide.locator("article h3"));
    assert.doesNotMatch(await guide.innerText(),/위 천공|혈액배양|H-0|T-0/);
  }
  await guide.locator("nav button").nth(0).click();
  await shot(page,"01-guide");
  await role(guide,"닫기").click();
  await page.locator("#chooseCase001").click();
  await page.locator("#startCase").click();
  const clinic=await tip(page,"start");
  const initial=await state(page);
  await shot(page,"02-first-visit");
  await page.mouse.click(630,470);
  await role(clinic,"다음").click();await role(clinic,"이전").click();
  assert.deepEqual(await state(page),initial);
  await dismiss(page,"start");
  await page.waitForFunction(()=>window.qaMusic?.src.endsWith("track-03.mp3") && !qaMusic.paused && qaMusic.currentTime>0.25);
  const position=await page.evaluate(()=>{
    window.qaStarts=0;
    qaMusic.addEventListener("loadstart",()=>qaStarts++);
    return qaMusic.currentTime;
  });
  for (const [width,height] of sizes) {
    await page.setViewportSize({width,height});
    const help=page.locator(".ug-nav .guide-icon");
    await bounds(help);await help.click();
    await bounds(guide);
    await guide.locator("nav button").nth(5).click();
    await bounds(role(guide,"추론실 연습 시작"));
    if (width===3440) await shot(page,"03-guide-wide");
    await page.keyboard.press("Escape");await guide.waitFor({state:"hidden"});
  }
  await page.setViewportSize({width:1366,height:768});
  assert(await page.evaluate(time=>qaStarts===0 && !qaMusic.paused && qaMusic.currentTime>time,position));
  await play(page,1,"hH-03");
  await dismiss(page,"action");
  await play(page,1,"xI-03");
  await dismiss(page,"result");
  await page.locator("#closeReport").click();
  const clinical=await state(page);
  const enter=()=>page.locator(".cr-entrance").click();
  const live=page.locator(".cr-room:not(.cr-practice)");
  await enter();
  await role(await tip(page,"room"),"추론실 연습 시작").click();
  await practice(page);
  await live.waitFor({state:"hidden"});
  assert.deepEqual(await state(page),clinical);
  assert.deepEqual((await board(page)).reasoningNotes,[]);
  assert(!JSON.stringify(await page.evaluate(()=>UGProgress.read())).includes("안내대"));
  await enter();
  for (const [width,height] of sizes) {
    await page.setViewportSize({width,height});
    await bounds(live.locator(".guide-icon"));
    await live.locator(".guide-icon").click();
    await bounds(guide);
    await role(guide,"닫기").click();
  }
  await page.setViewportSize({width:1366,height:768});
  await live.locator(".cr-inventory-item").first().click();
  await addNote(live,"실제 메모");
  await role(live,"연결").first().click();await live.locator(".cr-note h3").click();
  const saved=await board(page);
  assert.equal(saved.reasoningLinks.length,1);
  await live.locator(".guide-icon").click();
  await role(guide,"추론실 연습 시작").click();
  const demo=page.locator(".cr-practice");
  await addNote(demo,"버리는 메모");
  await page.keyboard.press("Escape");
  await demo.waitFor({state:"hidden"});
  assert.deepEqual(await board(page),saved);
  await role(live,"의학참고서").click();
  await dismiss(page,"book");
  await page.keyboard.press("Escape");
  await role(live,"진료실 복귀").click();
  await page.reload();
  await page.locator("#chooseCase001").click();
  await page.locator("#resumeRun").click();
  assert.deepEqual(await state(page),clinical);
  // Hydration derives the display title, code and note marker from the saved note.
  const normalized = await page.evaluate(data => UGReasoningData.save(UGReasoningData.create(data)),saved);
  assert.deepEqual(await board(page),normalized);
  await enter();
  assert.equal(await live.locator(".cr-note").count(),1);
  await role(live,"진료실 복귀").click();
  await play(page,1,"| tT-02 tT-08 | | |");
  await tip(page,"report");
  await shot(page,"05-report");
  const reportTour=await tip(page,"report");
  await role(reportTour,"다음").click();
  await bounds(page.locator(".ug-diagnostic-dialog canvas"));
  await shot(page,"07-signature");
  await role(reportTour,"이전").click();
  await dismiss(page,"report");
  await signReport(page,"위 천공");
  const assignment=page.locator(".ug-emr[open]");
  await assignment.waitFor();
  await page.keyboard.press("Escape");
  await dismiss(page,"ending");
  const record=await page.evaluate(()=>UGProgress.read().cases["case-001"]);
  assert.equal(record.lastEnding,"A");assert.equal(record.apSpent,7);
  assert.deepEqual(record.unlockedCases,["case-002"]);
  await page.goto(home+"/case002.html");
  await page.locator("#start").click();await play(page,2,"h0");
  assert.equal(await page.locator(".guide-tour[open]").count(),0);
  await page.goto(home+"/?cases");
  await page.locator("#chooseCase001").click();await page.locator("#startCase").click();
  await play(page,1,"tT-05");
  await bounds(page.locator(".guide-urgent"));
  await shot(page,"06-emergency");
  await play(page,1,"| eFLUID eEPI");
  assert(await page.evaluate(()=>g.shockResolved));
  assert.equal(await page.locator(".guide-urgent").count(),0);
  await page.locator(".ug-nav .guide-icon").click();
  await role(guide,"튜토리얼 설정").click();
  const prefs=page.locator(".guide-prefs[open]");
  await role(prefs,"진행 기록 초기화").click();
  await role(prefs,"닫기").click();await role(guide,"닫기").click();
  await enter();
  await role(await tip(page,"room"),"모두 건너뛰기").click();
  await role(live,"진료실 복귀").click();
  await page.reload();
  await role(page.locator("#worldScreen"),"설정").click();
  const settings=page.locator(".ug-clinician[open]");
  assert.equal(await settings.getByRole("checkbox").isChecked(),false);
  await settings.getByRole("checkbox").check();
  await role(settings,"임상 추론실 다시 연습").click();
  await demo.waitFor();await page.keyboard.press("Escape");
  await demo.waitFor({state:"hidden"});
  // Replay after resetting preferences. A pending report must not count as a result.
  await page.goto(home+"/case002.html");
  await page.locator("#resumeRun").click();
  await play(page,2,"x7");
  await dismiss(page,"action");
  assert.equal(await page.evaluate(()=>g.reportList.at(-1).status),"pending");
  assert.equal(await page.locator(".guide-tour[open]").count(),0);
  await play(page,2,"|");
  await dismiss(page,"result");
  assert.equal(await page.evaluate(()=>g.reportList.at(-1).status),"done");
  assert.deepEqual(errors,[]);
  console.log("Guide, controls, preservation, resume, emergency, signed outcome, unlock, reset, skip and replay passed");
}

(async()=>{
  const dir=desktop && fs.mkdtempSync(path.join(require("node:os").tmpdir(),"guide-"));
  const browser=desktop ? await _electron.launch({executablePath:desktop,args:[
    ...(process.platform==="linux"?["--ozone-platform=headless","--disable-gpu"]:[]),"--user-data-dir="+dir
  ]}) : await chromium.launch({executablePath:process.env.CHROMIUM_PATH||"/usr/bin/chromium",args:["--no-sandbox"]});
  try {
    const page=desktop ? await browser.firstWindow() : await browser.newPage();
    try {
      if (process.env.GUIDE_ALL_CASES === "1") await checkEntrances(page);
      else await run(page);
    } catch(e) {await shot(page,"error");throw e;}
  } finally {
    await browser.close();
    if(dir) fs.rmSync(dir,{recursive:true,force:true});
  }
})().catch(error=>{console.error(error);process.exitCode=1;});
