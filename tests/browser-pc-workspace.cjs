const assert = require("node:assert/strict");
const { existsSync } = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");
const { open, action } = require("./browser.cjs");

const target = process.env.CASE_TARGET ?? "http://127.0.0.1:8894";
const screenshots = process.env.CASE_SCREENSHOTS;
const viewports = [[1366,768],[1920,1080],[2560,1440],[3440,1440]];
const room = page => page.locator(".cr-room");
const button = (page, name) => room(page).getByRole("button", { name, exact:true });
const openRoom = page => page.getByRole("button", { name:"임상 추론실", exact:true }).click();
const closeRoom = async page => {
  await button(page,"진료실 복귀").click();
  await room(page).waitFor({state:"hidden"});
};
const boardState = page => page.evaluate(() => [...document.querySelectorAll(".cr-card")].map(
  node => [node.dataset.cardId, node.offsetLeft, node.offsetTop, node.textContent]));
const clinicalState = page => page.evaluate(() => UGRuns.pack(g));

async function shot(page, name) {
  if (screenshots) await page.screenshot({path:path.join(screenshots,name + ".jpg"),quality:88,animations:"disabled"});
}
async function layout(page, number) {
  const result = await page.evaluate(() => {
    const rect = element => element.getBoundingClientRect();
    const panelSelectors = [".ug-patient",".ug-actions",".pc-emr"];
    const panels = panelSelectors.map(selector => rect(document.querySelector(selector)));
    const required = ["#tabs", ".ug-actions-footer", ".cr-entrance", ".pc-action-tools button:nth-child(2)",
      ".pc-emr-head", ".pc-emr-tabs", "#vitals, .dual-patients, .ug-patient .vitals"];
    const overflowing = required.filter(selector => {
      const element = document.querySelector(selector);
      if (!element) return selector !== required.at(-1);
      const box = rect(element);
      return !box.height || box.bottom > innerHeight || box.right > innerWidth || box.top < 0 || box.left < 0;
    });
    return { fixed:document.body.classList.contains("pc-session"), fit:
      document.scrollingElement.scrollWidth <= innerWidth && document.scrollingElement.scrollHeight <= innerHeight,
      columns:panels.every((panel,i) => i === 0 || panels[i-1].right <= panel.left), overflowing };
  });
  assert.deepEqual(result,{fixed:true,fit:true,columns:true,overflowing:[]},`CASE ${number}`);
}

async function checkLayouts(browser) {
  const first = Number(process.env.CASE_FIRST ?? 1);
  for (let number=first; number<=20; number++) {
    const [width,height] = viewports[(number-1) % viewports.length];
    const context = await browser.newContext({viewport:{width,height}});
    try {
      const {page,errors} = await open(context,target,number);
      await layout(page,number);
      assert.equal(await page.locator(".pc-emr").getByRole("button",{name:"진단보고서 작성"}).isVisible(),true);
      await page.locator(".pc-action-tools").getByRole("button",{name:"의학참고서"}).click();
      await page.locator(".ug-reference-dialog[open]").waitFor();
      await page.keyboard.press("Escape");
      await page.getByRole("tab",{name:"진료 기록",exact:true}).click();
      await page.locator("#journal").waitFor();
      await page.getByRole("tab",{name:"단서·메모",exact:true}).click();
      await page.locator("#memo").waitFor();
      await page.getByRole("tab",{name:"검사·기록",exact:true}).click();
      if (number===1 || number===3 || number===15) {
        const scene = page.locator(".ug-patient img").first();
        if (await scene.count()) await scene.evaluate(img => img.decode());
        await shot(page, "case-" + number + "-" + width + "x" + height);
      }
      if (number===1) {
        for (const [w,h] of viewports.slice(1)) {
          await page.setViewportSize({width:w,height:h});
          await layout(page,1);
          await shot(page,`case-1-${w}x${h}`);
        }
        await page.getByRole("button",{name:"전체 화면",exact:true}).click();
        await page.waitForFunction(() => document.fullscreenElement);
        await layout(page,1);
        await page.getByRole("button",{name:"전체 화면 종료",exact:true}).click();
        await page.waitForFunction(() => !document.fullscreenElement);
      }
      if (number===3) assert.equal(await page.locator(".ug-patient #dogtitle").count(),1);
      if (number===15) {
        assert.equal(await page.locator(".ug-patient .dual-patients .patient-panel").count(),2);
        assert.equal(await page.locator("#patientTabs button").count(),3);
      }
      await openRoom(page);
      await closeRoom(page);
      assert.deepEqual(errors,[]);
      console.log("Fixed clinic CASE",number,width,height);
    } finally { await context.close(); }
  }
}

