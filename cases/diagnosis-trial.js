/* Draft editorial rubric for the three playable web trial cases. Keep private rulings out of the reference UI. */
(function (root) {
  "use strict";
  const { concept: c, subject: p } = root.UGDiagnosticModel ?? require("../engine/diagnostic-model.js");
  const list = [
    c("gi-perforation","위장관 천공","gastrointestinal perforation","消化管穿孔","소화관 천공|장기 천공"),
    c("gastric-perforation","위 천공","gastric perforation","胃穿孔","위천공|위장 천공|위에 구멍|위벽 관통|위벽 천공|stomach perforation|천공된 위","gi-perforation"),
    c("gastritis","위염","gastritis","胃炎","급성 위염"),
    c("fish-bone","생선 가시","fish bone","魚の骨","생선가시|생선뼈|어골|생선의 가시","foreign-body"),
    c("foreign-body","이물질","foreign body","異物","선형 이물|이물 천공|섭취한 이물질"),
    c("inflammation","염증","inflammation","炎症","염증 반응"),
    c("purulent-inflammation","화농성 염증","purulent inflammation","化膿性炎症","화농|국소 화농","inflammation"),
    c("abscess","위 주변 농양","perigastric abscess","胃周囲膿瘍","농양|복강 내 농양|위 주위 농양|간 인접 부위 농양|농얌|abscess","purulent-inflammation"),
    c("autoimmune-encephalitis","자가면역 뇌염","autoimmune encephalitis","自己免疫性脳炎","면역성 뇌염"),
    c("nmda-encephalitis","항-NMDA 수용체 뇌염","anti-NMDA receptor encephalitis","抗NMDA受容体脳炎","항NMDA수용체뇌염|NMDA 수용체 뇌염|항엔엠디에이 수용체 뇌염|anti-NMDAR encephalitis","autoimmune-encephalitis"),
    c("ovarian-neoplasm","난소 종양","ovarian neoplasm","卵巣腫瘍","난소 병변"),
    c("ovarian-teratoma","난소 성숙 기형종","ovarian teratoma","卵巣奇形腫","난소기형종|성숙 기형종|난소 테라토마","ovarian-neoplasm"),
    c("respiratory-failure","호흡부전","respiratory failure","呼吸不全","호흡 장애"),
    c("infection","감염","infection","感染","감염성 질환"),
    c("sfts","중증열성혈소판감소증후군","severe fever with thrombocytopenia syndrome","重症熱性血小板減少症候群","SFTS|중증 열성 혈소판 감소 증후군","infection"),
    c("sfts-virus","SFTS 바이러스","SFTS virus","SFTSウイルス","SFTSV|중증열성혈소판감소증후군 바이러스"),
    c("leptospirosis","렙토스피라증","leptospirosis","レプトスピラ症","렙토스피라 감염|레프토스피라증|렙토스피라병","infection"),
    c("leptospira","렙토스피라","Leptospira","レプトスピラ","렙토스피라균"),
    c("renal-injury","급성 신손상","acute kidney injury","急性腎障害","신손상|급성 신장 손상|AKI")
  ];
  const policy = (exact, substantial = [], partial = [], broad = []) => ({ exact, substantial, partial, broad });
  const data = { concepts: Object.fromEntries(list.map(item => [item.id, item])), cases: {
    "case-001": [p("환자", policy(["gastric-perforation"],[],["gi-perforation"]), {
      cause: policy(["fish-bone"],["foreign-body"]), complications: policy(["abscess"],["purulent-inflammation"],[],["inflammation"]),
      evidence: ["CT|컴퓨터단층", "농양|초음파", "식사|복통"]
    })],
    "case-002": [p("환자", policy(["nmda-encephalitis"],["autoimmune-encephalitis"]), {
      cause: policy(["ovarian-teratoma"],["ovarian-neoplasm"]), evidence: ["NMDA|항체", "난소|골반", "이상운동|언어|기억"]
    })],
    "case-003": [p("사람 환자", policy(["sfts"],[],[],["infection"]), {
      cause: policy(["sfts-virus"]), evidence: ["SFTS|사람.*전문|혈소판", "진드기|야외|산책"]
    }), p("강아지", policy(["leptospirosis"],[],[],["infection"]), {
      cause: policy(["leptospira"]), complications: policy(["renal-injury"]), evidence: ["강아지.*혈액|강아지.*전문|동물병원 전문"]
    })]
  } };
  if (typeof module === "object" && module.exports) module.exports = data;
  else root.UGDiagnosticData = data;
})(globalThis);
