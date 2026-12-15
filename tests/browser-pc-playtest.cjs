const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const { open,action } = require("./browser.cjs");

const host = process.env.CASE_TARGET ?? "http://127.0.0.1:8894";

async function play(page, number, route) {
  for (const token of route.split(" ")) {
    await page.evaluate(() => UGReports.close());
    await action(page,number,token);
  }
  await page.evaluate(() => UGReports.close());
}

async function check(browser, number, operation) {
  const context = await browser.newContext({viewport:{width:1366,height:768}});
  try {
    const {page,errors}=await open(context,host,number);
    await operation(page);
    assert.deepEqual(errors,[]);
  } finally {await context.close();}
}

async function main() {
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH ?? "/usr/bin/chromium",args:["--no-sandbox"]});
  try {
    for (const [route,ending,grade,ap] of [
      ["xI-03 tT-02 | tT-08 | | |","A","B",6],
      ["tT-02 xI-03 | tT-08 | | |","A","B",6],
      ["xI-03 tT-02 | | tT-08 | |","A2","A",6],
      ["xI-03 tT-08 | | | |","C","B",4],
      ["tT-02 | | | |","B","C",2],
      ["xI-03 tT-02 | tT-08 xLAB-01 | hH-03 xLAB-02 | |","A","S",11]
    ]) await check(browser,1,async page => {
      await play(page,1,route);
      const record=await page.evaluate(()=>UGProgress.read().cases["case-001"]);
      assert.equal(record.lastEnding,ending);
      assert.equal(record.apSpent,ap);
      assert.equal(record.lastAssessment.grade,grade);
      assert.equal(record.achievements.length,ap===11 ? 5 : 0);
      assert.match(await page.locator("#ending .brand").textContent(),new RegExp(`ENDING ${ending}$`));
    });
    await check(browser,4,async page=>{
      await play(page,4,"x0 x9 | t0 x9");
      const replay=await page.evaluate(()=>UGRuns.pack(g));
      await play(page,4,"x9"); // no same-turn duplicate or extra AP spend
      assert.deepEqual(await page.evaluate(()=>UGRuns.pack(g)),replay);
      await play(page,4,"| x0");
      const reports=await page.evaluate(()=>g.reports.map(report=>[report.type,report.turn,report.oxygen,report.rows]));
      assert.deepEqual(reports.map(row=>row.slice(0,3)),[["abga",1,false],["co",1,false],["co",2,true],["abga",3,true]]);
      const value=(report,name)=>Number.parseFloat(report[3].find(row=>row[0].includes(name))[1]);
      assert.ok(value(reports[2],"COHb")<value(reports[1],"COHb"));
      assert.ok(value(reports[3],"PaO₂")>value(reports[0],"PaO₂"));
      await page.locator("#reports button").first().click();
      const prior=await page.locator("#labmodal").textContent();
      await page.keyboard.press("Escape");
      await page.getByRole("button",{name:"임상 추론실",exact:true}).click();
      await page.locator(".cr-room").getByLabel("단서 유형").selectOption("검사");
      const entries=page.locator(".cr-inventory-item");
      assert.equal(await entries.count(),4);
      assert.match(await entries.first().textContent(),/1턴/);
      await entries.first().click();
      await page.locator(".cr-card").getByRole("button",{name:"상세 보기"}).click();
      assert.equal(await page.locator("#labmodal").textContent(),prior);
    });
    for (const [route,stable] of [["t0 t1 | | x1",false],["t0 t1 | t3 | x1",true]]) {
      await check(browser,5,async page=>{
        await play(page,5,route);
        const report=await page.evaluate(()=>g.labs[0]);
        assert.equal(report.taken,3);
        assert.match(await page.locator(".ug-patient").textContent(),stable ? /조금씩 안정되는 상태/ : /달라진 혈압과 소변량/);
        assert.ok(report.rows.some(row=>row[1].includes(stable ? "1.6" : "2.4")));
      });
    }
    console.log("CASE 001: 6 outlook paths and retained 11 AP full workup; CASE 004: paired reports; CASE 005: intervention vs monitoring");
  } finally {await browser.close();}
}

main().catch(error=>{console.error(error);process.exitCode=1;});
