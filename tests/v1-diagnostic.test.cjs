const assert = require("node:assert/strict");
const test = require("node:test");
const model = require("../engine/diagnostic-model.js");
const trial = require("../cases/diagnosis-trial.js");
const full = require("../cases/diagnosis-full.js");
const { createStore, KEY } = require("../engine/progress.js");

test("every case has an independent offline rubric with valid concept references", () => {
  assert.equal(Object.keys(trial.cases).length, 3);
  assert.equal(Object.keys(full.cases).length, 20);
  for (const [caseId, subjects] of Object.entries(full.cases)) {
    const draft = model.cleanDraft(null, subjects.length);
    for (const [index, subject] of subjects.entries()) {
      const policy = subject.fields.primary;
      const concept = full.concepts[policy.exact[0]];
      assert.ok(concept, caseId);
      for (const label of Object.values(concept.names).filter(Boolean)) {
        assert.equal(model.match(label,policy,full.concepts).status, "exact", caseId + " / " + label);
      }
      assert.equal(model.match("미확인", policy, full.concepts).status,"unconfirmed",caseId);
      assert.equal(model.match(concept.names.ko + "이 아님",policy,full.concepts).status,"deferred",caseId);
      assert.equal(model.match(concept.names.ko + " 감별",policy,full.concepts).status,"deferred",caseId);
      assert.equal(model.match(concept.names.ko + ", " + concept.names.ko,policy,full.concepts).status,"exact",caseId);
      assert.equal(model.match("감기",policy,full.concepts).status,"mismatch",caseId);
      draft.subjects[index].primary = concept.names.ko;
      for (const field of Object.values(subject.fields).filter(Boolean)) {
        for (const id of Object.values(field).flat()) assert.ok(full.concepts[id],caseId + " / " + id);
      }
      for (const pattern of subject.evidence) assert.doesNotThrow(() => new RegExp(pattern, "iu"));
    }
    assert.ok(model.evaluate(caseId,draft,[],full).every(patient => patient.fields.primary.status === "exact"));
  }
  assert.equal(full.cases["case-003"].length, 2);
  assert.equal(full.cases["case-015"].length, 2);
});

test("negation, alternate diagnoses, specificity and repeated evidence stay distinct", () => {
  const rubric = trial.cases["case-001"][0];
  const check = (value, field) => model.match(value, rubric.fields[field],trial.concepts).status;
  assert.equal(check("위 천공을 배제하고 급성 위염으로 진단함","primary"),"deferred");
  assert.equal(check("급성 위염으로 진단, 위 천공 배제","primary"),"mismatch");
  assert.equal(check("위에 구멍","primary"),"exact");
  assert.equal(check("胃 穿孔","primary"),"exact");
  assert.equal(check("위장관 천공","primary"),"partial");
  assert.equal(check("농양, 농양","complications"),"exact");
  assert.equal(check("화농성 염증","complications"),"substantial");
  assert.equal(check("염증","complications"),"broad");
  assert.equal(check("농얌","complications"),"exact");
  const draft = model.cleanDraft({subjects:[{primary:"위 천공",complications:"염증",evidence:["report-0","report-0","fake"]}]},1);
  const [value] = model.evaluate("case-001",draft,[{id:"report-0",title:"복부 CT"},{id:"report-1",title:"식사"}],trial);
  assert.equal(value.completeness,1);
  assert.equal(value.evidence.attached,1);
  assert.equal(value.evidence.relevant,1);
  assert.equal(model.validSignature([[[0,0],[.1,.1]]]),true);
  assert.equal(model.validSignature([[[.1,.1]]]),false);
});

test("old saves retain settings and counters; one report annotates each compatible completion", () => {
  const old = { version:2, cases:{ "case-001":{plays:1,clears:1,apSpent:10,testsOrdered:2,turnsPlayed:4,endings:["A"],achievements:["ct-evidence"],unlockedCases:["case-002"]} }, settings:{bgmVolume:.2}, runs:{} };
  const data = new Map([[KEY,JSON.stringify(old)]]);
  const store = createStore({getItem:id=>data.get(id),setItem:(id,value)=>data.set(id,value)});
  store.settings({clinician:"한별 山田",reference:{season:"season-1",page:"1-0",bookmarks:["1-0"]}});
  assert.equal(store.read().settings.clinician, "한별 山田");
  assert.equal(store.read().settings.bgmVolume,.2);
  assert.deepEqual(store.read().cases["case-001"],old.cases["case-001"]);
  const report = {clinician:"한별 山田",completion:2,subjects:[]};
  assert.equal(store.complete("case-001",{ending:"D",clear:false,apSpent:0,testsOrdered:0,turnsPlayed:4,achievements:[],diagnostic:report}),true);
  assert.equal(store.attachDiagnostic("case-001",2,report),false);
  assert.equal(store.attachDiagnostic("case-001",1,report),false);
  store.settings({clinician:"다른 이름"});
  const entry = store.read().cases["case-001"];
  assert.equal(entry.diagnosticReports[0].clinician,"한별 山田");
  assert.equal(entry.plays,2);
  assert.deepEqual(entry.unlockedCases,["case-002"]);
  assert.deepEqual(entry.achievements,["ct-evidence"]);
});

test("accepted legacy diagnosis choices are recognized when transcribed into the report", () => {
  const fs = require("node:fs");
  const path = require("node:path");
  const { minimums } = require("./logic-fixtures.cjs");
  for (const [number, row] of Object.entries(minimums)) {
    const id = number.padStart(3, "0");
    const file = path.resolve(__dirname, "..", number === "1" ? "index.html" : `case${id}.html`);
    const html = fs.readFileSync(file, "utf8");
    for (const field of ["guess", "guessB", "humanGuess"].filter(key => row.answers?.[key])) {
      const select = html.match(new RegExp(`<select[^>]*id="${field}"[^>]*>([\\s\\S]*?)</select>`))?.[1];
      const option = select?.match(new RegExp(`<option[^>]*value="${row.answers[field]}"[^>]*>([^<]+)<`))?.[1];
      assert.ok(option, id + " / " + field);
      const policy = full.cases["case-" + id][field === "guessB" ? 1 : 0].fields.primary;
      assert.equal(model.match(option,policy,full.concepts).status,"exact",id + " / " + option);
    }
  }
});