async function addNote(page,index) {
  await button(page,"＋ 새 메모").click();
  const dialog=page.locator(".cr-editor[open]");
  await dialog.getByLabel("메모 내용").fill("검수 메모 " + (index+1) + " · 확보한 기록과 진료 경과");
  await dialog.getByLabel("메모 색상").selectOption(["blue","green","yellow","pink"][index%4]);
  await dialog.getByRole("button",{name:"메모 저장"}).click();
}

async function checkBoard(browser) {
  const context = await browser.newContext({viewport:{width:1366,height:768},reducedMotion:"reduce"});
  try {
    const {page,errors}=await open(context,target,1);
    const viewport=page.locator(".cr-viewport");
    const art=page.locator(".cr-room-decor");
    const cards=page.locator(".cr-card");
    const items=page.locator(".cr-inventory-item");
    const links=page.locator(".cr-line");
    const camera=() => viewport.evaluate(el => [el.scrollLeft,el.scrollTop,document.querySelector(".cr-zoom").textContent]);
    await openRoom(page);
    assert.equal(await cards.count(),0);
    assert.equal(await items.count(),0);
    const artSize=await art.evaluate(async node => {
      const img=new Image();
      img.src=getComputedStyle(node).backgroundImage.match(/url\("([^"]+)"\)/)[1];
      await img.decode();
      return [img.naturalWidth,img.naturalHeight];
    });
    assert.deepEqual(artSize,[1672,941]);
    await shot(page,"board-empty-1366");
    await closeRoom(page);
    for (const token of ["hH-02","xI-03","|","xLAB-03","tT-02","|","hH-03"]) {
      await page.evaluate(() => UGReports.close());
      await action(page,1,token);
    }
    const original=await clinicalState(page);
    await openRoom(page);
    assert.equal(await cards.count(),0);
    assert.ok(await items.count() >= 4);
    await room(page).getByRole("searchbox").fill("H-02");
    assert.equal(await items.count(),1);
    await items.first().click();
    await items.first().click();
    assert.equal(await cards.count(),1);
    assert.match(await items.first().textContent(),/배치됨/);
    await room(page).getByRole("searchbox").clear();
    await room(page).getByLabel("단서 유형").selectOption("영상검사");
    assert.equal(await items.count(),1);
    await items.first().dragTo(viewport,{targetPosition:{x:555,y:180}});
    assert.equal(await cards.count(),2);
    await room(page).getByLabel("단서 유형").selectOption("전체 유형");
    await items.filter({hasText:"간·신장 기능"}).first().click();
    assert.equal(await cards.count(),3);
    await cards.filter({hasText:"간·신장 기능"}).getByRole("button",{name:"상세 보기"}).click();
    await page.locator("#labmodal:not(.hidden)").waitFor();
    assert.match(await page.locator("#labmodal").textContent(),/AST/);
    await page.keyboard.press("Escape");
    await page.locator("#labmodal:not(.hidden)").waitFor({state:"hidden"});
    await button(page,"격자 스냅").click();
    assert.equal(await button(page,"격자 스냅").getAttribute("aria-pressed"),"false");

    for (let index=0; index<40; index++) {
      await addNote(page,index);
      if (index===7) assert.equal(await cards.count(),11);
      if (index===27) assert.equal(await cards.count(),31);
    }
    assert.equal(await cards.count(),43);
    await addNote(page,40);
    await page.getByText("이 진료에서는 메모를 최대 40개까지 작성할 수 있습니다.").waitFor();
    await page.keyboard.press("Escape");
    await button(page,"자동 정렬").click();
    await button(page,"화면 맞춤").click();

    for (let index=0; index<12; index++) {
      await cards.nth(index).getByRole("button",{name:"연결",exact:true}).click();
      await cards.nth(index+1).getByRole("button",{name:"연결",exact:true}).click();
    }
    assert.equal(await links.count(),12);
    await button(page,"전체 연결 보기").click();
    await button(page,"전체 연결 보기").click();
    const beforeAlign=await boardState(page);
    await cards.first().locator("h3").click({modifiers:["Control"]});
    await cards.nth(2).locator("h3").click({modifiers:["Control"]});
    if (await button(page,"선택 정렬").isDisabled()) {
      await cards.nth(3).locator("h3").click({modifiers:["Control"]});
    }
    await button(page,"선택 정렬").click();
    await button(page,"선택 중심").click();
    await button(page,"실행 취소").click();
    assert.deepEqual(await boardState(page),beforeAlign);

    const box=await viewport.boundingBox();
    const zoomBefore=(await camera())[2];
    await page.mouse.move(box.x+box.width*.47,box.y+box.height*.45);
    await page.mouse.wheel(0,-450);
    await page.waitForFunction(initial => document.querySelector(".cr-zoom").textContent !== initial,zoomBefore);
    await button(page,"축소").click();
    await button(page,"기본 위치").click();
    const minimap=page.locator(".cr-minimap"), map=await minimap.boundingBox();
    await page.mouse.move(map.x+map.width*.40,map.y+map.height*.4);
    await page.mouse.down();
    await page.mouse.move(map.x+map.width*.72,map.y+map.height*.75,{steps:6});
    await page.mouse.up();
    assert.ok((await camera()).slice(0,2).every(value=>value>0));
    await button(page,"화면 맞춤").click();
    const grip=cards.nth(10).locator(".cr-grip");
    const oldLocations=await boardState(page);
    const oldLinkCoordinates=await links.evaluateAll(nodes=>nodes.map(node=>node.getAttribute("points")));
    const point=await grip.boundingBox();
    const surface=await page.locator(".cr-surface").boundingBox();
    await page.mouse.move(point.x+2,point.y+2);
    await page.mouse.down();
    // The auto-arranged cards occupy the first four columns. Drag to a free column.
    await page.mouse.move(surface.x+surface.width*.57,point.y+2,{steps:8});
    await page.mouse.up();
    assert.notDeepEqual(await boardState(page),oldLocations);
    assert.notDeepEqual(await links.evaluateAll(nodes=>nodes.map(node=>node.getAttribute("points"))),oldLinkCoordinates);
    assert.equal(await links.count(),12);
    await button(page,"실행 취소").click();
    assert.deepEqual(await boardState(page),oldLocations);

    await cards.nth(4).click({button:"right"});
    await button(page,"메모 삭제").click();
    assert.equal(await links.count(),10);
    await button(page,"실행 취소").click();
    assert.equal(await links.count(),12);
    await cards.first().click({button:"right"});
    await button(page,"보드에서 제거").click();
    assert.equal(await cards.count(),42);
    assert.ok(await items.filter({hasText:"H-02"}).count());
    assert.equal(await links.count(),11);
    await button(page,"실행 취소").click();
    assert.equal(await links.count(),12);
    await button(page,"자동 정렬").click();
    await shot(page,"board-43-cards-1366");
    await page.setViewportSize({width:1920,height:1080});
    await button(page,"화면 맞춤").click();
    await shot(page,"board-43-cards-1920");
    await button(page,"기본 위치").click();
    await button(page,"확대").click();
    const savedCamera=await camera();
    const savedBoard=await boardState(page);
    await closeRoom(page);
    assert.deepEqual(await clinicalState(page),original);
    await openRoom(page);
    assert.deepEqual(await camera(),savedCamera);
    await closeRoom(page);
    await page.reload();
    await page.locator("#chooseCase001").click();
    await page.locator("#resumeRun").click();
    await openRoom(page);
    assert.deepEqual(await boardState(page),savedBoard);
    assert.deepEqual(await camera(),savedCamera);
    assert.equal(await links.count(),12);
    assert.equal(await button(page,"격자 스냅").getAttribute("aria-pressed"),"false");
    await closeRoom(page);
    const second=await open(context,target,2);
    await openRoom(second.page);
    assert.equal(await second.page.locator(".cr-card").count(),0);
    assert.deepEqual([...errors,...second.errors],[]);
    console.log("Board: 0, 3, 11, 31, 43 cards; 40-note cap; 12 links; drag, filters, zoom, minimap, arrange, undo, reload, isolation");
  } finally { await context.close(); }
}

async function main() {
  const executablePath=process.env.CHROMIUM_PATH || (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined);
  const browser=await chromium.launch({executablePath,args:["--no-sandbox"]});
  try {
    if (!process.argv.includes("--board-only")) await checkLayouts(browser);
    if (!process.argv.includes("--layout-only")) await checkBoard(browser);
  } finally { await browser.close(); }
}

main().catch(error => { console.error(error);process.exitCode=1; });
