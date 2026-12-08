const assert = require("node:assert/strict");
const { existsSync } = require("node:fs");
const { chromium } = require("playwright");
const { open, action, submit } = require("./browser.cjs");
const regression = require("./legacy-scenarios.cjs");

const target = process.env.CASE_TARGET ?? "http://127.0.0.1:3000";

const variants = [
  { n: 1, route: "tT-05 | eEPI | | |", id: "D-shock", text: "치료실의 마지막 경고", achievements: [] },
  { n: 1, route: "tT-05 | eEPI eFLUID | | |", id: "D", text: "응급 상황 대응", achievements: ["emergency-response"] },
  { n: 1, route: "tT-05 | eFLUID eEPI | tT-05 | eEPI |", id: "D-shock", text: "치료실의 마지막 경고", achievements: ["emergency-response"] },
  { n: 3, route: "t1 d6 d1 d2 h2 | h3 t3 x7 | | |", id: "bothIncomplete", text: "질환 관계 오답", answers: { humanGuess: "sfts", linkGuess: "same" } },
  { n: 4, route: "| | t0 t4 | |", id: "C-followup", text: "상태가 나빴던 시간" },
  { n: 4, route: "x0 | | | |", id: "D-missed-exposure", text: "정상처럼 보인 산소포화도" },
  { n: 5, route: "t0 t1 | x0 x1 | x3 t2 | |", id: "B", text: "최종 추리: 오답", answers: { guess: "dehydration" } },
  { n: 7, route: "t2 | t4 | x5 t5 | |", id: "B-recovery", text: "인슐린 치료를 재개했습니다", answers: { guess: "dka", plan: "continue" } },
  { n: 7, route: "t2 | t4 | x5 | |", id: "B-recovery", text: "케톤산증 치료는 아직 끝나지 않아", answers: { guess: "dka", plan: "continue" } },
  { n: 7, route: "t2 | t4 | | |", id: "D-alarm", text: "재검으로 안정 여부를 확인하지 못했습니다", answers: { guess: "dka", plan: "continue" } },
  { n: 7, route: "t2 | | | |", id: "D-alarm", text: "환자의 불규칙한 박동이 지속됩니다", answers: { guess: "dka", plan: "continue" } },
  { n: 9, route: "t0 t1 | | | |", id: "D-support", text: "산소 공급과 지지치료에도 청색증" },
  { n: 9, route: "t0 | | | |", id: "C", text: "적절한 응급 대응이 늦었습니다" },
  { n: 9, route: "t0 t1 | | t7 | |", id: "D", text: "응급 대응으로 호흡과 순환" },
  { n: 15, route: "t0 | t1 t4 | t3 | |", id: "C", text: "진행된 조직 괴사로 사지 일부" },
  { n: 15, route: "t0 | t1 t3 t4 | | |", id: "C", text: "사지 보존", answers: regression[15][0].answers },
  { n: 18, route: "| t2 t1 |", id: "D", text: "응급 감압과 배액으로 위기를 넘겼습니다" },
  { n: 18, route: "x0 t0 t1 | | | |", id: "C", text: "급성 위기는 해결되었지만", answers: regression[18][0].answers },
  { n: 18, route: "x0 t1 | | | |", id: "D", text: "초기 산소화 및 응급 처치 계획", answers: { guess: "catamenial", surgery: "repair", plan: "fertility" } },
  { n: 18, route: "x0 t0 t1 | | | |", id: "C", text: "호르몬 억제 치료는 재발 관리", answers: { guess: "catamenial", surgery: "repair", plan: "gnrh" } }
];

async function play(page, n, route) {
  for (const token of route.split(/\s+/)) {
    if (token === "|") await page.evaluate(() => UGReports.close());
    await action(page, n, token);
  }
}

async function checkVariant(browser, row) {
  const context = await browser.newContext();
  try {
    const { page, errors } = await open(context, target, row.n);
    await play(page, row.n, row.route);
    await submit(page, row.answers);
    assert.match(await page.locator("#ending").textContent(), new RegExp(row.text));
    const id = "case-" + String(row.n).padStart(3, "0");
    const record = await page.evaluate(id => UGProgress.read().cases[id], id);
    assert.equal(record.lastEnding, row.id);
    if (row.achievements) assert.deepEqual(record.achievements, row.achievements);
    await page.reload();
    assert.deepEqual(await page.evaluate(id => UGProgress.read().cases[id], id), record);
    assert.deepEqual(errors, []);
  } finally {
    await context.close();
  }
}

