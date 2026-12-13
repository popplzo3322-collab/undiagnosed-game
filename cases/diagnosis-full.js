/* Draft editorial rules for CASE 011–020. The trial never stages this file. */
(function (root) {
  "use strict";
  const { concept: c, subject: p } = root.UGDiagnosticModel ?? require("../engine/diagnostic-model.js");
  const trial = root.UGDiagnosticData ?? require("./diagnosis-season1.js");
  const list = [
    c("adrenal-insufficiency","부신기능저하","adrenal insufficiency","副腎不全","부신 기능 저하"),
    c("adrenal-crisis","부신 위기","adrenal crisis","副腎クリーゼ","급성 부신기능저하|급성 부신부전|부신기능저하 위기|스테로이드 중단에 따른 부신 위기","adrenal-insufficiency"),
    c("steroid-withdrawal","장기간 스테로이드 복용 중단","glucocorticoid withdrawal","糖質コルチコイド中止","스테로이드 중단|글루코코르티코이드 중단|스테로이드 갑작스러운 중단"),
    c("refeeding","재급식증후군","refeeding syndrome","リフィーディング症候群","재급식 증후군|재영양증후군"),
    c("feeding","영양 결핍 이후 급격한 영양 공급","rapid feeding after undernutrition","低栄養後の急速な栄養投与","재급식|영양 공급 재개|급격한 식사 재개"),
    c("hypophosphatemia","저인산혈증","hypophosphatemia","低リン血症","저인혈증|인산 감소"),
    c("myasthenic-crisis","중증근무력증 위기","myasthenic crisis","筋無力症クリーゼ","근무력 위기|중증 근무력증 위기","myasthenia"),
    c("myasthenia","중증근무력증","myasthenia gravis","重症筋無力症","MG|중증 근무력증"),
    c("neuromuscular","신경근 전달 장애","neuromuscular transmission disorder","神経筋伝達障害"),
    c("rhabdo","횡문근융해증","rhabdomyolysis","横紋筋融解症","횡문근 용해증|골격근 융해"),
    c("compression","장시간 부동과 근육 압박","prolonged immobilization and compression","長時間の不動と筋圧迫","장시간 부동|근육 압박|근육 눌림"),
    c("sepsis","패혈증","sepsis","敗血症","전신 감염","infection"),
    c("vibrio-sepsis","비브리오 불니피쿠스 패혈증","Vibrio vulnificus sepsis","ビブリオ・バルニフィカス敗血症","비브리오 패혈증|V vulnificus 패혈증","sepsis"),
    c("gastroenteritis","위장관염","gastroenteritis","胃腸炎","장염|급성 위장염"),
    c("vibrio-enteritis","비브리오 불니피쿠스 위장관염","Vibrio vulnificus gastroenteritis","ビブリオ・バルニフィカス胃腸炎","비브리오 위장관염|비브리오 불니피쿠스 장염|비브리오 장염","gastroenteritis"),
    c("vibrio","비브리오 불니피쿠스","Vibrio vulnificus","ビブリオ・バルニフィカス","V vulnificus|비브리오 패혈증균"),
    c("mercury","만성 메틸수은 중독","chronic methylmercury poisoning","慢性メチル水銀中毒","메틸수은 중독|유기 수은 중독|만성 메틸 수은 중독","poisoning"),
    c("fish-exposure","대형 어류 반복 섭취","repeated consumption of large fish","大型魚の反復摂取","대형 어류 섭취|생선 과다 섭취|대형 어종 섭취"),
    c("alpha-gal","알파갈 증후군","alpha-gal syndrome","アルファガル症候群","알파 갈 증후군|알파갈 알레르기|포유류 육류 지연성 알레르기"),
    c("anaphylaxis","아나필락시스","anaphylaxis","アナフィラキシー","급성 전신 과민반응"),
    c("mammal-meat","포유류 고기 섭취","mammalian meat consumption","哺乳類肉の摂取","붉은 고기 섭취|포유류 육류|소고기 섭취"),
    c("pneumothorax","기흉","pneumothorax","気胸"),
    c("catamenial","월경성 기흉","catamenial pneumothorax","月経随伴性気胸","월경 관련 기흉|월경 연관 기흉","pneumothorax"),
    c("endometriosis","흉부 자궁내막증","thoracic endometriosis","胸腔内子宮内膜症","흉강 자궁내막증|흉부 내막증"),
    c("botulism","상처성 보툴리눔 독소증","wound botulism","創傷性ボツリヌス症","창상 보툴리눔 중독|상처 보툴리즘|상처 보툴리눔 중독","poisoning"),
    c("botulism-general","보툴리눔 중독","botulism","ボツリヌス症","보툴리즘|보툴리누스 중독","neuromuscular"),
    c("botulinum","상처에서 생성된 보툴리눔 독소","botulinum toxin from a wound","創傷由来ボツリヌス毒素","보툴리눔 독소|보툴리누스 독소"),
    c("gtn","임신성 융모성 종양","gestational trophoblastic neoplasia","妊娠性絨毛性腫瘍","GTN|임신성 영양막 종양"),
    c("choriocarcinoma","전이성 임신성 융모상피암","metastatic gestational choriocarcinoma","転移性妊娠性絨毛癌","임신성 융모암|융모막암|융모암|임신성 융모상피암 및 출혈성 원격 전이|임신성 융모상피암|전이성 임신성 융모암","gtn"),
    c("brain-metastasis","출혈성 뇌전이","hemorrhagic brain metastasis","出血性脳転移","뇌 전이|출혈성 뇌 병변"),
  ];
  const rule = (exact, substantial = [], partial = [], broad = []) => ({ exact, substantial, partial, broad });
  const patients = (primary, cause, complications, evidence, label = "환자") => p(label, primary, { cause, complications, evidence });
  const data = {
    concepts: { ...trial.concepts, ...Object.fromEntries(list.map(item => [item.id, item])) },
    cases: { ...trial.cases,
      "case-011":[patients(rule(["adrenal-crisis"],["adrenal-insufficiency"]), rule(["steroid-withdrawal"]), null, ["복약|처방|투약","코르티솔|호르몬|혈당"])],
      "case-012":[patients(rule(["refeeding"]), rule(["feeding"]), rule(["hypophosphatemia"]), ["영양|식사","인산|전해질"])],
      "case-013":[patients(rule(["myasthenic-crisis"],["myasthenia"],[],["neuromuscular"]), null, rule(["respiratory-failure"]), ["항체|신경근|근전도","근력|연하|복시","호흡"])],
      "case-014":[patients(rule(["rhabdo"]), rule(["compression"]), rule(["renal-injury","hyperkalemia"]), ["CK|근육|소변","칼륨|전해질","음주|부동|압박"])],
      "case-015":[patients(rule(["vibrio-sepsis"],["sepsis"],[],["infection"]), rule(["vibrio"]), null, ["혈액배양|혈액 검사","노출|섭취|해산물"],"환자 A"),
        patients(rule(["vibrio-enteritis"],["gastroenteritis"],[],["infection"]), rule(["vibrio"]), null, ["대변|분변","노출|섭취|해산물"],"환자 B")],
      "case-016":[patients(rule(["mercury"],[],[],["poisoning"]), rule(["fish-exposure"]), null, ["수은|화학종","신경|시야","영상|식사"])],
      "case-017":[patients(rule(["alpha-gal"],[],["anaphylaxis"]), rule(["mammal-meat"]), rule(["anaphylaxis"]), ["알파갈|IgE","식사|사진첩|진드기"])],
      "case-018":[patients(rule(["catamenial"],["pneumothorax"]), rule(["endometriosis"]), null, ["월경|달력","병리|흉부|기흉"])],
      "case-019":[patients(rule(["botulism"],["botulism-general"],[],["neuromuscular"]), rule(["botulinum"]), rule(["respiratory-failure"]), ["독소","상처","신경|환기"])],
      "case-020":[patients(rule(["choriocarcinoma"],["gtn"]), null, rule(["brain-metastasis"]), ["hCG|융모|종양","뇌|두부","골반|출혈"])]
    }
  };
  if (typeof module === "object" && module.exports) module.exports = data;
  else root.UGDiagnosticData = data;
})(globalThis);
