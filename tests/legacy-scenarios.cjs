// Action notation matches the indices in the baseline scripts. "|" advances a turn.
module.exports = {
  1: [
    { ending: "A", route: "xI-03 tT-02 | tT-08 xLAB-01 | hH-03 xLAB-02 | |" },
    { ending: "D-shock", route: "tT-05 | | | |" },
    { ending: "D", route: "| | | |" },
    { ending: "A2", route: "xI-03 tT-02 | tT-08 | | |" },
    { ending: "B", route: "tT-02 | | | |" },
    { ending: "C", route: "xI-03 tT-08 | | | |" },
    { ending: "D", route: "tT-05 | eEPI eFLUID | | |", achievements: ["emergency-response"] }
  ],
  2: [{ ending: "A", route: "h3 x7 | x8 t2 | t3 t6 | |" }],
  3: [{ ending: "both", route: "t1 d6 d1 d2 h2 | h3 t3 x7 | | |", answers: { humanGuess: "sfts", linkGuess: "distinct" } }],
  4: [{ ending: "A", route: "t0 t5 | h2 h3 x9 | t3 | |", answers: { guess: "co", priority: "oxygen" } }],
  5: [{ ending: "A", route: "t0 t1 | x0 x1 | x3 t2 | |", answers: { guess: "hus" } }],
  6: [{ ending: "A", route: "x0 | t2 | t1 t3 | |", answers: { guess: "compartment" } }],
  7: [
    { ending: "A", route: "x0 t1 | x2 x5 t2 | x6 | |", answers: { guess: "dka", plan: "continue" } },
    { ending: "B-recovery", route: "t2 | t4 | x5 t5 | |", answers: { guess: "dka", plan: "continue" } }
  ],
  9: [{ ending: "A", route: "t0 x3 | t4 h1 h2 | x7 t5 | t6 |", answers: { guess: "met", plan: "follow" } }],
  10: [{ ending: "A", route: "h0 t0 x1 | x2 t1 | x3 t2 | t3 x7 |", answers: { guess: "tls", plan: "follow" } }],
  11: [{ ending: "A", route: "t0 t2 | h2 r0 t7 | t8 t9 x6 | |", answers: { guess: "drug", plan: "follow" } }],
  12: [{ ending: "A", route: "x2 t1 h3 | t2 t3 | t1 t8 t9 h5 | t11 x8 |", answers: { guess: "refeed", plan: "follow" } }],
  13: [{ ending: "A", route: "t0 h2 h3 | x3 t1 | t2 | x10 |", answers: { guess: "mg", plan: "immune" } }],
  14: [{ ending: "A", route: "t0 x2 | x3 h2 h4 | t1 t2 | x10 |", answers: { guess: "rhabdo", plan: "follow" } }],
  15: [{ ending: "A", route: "t0 t1 x1 | t3 t4 x0 | h0 h1 x10 x9 | x15 x16 t7 |", answers: { guess: "vibrio", guessB: "vibrio", plan: "review" } }],
  16: [{ ending: "A", route: "h2 v s5 h9 t0 | x9 x8 | x0 t1 t2 | x11 |", answers: { guess: "mercury", plan: "follow" } }],
  17: [{ ending: "A", route: "t0 t1 h1 | t6 h0 h2 h3 r0 | x7 t7 t8 | t9 |", answers: { guess: "alpha", plan: "follow" } }],
  18: [{ ending: "A", route: "x0 t0 t1 | h3 h4 t3 t4 r1 r2 | t9 x6 r0 | x7 t10 |", answers: { guess: "catamenial", surgery: "repair", plan: "fertility" } }],
  19: [{ ending: "A", route: "t0 x0 x1 | x8 t2 t3 | t4 t5 t6 | f1 s1 x9 t10 |", answers: { guess: "bot", plan: "rehab" } }],
  8: [
    { ending: "A", route: "h1 h2 x2 | x12 t3 | t6 t7 | t8 |", answers: { guess: "ie", plan: "tailor" } },
    { route: "x2 | x0 h1 h2 x12 | x12 x8 | | |", answers: { guess: "pneumonia", plan: "observe" } },
    { ending: "D", route: "| | | |", answers: { guess: "pneumonia", plan: "observe" } }
  ],
  20: [
    { ending: "A", route: "t0 t1 x0 x1 | t2 x2 x3 h0 | x4 x5 t3 t4 | x6 t5 t6 |", answers: { guess: "gt", plan: "curative" } },
    { ending: "F", route: "| |" },
    { ending: "B", route: "t0 t1 x0 | t2 x7 | | |", answers: { guess: "gt", plan: "curative" } },
    { ending: "C", route: "t0 x0 x1 | t1 t2 x2 | | |", answers: { guess: "gt", plan: "curative" } }
  ]
};