async function checkEarlyAchievement(browser) {
  const context = await browser.newContext();
  try {
    const { page } = await open(context, target, 1);
    await play(page, 1, "tT-05 | eEPI");
    assert.equal(await page.evaluate(() => UGProgress.read().cases["case-001"]), undefined);
    const epi = page.getByRole("button", { name: /에피네프린 근육주사/ });
    assert.equal(await epi.isDisabled(), true);
    const ap = await page.evaluate(() => g.ap);
    await action(page, 1, "eEPI");
    assert.equal(await page.evaluate(() => g.ap), ap);
    await play(page, 1, "eFLUID");
    await page.reload();
    const record = await page.evaluate(() => UGProgress.read().cases["case-001"]);
    assert.deepEqual(record.achievements, ["emergency-response"]);
    assert.equal(record.plays, 0);
    assert.deepEqual(record.endings, []);
  } finally {
    await context.close();
  }
}

async function checkSupportDialogue(browser) {
  const context = await browser.newContext();
  try {
    const { page } = await open(context, target, 9);
    await play(page, 9, "t1 | h11");
    assert.match(await page.locator("#latestDialogue").textContent(), /아직 숨이 답답하고/);
    assert.doesNotMatch(await page.locator("#latestDialogue").textContent(), /산소를 받고/);
  } finally {
    await context.close();
  }
}

async function checkCollectionTime(browser) {
  for (const [route, label] of [["x8 t0 | t2 | |", "항독소 투여 전 혈청"], ["t2 x8 | t0 | |", "투여 전 혈청 · 처치에 포함"]]) {
    const context = await browser.newContext();
    try {
      const { page } = await open(context, target, 19);
      await play(page, 19, route);
      const report = await page.evaluate(() => g.labs.find(report => report.key === "toxin"));
      assert.equal(report.sample, label);
      assert.equal(report.taken, 1);
      assert.equal(report.status, "done");
      assert.match(report.note, /투여 전 확보한 혈청/);
    } finally {
      await context.close();
    }
  }
}

async function checkFinalReports(browser) {
  for (const [n, study] of [[2, "x7"], [3, "x7"], [5, "x4"], [8, "x2"], [10, "x4"], [11, "x2"]]) {
    const context = await browser.newContext();
    try {
      const { page } = await open(context, target, n);
      await play(page, n, "| | | " + study + " |");
      const autoFinal = n === 11;
      assert.equal(await page.evaluate(() => g.ended), autoFinal);
      if (!autoFinal) await play(page, n, "|");
      assert.equal(await page.evaluate(() => g.ended), true);
    } finally {
      await context.close();
    }
  }
}

async function checkMinimums(browser) {
  const costs = [11, 11, 11, 10, 11, 10, 9, 13, 11, 15, 11, 13, 12, 12, 22, 12, 12, 14, 14, 23];
  const minimumRoutes = {
    12: "x2 t1 h3 | t2 t3 | t8 t9 h5 | t11 x8 |",
    15: "t0 t1 | t3 t4 x0 | h0 h1 x10 x9 | x15 x16 t7 |",
    19: "t0 x0 x1 | t2 t3 | t4 t5 t6 | f1 x9 t10 |"
  };
  for (const [index, ap] of costs.entries()) {
    const n = index + 1;
    const context = await browser.newContext();
    try {
      const { page, errors } = await open(context, target, n);
      const expected = regression[n][0];
      await play(page, n, minimumRoutes[n] ?? expected.route);
      await submit(page, expected.answers);
      const id = "case-" + String(n).padStart(3, "0");
      const record = await page.evaluate(id => UGProgress.read().cases[id], id);
      assert.equal(record.lastEnding, expected.ending, "Optimal ending for Case " + n);
      assert.equal(record.apSpent, ap, "Minimum AP witness for Case " + n);
      assert.deepEqual(errors, []);
    } finally {
      await context.close();
    }
  }
  console.log("Minimum AP witnesses passed for all 20 cases");
}

async function main() {
  const executablePath = process.env.CHROMIUM_PATH || (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined);
  const browser = await chromium.launch({ executablePath, args: ["--no-sandbox"] });
  try {
    for (const row of variants) {
      await checkVariant(browser, row);
      console.log("Case", row.n, row.id);
    }
    await checkEarlyAchievement(browser);
    await checkCollectionTime(browser);
    await checkSupportDialogue(browser);
    await checkFinalReports(browser);
    await checkMinimums(browser);
  } finally {
    await browser.close();
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
