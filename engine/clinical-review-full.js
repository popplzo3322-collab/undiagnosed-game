/* Desktop/full release: case-specific assessment criteria. */
(function (root) {
  "use strict";
  const byTurn = (value, turn) => Number.isInteger(value) && value > 0 && value <= turn;
  const has = (values, ...ids) => ids.every(id => values?.has?.(id));
  const done = (state, ...keys) => keys.every(key => (state.labs ?? []).some(report =>
    (report.key ?? report.type) === key && report.status === "done"));
  const goals = {
    4: s => [["초기 산소치료", byTurn(s.oxygenTurn, 2)], ["노출 상황 확인", has(s.h, 3)],
      ["초기 신경학적 평가 및 협진", byTurn(s.strokeTurn, 2) && byTurn(s.consultTurn, 3) && has(s.x, 9)]],
    5: s => [["조기 신장 협진 및 집중 감시", byTurn(s.tx.consult, 2) && byTurn(s.tx.monitor, 2)],
      ["전해질 조절 또는 신장대체요법", s.tx.electrolyte || s.tx.renal], ["상태 악화를 유발하는 투약 회피", s.harm === 0]],
    6: s => [["응급 수술 협진", byTurn(s.tx.consult, 3)], ["협진 후 2턴 이내 감압", s.surgeryTurn && s.tx.consult && s.surgeryTurn - s.tx.consult <= 2]],
    7: s => [["정맥 수액 또는 전해질 보충", s.tx.fluid || s.tx.replace], ["칼륨을 고려한 안전한 인슐린 투여", s.safeInsulin],
      ["핵심 검사 4종 확인", has(s.x, 0, 2, 5, 6)], ["응급 인계 또는 치료 시행", s.tx.handoff || s.safeInsulin]],
    8: s => [["초기 항균 치료", byTurn(s.firstAbx, 2)], ["배양 동정 및 감수성 확인", s.culture?.stage === 3],
      ["필요 영상검사 확인", has(s.x, 4, 5)], ["전문팀 협진 및 판막 수술", s.tx.team && s.tx.surgery]],
    9: s => [["초기 산소치료", s.tx.oxygen === 1], ["혈색소 분획 검사 확인", has(s.x, 3)], ["특이 치료 및 반응 재평가", s.tx.mb && s.verified],
      ["관찰 및 원인원 관리", s.tx.monitor && s.tx.source]],
    10: s => [["병력과 주요 검사 3종 확인", has(s.h, 0) && has(s.x, 1, 2, 3)], ["수액·칼륨·요산 대응", s.tx.fluid && s.tx.potassium && s.tx.urate],
      ["신장대체요법 및 반응 확인", s.dialysis && s.verified]],
    11: s => [["투약 이력 및 기록 확인", has(s.h, 2) && has(s.r, 0)], ["초기 스테로이드와 수액", byTurn(s.tx.steroid, 2) && byTurn(s.firstFluid, 2)],
      ["유지요법·협진·교육", s.tx.maintenance && s.tx.consult && s.tx.education], ["혈압 및 혈당 안정 확인", s.verified && s.sbp >= 100 && s.glucose >= 70]],
    12: s => [["영양 병력 확인", has(s.h, 3, 5)], ["조기 전해질·비타민·영양 대응", s.firstReplace === 1 && byTurn(s.tx.vitamin, 2) && byTurn(s.tx.nutrition, 2)],
      ["재급식 재개 및 지속 진료 계획", s.tx.consult && s.tx.social && s.tx.resume && s.verified]],
    13: s => [["조기 기도 확보", byTurn(s.airway, 2) && !s.crash], ["변동성 증상과 객관적 소견 확인", has(s.h, 2, 3) && (has(s.x, 3) || done(s, "rns") || done(s, "achr"))],
      ["면역치료·협진 및 재평가", s.tx.consult && (s.tx.ivig || s.tx.plex) && s.follow]],
    14: s => [["초기 수액 및 칼륨 대응", byTurn(s.fluid, 2) && byTurn(s.shift, 3) && s.k < 6],
      ["병력 및 횡문근융해 단서 확인", has(s.h, 2) && has(s.x, 3) && (has(s.h, 4) || has(s.x, 4))],
      ["신장 전문 평가와 추적", s.tx.consult && s.follow]],
    15: s => [["아버지 · 초기 쇼크 대응 및 표적치료", s.tx.shock === 1 && s.tx.target === 1],
      ["두 환자 · 기초검사와 병원체 결과 확인", ["A:blood", "B:stool", "A:basic", "B:basic"].every(pair => s.labs.some(r => r.p + ":" + r.key === pair && r.status === "done"))],
      ["두 환자 · 추적 및 이식 재평가", s.followA && s.followB && s.tx.transplant]],
    16: s => [["노출 중단", byTurn(s.t.stop, 2)], ["노출 병력 및 신경·혈액검사", has(s.h, 9) && s.channel && done(s, "neuro", "ncs", "blood")],
      ["독성학 관리·재활·추적 결과", byTurn(s.t.toxic, 3) && byTurn(s.t.rehab, 3) && done(s, "follow")]],
    17: s => [["1턴 에피네프린 및 지지치료", s.t.epi === 1 && s.t.support === 1], ["식사 자료 및 특이 검사 확인", has(s.h, 0, 1, 3) && s.album && done(s, "alpha")],
      ["관찰·회피 교육·자가주사·전문 진료", byTurn(s.t.observe, 2) && byTurn(s.t.avoid, 3) && byTurn(s.t.auto, 3) && s.t.allergy]],
    18: s => [["1턴 배액·지지치료 및 영상 확인", s.t.drain === 1 && s.t.support === 1 && done(s, "cxr")],
      ["병력과 과거 기록 및 병리 확인", has(s.h, 3, 4) && has(s.records, "prior", "meds", "calendar") && done(s, "path")],
      ["수술 및 협진·수술 후 결과 확인", s.t.thoracic && s.t.gyn && s.t.vats && done(s, "post") && s.t.manage]],
    19: s => [["초기 환기와 항독소 투여", s.t.vent === 1 && byTurn(s.t.antitoxin, 2)], ["상처 관리 및 표적 치료", s.t.debride && s.t.abx && s.t.surg],
      ["신경학·상처·독소 평가 및 병력", done(s, "neuro", "wound", "toxin") && (has(s.h, "1:1") || has(s.h, "2:1"))],
      ["재활·예방 및 추적", done(s, "follow") && s.t.rehab && s.t.tet]],
    20: s => [["초기 기도·순환 및 신경 응급대응", s.t.air === 1 && s.t.blood === 1 && byTurn(s.t.neuro, 2)],
      ["초기 문진 및 영상·검사·협진", s.history && done(s, "head", "blood", "hcg", "body", "brain", "pelvis", "consult", "response")],
      ["단계별 항암치료와 추적", s.t.induct === 3 && s.t.multi === 4 && s.t.follow === 4]]
  };
  // These verdicts describe the authored epilogues; they are never used for unlocks.
  const prognosis = {
    11: { A:"순환 상태 안정 · 복약 및 감량 관리", B:"순환 호전 · 추가 관찰", "B-crisis":"응급 처치 후 순환 호전 · 추가 관찰", C:"집중치료 중 · 예후 불확실", D:"소생 및 집중치료 · 예후 불확실" },
    12: { A:"의식 및 혈액검사 호전 · 영양 관리", B:"의식·호흡 호전 · 추가 영양 관리", C:"순환·호흡 회복을 위한 집중치료", D:"응급 소생 및 집중치료 · 예후 불확실" },
    13: { A:"기계환기 이탈 · 호흡 재활", B:"기도 확보 후 집중치료", C:"지연된 안정화 · 장기 집중치료", D:"응급 소생 후 저산소성 손상 추적", E:"사망" },
    14: { A:"신장 기능 회복", B:"초기 안정화 · 신기능 추적", "B-dialysis":"신대체요법 이후 신장 기능 회복", C:"생존 · 신장 손상 추적", D:"사망" },
    15: { A:"두 환자 회복 경과", B:"두 환자 초기 상태 안정", C:"아버지 생존 · 추가 수술·재활, 아들 회복", D:"아버지 중환자 치료 · 아들 입원 치료", E:"아버지 사망 · 아들 회복", F:"아버지 사망 · 아들 집중치료" },
    16: { A:"혈중 수은 감소 · 일상생활 기능 개선", B:"신경학적 증상 지속 · 재활", C:"추가 전문 진료", D:"증상 지속 · 추가 진료", F:"신경학적 상태 악화 · 전문 치료" },
    17: { A:"회복 · 재발 예방과 추적", B:"재노출 후 응급실 방문 · 후일담 참고", C:"급성 위기 회복 · 전문 진료", D:"응급 안정화 후 관찰", E:"쇼크 지속 · 중환자 치료", F:"사망" },
    18: { A:"수술 후 회복 · 임신 계획 상담", B:"급성 기흉 호전 · 재발", C:"기흉의 장기 관리 · 후일담 참고", D:"응급 배액 후 위기 회복 · 입원 치료", E:"일시적 개선 후 중환자 치료", F:"사망" },
    19: { A:"호흡 보조 이탈 · 재활", B:"생존 · 진단 또는 추적 보완", C:"급성 위기 회복 · 추적 치료", F:"사망" },
    20: { A:"관해 · 정기 추적", B:"생명 위기 회복 · 전문센터 치료", C:"응급 위기 회복 · 장기 신경 재활", F:"사망" }
  };
  const outcome = (number, ending) => prognosis[number]?.[ending];
  const fatal = (number, ending) => outcome(number, ending)?.includes("사망") === true;
  root.UGClinicalReviewFull = { goals, fatal, outcome };
})(globalThis);
