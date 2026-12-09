const { scenarios, minimums, variants, delayedReports } = require("./logic-fixtures.cjs");

const pass = "| | | | |";
const untreatedDka = { id: "D-untreated", title: "멈추지 못한 산증" };
const finalHandoff = { ending: "D", route: "| | | t6 |", ap: 2 };
const newDeaths = {
  2: { id: "D-respiratory-failure", title: "짧아지는 숨" },
  4: { id: "D-hypoxia", title: "멈춘 시계" },
  6: { id: "D-systemic-complications", title: "늦게 도착한 기록" },
  7: { id: "D-arrhythmia", title: "박동 뒤의 정적" },
  9: { id: "D-circulatory-failure", title: "호명에 돌아오지 않은 대답" },
  10: { id: "D-electrolyte-crisis", title: "달력에 남은 날짜" }
};

// These are the only old routes expected to produce a new ID. Keep the old fixtures as the comparison baseline.
const rerouted = {
  2: [[pass, "D"], ["t7 | | | |", "C"], ["| | | x7 | |", "D"]],
  4: [[pass, "D"], ["x0 | | | |", "D-missed-exposure"]],
  6: [[pass, "D"]],
  7: [[pass, "D", untreatedDka], ["t2 | | | |", "D-alarm"]],
  9: [[pass, "C"]],
  10: [[pass, "C"], ["| | | x4 | |", "C"]]
};

const revisedNarrative = {
  1: {
    D: ["끝내 환자는 다시 눈을 뜨지 못했습니다.", "위 천공으로 복막염이 진행했고, 패혈성 쇼크로 여러 장기의 기능이 떨어졌습니다. 환자는 끝내 회복하지 못하고 사망했습니다."],
    "D-shock": ["응급 처치가 이어졌지만 끝내 상태를 회복하지 못했습니다.", "약물 과민반응으로 호흡과 순환이 무너졌습니다. 응급팀의 처치에도 환자는 사망했습니다."]
  },
  3: {
    dog: ["남성은 중증 감염과 전신 상태 악화로 끝내 의식을 회복하지 못합니다.", "남성은 중증 감염으로 쇼크가 진행되어 끝내 의식을 회복하지 못하고 사망합니다."],
    none: ["끝내 그는 다시 눈을 뜨지 못합니다.", "중증 감염으로 인한 쇼크에서 회복하지 못해 남성은 사망합니다."]
  },
  5: {
    D: ["의료진의 집중 치료가 이어졌지만, 아이는 결국 집으로 돌아오지 못했습니다.", "중증 신장 손상으로 인한 합병증으로 집중 치료가 이어졌지만, 아이는 끝내 사망해 집으로 돌아오지 못했습니다."]
  },
  8: {
    D: ["응급 대응이 늦어 환자의 상태는 위중해졌습니다.", "응급 대응이 늦어 호흡과 순환이 악화됐고, 응급팀의 처치에도 환자는 사망했습니다."]
  }
};

const additional = {
  2: [{ ending: "D", route: "t5 | | | |", ap: 2 }, { ending: "C", route: "t7 t5 | | | |", ap: 4 }],
  4: [{ ending: "D", route: "t4 | | | |", ap: 2 }, { ending: "D-missed-exposure", route: "x0 t4 | | | |", ap: 4 }],
  6: [{ ending: "D", route: "t1 | | | |", ap: 2 }],
  7: [
    { ending: "D-alarm", route: "x0 t1 | | t2 | |", ap: 5, text: "환자의 불규칙한 박동이 지속됩니다" },
    { ending: untreatedDka.id, route: "| | t2 | |", ap: 1 },
    { ending: untreatedDka.id, route: "h0 x0 | x2 | | |", ap: 5 },
    { ending: untreatedDka.id, route: "t3 | | | |", ap: 2 },
    { ending: untreatedDka.id, route: "t0 | | | |", ap: 2 },
    finalHandoff,
    { ending: "D", route: "t0 | | t6 | |", ap: 4 },
    { ending: "D", route: "x0 t1 | x5 | | |", ap: 5 }
  ],
  9: [{ ending: "C", route: "| | | x3 t4 |", ap: 4 }],
  10: [
    { ending: "C", route: "x1 t1 | | | |", ap: 4 },
    { ending: "C", route: "| | | t1 |", ap: 2 }
  ]
};

const deaths = {
  1: [{ ending: "D", route: pass, ap: 0 }, { ending: "D-shock", route: "tT-05 | | | |", ap: 2 }],
  2: [{ ending: newDeaths[2].id, route: pass, ap: 0 }],
  3: [{ ending: "none", route: pass, ap: 0 }, { ending: "dog", route: "d6 d1 | | | |", ap: 2 }],
  4: [{ ending: newDeaths[4].id, route: pass, ap: 0 }],
  5: [{ ending: "D", route: pass, ap: 0 }],
  6: [{ ending: newDeaths[6].id, route: pass, ap: 0 }],
  7: [
    { ending: untreatedDka.id, route: pass, ap: 0, answers: { guess: "dka", plan: "continue" } },
    { ending: newDeaths[7].id, route: "t2 | | | |", ap: 1, answers: { guess: "dka", plan: "continue" } }
  ],
  8: [{ ending: "D", route: "| | | |", ap: 0, answers: { guess: "pneumonia", plan: "observe" } }],
  9: [{ ending: newDeaths[9].id, route: pass, ap: 0 }],
  10: [{ ending: newDeaths[10].id, route: pass, ap: 0 }]
};

const survivalMinimums = {
  1: { ending: "B", route: "tT-02 | | | |", ap: 2 },
  2: additional[2][0],
  3: { ending: "human", route: "t1 t3 | | | |", ap: 4 },
  4: additional[4][0],
  5: { ending: "C", route: "t1 | | | |", ap: 1 },
  6: additional[6][0],
  7: finalHandoff,
  8: { ending: "B-heart-failure", route: "| | | t10 |", ap: 2 },
  9: { ending: "C", route: "t5 | | | |", ap: 1 },
  10: { ending: "B-rescue", route: "| | t7 | |", ap: 2 }
};

function currentOutcome(n, row) {
  const change = rerouted[n]?.find(([tokens]) => tokens === row.route.trim());
  if (!change) return row;
  const [, previousEnding, alternateEnding] = change;
  const ending = row.ending ?? row.id;
  if (ending !== undefined && ending !== previousEnding) throw Error("Invalid legacy fixture " + n + " " + row.route);
  const { id, title } = alternateEnding ?? newDeaths[n];
  return { ...row, id, ending: id, previousEnding, text: title };
}

function currentRows(n) {
  const base = scenarios[n].filter(row => row.ending);
  const previous = [minimums[n], ...base.slice(1),
    ...variants.filter(row => row.n === n).map(row => ({ ...row, ending: row.id })),
    ...delayedReports.filter(row => row.n === n)];
  return [...previous.map(row => currentOutcome(n, row)), ...(additional[n] ?? [])];
}

module.exports = { revisedNarrative, currentOutcome, currentRows, deaths, survivalMinimums };
