// Approved dialogue and physiology edits relative to the PC playtest baseline.
const dialogue = {
  "8": [
    [
      "기존 판막질환과 최근 입원·시술 이력을 확보했습니다. 혈액배양 양성 중간 보고가 도착하면 영상검사 연계 의뢰를 검토할 수 있습니다.",
      "기존 판막질환과 최근 입원 및 시술 이력을 확인했습니다. 지속되는 발열의 원인을 평가하기 위해 추가 검사 결과를 확인할 필요가 있습니다."
    ]
  ],
  "4": [
    [
      "상한 음식을 먹었다는 기억은 없고 설사도 없습니다. 함께 음식을 먹은 사람 가운데 다른 증상을 호소한 사람은 없습니다.",
      "환자: “상한 음식을 먹은 기억은 없어요. 설사도 없었고요. 같이 먹었던 친구도 배가 아프거나 설사를 했다는 말은 없었어요.”"
    ]
  ],
  "9": [
    [
      "의료진: 평소와 다른 재료를 썼거나 음식 준비 중 문제가 있었나요?\n\n박민재: “수제 햄을 처음 만들어봤어요. 식품용 첨가제를 사용했는데 준비 과정에서 계량을 잘못한 것 같아요. 정확히 뭐가 문제였는지는 모르겠어요.”",
      "의료진: 평소와 다른 재료를 썼거나 음식 준비 중 문제가 있었나요?\n\n박민재: “이번에 처음으로 햄을 직접 만들어봤어요. 인터넷에서 본 방법대로 식품용 첨가제도 넣었는데, 처음이라 양을 제대로 맞췄는지는 잘 모르겠어요.”"
    ],
    [
      "의료진: 연기나 배기가스가 차는 곳에 있었나요?\n\n친구: “집에서 식사했는데 연기나 가스 냄새는 없었어요. 다른 방에 있던 가족은 괜찮대요.”",
      "의료진: 식사한 곳에서 난방기나 다른 연소기구를 썼나요? 연기나 배기가스를 본 기억이 있나요?\n\n친구: “집에서 먹었어요. 특별히 연기가 나거나 냄새가 났던 기억은 없어요. 다른 방에 있던 가족은 괜찮대요.”"
    ]
  ],
  "10": [
    [
      "의료진: 처치 이후 두근거림과 소변량은 어떻게 변했나요?\n\n한지훈: “가슴은 좀 덜 두근거릴 때도 있는데 소변이 여전히 잘 안 나와요.”",
      "의료진: 처치 이후 두근거림과 소변량은 어떻게 변했나요?\n\n한지훈: “아직도 가슴이 두근거려요. 소변도 잘 안 나오고요.”"
    ]
  ],
  "2": [
    [
      "의료진: 열이나 감기 같은 증상은 없었나요?\n\n보호자: “열은 한 번도 없었어요. 그래서 뇌에 문제가 있을 거라고는 생각 못 했죠.”",
      "의료진: 열이나 감기 같은 증상은 없었나요?\n\n보호자: “아뇨, 열이 나거나 감기에 걸린 적은 없었어요. 몸은 멀쩡해 보이는데 자꾸 이상한 말을 하니까 저도 어떻게 해야 할지 모르겠어요.”"
    ]
  ],
  "3": [
    [
      "구조 당시 강아지 발바닥과 목줄에는 마른 진흙이 묻어 있었습니다. 특정 병원체가 확인됐다는 뜻은 아닙니다.",
      "구조 당시 강아지의 발바닥과 목줄에 마른 진흙이 묻어 있었습니다."
    ]
  ]
};

function normalizeClinicalSnapshot(n, state) {
  const replacements = dialogue[n] ?? [];
  for (const entry of state.logs ?? []) {
    for (const [before,after] of replacements) if (entry.body === after) entry.body = before;
  }
  for (const [before,after] of replacements) if (state.latestDialogue === after) state.latestDialogue = before;
  if (n === 5 && state.tx.consult && state.tx.monitor && !state.tx.electrolyte && !state.tx.fluid && !state.harm) {
    // Restore only the two old values that previously improved through monitoring alone.
    for (const result of state.labs.filter(report => report.type === "follow" && report.taken >= 3)) {
      for (const row of result.rows) {
        if (row[1] === "5.9 mmol/L") row[1] = "5.0 mmol/L";
        if (row[1] === "2.4 mg/dL") row[1] = "1.6 mg/dL";
      }
    }
  }
  return state;
}

module.exports = { dialogue, normalizeClinicalSnapshot };
