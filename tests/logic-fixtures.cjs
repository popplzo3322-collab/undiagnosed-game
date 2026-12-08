const regression = require("./legacy-scenarios.cjs");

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

const costs = [11, 11, 11, 10, 11, 10, 9, 13, 11, 15, 11, 13, 12, 12, 22, 12, 12, 14, 14, 23];
const minimumRoutes = {
    12: "x2 t1 h3 | t2 t3 | t8 t9 h5 | t11 x8 |",
    15: "t0 t1 | t3 t4 x0 | h0 h1 x10 x9 | x15 x16 t7 |",
    19: "t0 x0 x1 | t2 t3 | t4 t5 t6 | f1 x9 t10 |"
  };

const defaultEndings = { 2: "D", 3: "none", 4: "D", 5: "D", 6: "D", 7: "D", 9: "C", 10: "C", 11: "D",
  12: "D", 13: "E", 14: "D", 15: "F", 16: "D", 17: "F", 18: "F", 19: "F" };
const scenarios = Object.fromEntries(Object.entries(regression).map(([n, rows]) =>
  [n, defaultEndings[n] ? [...rows, { route: "| | | | |", ending: defaultEndings[n] }] : rows]));
const minimums = Object.fromEntries(costs.map((ap, index) => {
  const n = index + 1, expected = regression[n][0];
  return [n, { ...expected, ap, route: minimumRoutes[n] ?? expected.route }];
}));
const delayedReports = [[2, "x7"], [3, "x7"], [5, "x4"], [8, "x2"], [10, "x4"], [11, "x2"]]
  .map(([n, study]) => ({ n, study, route: "| | | " + study + " | |", ending: defaultEndings[n] ?? "D" }));

module.exports = { scenarios, minimums, variants, delayedReports };