const extras = {
  2: [["B", "t2 | | | |"], ["C", "t7 | | | |"]],
  3: [["bothIncomplete", "t1 d6 d1 d2 | t3 x7 | | |"], ["human", "t1 t3 | | | |"], ["dog", "d6 d1 | | | |"]],
  4: [["B", "t0 | | | |"], ["C", "| | t0 | |"]],
  5: [["B", "t0 t1 | | | |"], ["C", "t0 | | | |"]],
  6: [["B", "t2 | x0 | t1 | t3 |"], ["C", "x0 | t2 | t1 t3 | |", { guess: "fracture" }]],
  7: [["B", "x0 t1 | x2 x5 t2 | | |"], ["C", "x0 t1 | x2 x5 t2 | x6 | |", { plan: "stop" }], ["D-alarm", "t2 | | | |"]],
  8: [
    ["B-heart-failure", "| | | t10 |"], ["B-stroke", "t3 | | | t9 x10 |"],
    ["C-stroke", "t3 | | | |"], ["C", "h1 h2 x2 | x12 t3 | t6 t7 | t8 |", { plan: "stop" }],
    ["B", "h1 h2 x2 | x12 t3 | t6 t7 | |"]
  ],
  9: [
    ["B-rescue", "x3 | | t7 t4 | |"], ["B-source", "t0 x3 | t4 | x7 t5 | |"],
    ["B", "x3 t4 | | | |"], ["D", "| | t7 | |"]
  ],
  10: [
    ["B-rescue", "| | t7 | |"], ["B-no-dialysis", "x1 x2 | t1 x3 | t1 t2 | |"],
    ["B", "t0 x1 | x2 t1 | x3 t2 | t3 x7 |"], ["D", "x1 x2 | t1 | t1 | |"]
  ],
  11: [["B", "t0 t2 | | | |"], ["B-crisis", "| | t0 t2 | |"], ["C", "t4 | | | |"]],
  12: [["B", "x2 t1 | | | |"], ["C", "| | t10 | |"]],
  13: [["B", "t0 | | | |"], ["C", "| | t0 | |"], ["D", "| | | t9 |"]],
  14: [["B", "t0 | | t1 | |"], ["B-dialysis", "| | t1 | t3 |"], ["C", "| | | t10 t3 |"]],
  15: [
    ["B", "t0 t1 | t3 t4 | | |"], ["C", "t0 | t1 t3 t4 | | |"],
    ["D", "t0 t1 | t3 | | |"], ["E", "t4 | | | |"]
  ],
  16: [["B", "| | t0 | |"], ["C", "| | | |"], ["F", "t4 | | | |"]],
  17: [
    ["B", "t0 t1 | | | |", { plan: "usual" }], ["C", "t0 t1 | | | |"],
    ["D", "| t0 t1 | | |"], ["E", "t0 | |"]
  ],
  18: [
    ["B", "x0 t0 t1 | | | |", { guess: "primary" }], ["C", "x0 t0 t1 | | | |"],
    ["D", "| t2 t1 |"], ["E", "| t2 |"]
  ],
  19: [["B", "t0 x1 | t2 t3 | t4 t5 | |"], ["C", "t0 | | | |"]]
};

for (const [number, rows] of Object.entries(extras)) {
  const cases = module.exports[number];
  for (const [ending, route, overrides] of rows) {
    cases.push({ ending, route, answers: { ...cases[0].answers, ...overrides } });
  }
}
