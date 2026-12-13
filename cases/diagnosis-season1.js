/* Draft editorial rules for CASE 004–010. The trial never stages this file. */
(function (root) {
  "use strict";
  const { concept: c, subject: p } = root.UGDiagnosticModel ?? require("../engine/diagnostic-model.js");
  const trial = root.UGDiagnosticData ?? require("./diagnosis-trial.js");
  const list = [
    c("poisoning","중독","poisoning","中毒","독성 노출"),
    c("co-poisoning","일산화탄소 중독","carbon monoxide poisoning","一酸化炭素中毒","CO 중독|연탄가스 중독","poisoning"),
    c("carbon-monoxide","일산화탄소","carbon monoxide","一酸化炭素","CO|연소 가스"),
    c("hypoxia","조직 저산소증","tissue hypoxia","組織低酸素症","저산소증"),
    c("tma","혈전미세혈관병증","thrombotic microangiopathy","血栓性微小血管症","TMA"),
    c("hus","용혈성요독증후군","hemolytic uremic syndrome","溶血性尿毒症症候群","HUS|용혈 요독 증후군","tma"),
    c("stec","시가독소 생성 대장균","Shiga toxin-producing E. coli","志賀毒素産生性大腸菌","STEC|시가독소 생성 장 감염|장출혈성 대장균"),
    c("compartment","급성 구획증후군","acute compartment syndrome","急性コンパートメント症候群","구획 증후군|급성 컴파트먼트 증후군"),
    c("fracture","경골 골절","tibial fracture","脛骨骨折","정강뼈 골절|경골골절"),
    c("vascular-compromise","조직 허혈","tissue ischemia","組織虚血","근육 허혈|사지 허혈"),
    c("acidosis","대사성 산증","metabolic acidosis","代謝性アシドーシス","산증"),
    c("dka","당뇨병성 케톤산증","diabetic ketoacidosis","糖尿病性ケトアシドーシス","DKA|당뇨성 케톤산증|당뇨 케톤산증","acidosis"),
    c("hypokalemia","저칼륨혈증","hypokalemia","低カリウム血症","혈중 칼륨 감소|낮은 칼륨"),
    c("endocarditis","감염성 심내막염","infective endocarditis","感染性心内膜炎","심내막염|세균성 심내막염|감염성 심장내막염","infection"),
    c("vre","반코마이신 내성 장알균","vancomycin-resistant Enterococcus","バンコマイシン耐性腸球菌","VRE|반코마이신 내성 Enterococcus faecalis|Enterococcus faecalis"),
    c("embolic-stroke","색전성 뇌졸중","embolic stroke","塞栓性脳卒中","뇌색전|뇌경색"),
    c("methemoglobinemia","메트헤모글로빈혈증","methemoglobinemia","メトヘモグロビン血症","메트헤모글로빈증|후천성 메트헤모글로빈혈증|MetHb","poisoning"),
    c("nitrite","아질산염 노출","nitrite exposure","亜硝酸塩曝露","아질산염|아질산나트륨|아질산염 식품 오염"),
    c("tls","종양용해증후군","tumor lysis syndrome","腫瘍崩壊症候群","TLS|종양 융해 증후군"),
    c("antineoplastic","항암치료 후 종양 세포 파괴","tumor cell lysis after chemotherapy","化学療法後の腫瘍細胞崩壊","항암 치료|항암제|종양 세포 용해"),
    c("hyperkalemia","고칼륨혈증","hyperkalemia","高カリウム血症","혈중 칼륨 상승|높은 칼륨"),
  ];
  const rule = (exact, substantial = [], partial = [], broad = []) => ({ exact, substantial, partial, broad });
  const patients = (primary, cause, complications, evidence, label = "환자") => p(label, primary, { cause, complications, evidence });
  const data = {
    concepts: { ...trial.concepts, ...Object.fromEntries(list.map(item => [item.id, item])) },
    cases: { ...trial.cases,
      "case-004":[patients(rule(["co-poisoning"],[],[],["poisoning"]), rule(["carbon-monoxide"]), rule(["hypoxia"]), ["일산화탄소|혈색소|COHb","노출|환기|난방"])],
      "case-005":[patients(rule(["hus"],["tma"]), rule(["stec"]), rule(["renal-injury"]), ["혈구|CBC|도말","신장|전해질|화학","대변|시가"])],
      "case-006":[patients(rule(["compartment"]), rule(["fracture"],["compression"]), rule(["vascular-compromise"]), ["골절|X선|X-ray","통증|감각|구획압"])],
      "case-007":[patients(rule(["dka"],[],[],["acidosis"]), null, rule(["hypokalemia"]), ["케톤|혈가스","전해질|혈당"])],
      "case-008":[patients(rule(["endocarditis"]), rule(["vre"]), rule(["embolic-stroke"]), ["혈액배양|감수성","심초음파|판막"])],
      "case-009":[patients(rule(["methemoglobinemia"],[],[],["poisoning"]), rule(["nitrite"]), rule(["hypoxia"]), ["혈색소|CO-?ox|분획","식사|음식|노출"])],
      "case-010":[patients(rule(["tls"]), rule(["antineoplastic"]), rule(["hyperkalemia","renal-injury"]), ["요산|전해질","생화학|신장","항암"])],
    }
  };
  if (typeof module === "object" && module.exports) module.exports = data;
  else root.UGDiagnosticData = data;
})(globalThis);
