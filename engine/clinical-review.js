/* Post-case assessment uses recorded case state. It cannot change a result. */
(function(root){
const api=(function createReviewAPI(){
  "use strict";
  const ranks={F:0,C:1,B:2,A:3,S:4};
  function record(state,id,label,cost){
    if(!state.assessmentTrace) state.assessmentTrace={complete:false,actions:[]};
    state.assessmentTrace.actions.push({id,label,cost,turn:state.turn});
  }
  function assessCase001(state,ending,metrics){
    const has=(set,id)=>set instanceof Set?set.has(id):Array.isArray(set)&&set.includes(id);
    const died=ending==="D"||ending==="D-shock";
    const adverse=Boolean(state.usedPen);
    let grade=({A:"S",A2:"A",C:"B",B:"C",D:"F","D-shock":"F"})[ending]??null;
    if(adverse&&grade&&ranks[grade]>ranks.B)grade="B";
    const ct=Boolean(state.seenCT), allergy=has(state.heard,"H-03")||Boolean(state.recordsChecked);
    const blood=has(state.seen,"LAB-01")&&(has(state.seen,"LAB-02")||has(state.seen,"LAB-03"));
    if(ending==="A"&&!adverse)grade=blood&&allergy?"S":blood||allergy?"A":"B";
    const early=Boolean(state.sourceTurn&&state.sourceTurn<=2&&state.abxTurn&&state.abxTurn<=2);
    const trace=state.assessmentTrace;
    const full=Boolean(trace?.complete&&Array.isArray(trace.actions));
    const timeline=full?trace.actions.map(a=>({turn:a.turn,label:a.label,cost:a.cost})):
      [...(state.events??[])].reverse().map(e=>({turn:e.turn,label:e.title}));
    const firstCT=trace?.actions?.findIndex(a=>a.id==="I-03")??-1;
    const firstAbx=trace?.actions?.findIndex(a=>a.id==="T-02")??-1;
    const route=full&&firstCT>=0&&firstAbx>=0?(firstCT<firstAbx?"영상 확인 후 항균 치료":"항균 치료 후 영상 확인"):"진료 순서 분류 없음";
    const goals=[
      {label:"핵심 영상 단서 확보",done:ct},
      {label:"약물 과민반응 병력 확인",done:allergy},
      {label:"혈액검사를 통한 전신 상태 평가",done:blood},
      {label:"초기 항균 치료 및 감염원 통제",done:early},
      {label:"가상 증례의 중증 약물 과민반응 회피",done:!adverse}
    ];
    if(adverse)goals.push({label:"발생한 응급 상황 안정화",done:Boolean(state.shockResolved)});
    const notes=[];
    if(ct)notes.push("핵심 영상 단서를 확보했습니다.");
    else notes.push("원인 병변을 확인할 수 있는 영상검사를 고려해 보세요.");
    if(state.abxTurn&&state.sourceTurn)notes.push(`항균 치료 ${state.abxTurn}턴 · 감염원 통제 ${state.sourceTurn}턴.`);
    else if(!state.abxTurn||!state.sourceTurn)notes.push("원인 병변의 평가와 필요한 치료가 모두 완료되었는지 검토해 보세요.");
    if(state.abxTurn&&state.sourceTurn&&!early)notes.push("다음 진료에서는 필요한 초기 치료의 순서와 시점을 검토해 보세요.");
    if(!blood)notes.push("전신 상태를 평가하기 위한 근거가 충분했는지 검토해 보세요.");
    if(!allergy)notes.push("투약 전 과거 약물 반응 이력을 확인했는지 검토해 보세요.");
    if(adverse)notes.push(state.shockResolved?"중증 과민반응이 발생했으나 응급 대응으로 안정화했습니다.":"중증 과민반응이 발생했고 안정화되지 않았습니다.");
    const outcome=died?"사망":ending==="A"?"회복":ending==="A2"?"치료 후 추가 경과 관찰":ending==="C"?"추가 치료 및 관찰":ending==="B"?"증상 재발":"기록 확인 필요";
    return {version:1,caseId:"case-001",ending,grade,outcome,route,traceComplete:full,
      metrics:{apSpent:metrics.apSpent,testsOrdered:metrics.testsOrdered,turnsPlayed:metrics.turnsPlayed},
      goals,notes,timeline};
  }
  const byTurn = (value, turn) => Number.isInteger(value) && value > 0 && value <= turn;
  const has = (values, ...ids) => ids.every(id => values?.has?.(id));
  const goalsByCase = {
    2: s => [["호흡 및 활력 집중 감시", s.support], ["면역치료 시행", s.steroid && (s.ivig || s.ritux)],
      ["난소 병변 수술", s.surg], ["항체 결과 또는 뇌파·뇌척수액 근거 확보", s.antibodyResult || has(s.x, 4, 6)]],
    3: s => [["사람 · 초기 지지요법", byTurn(s.firstTurns.t[1], 2)], ["사람 · 감염내과 또는 중환자 협진", byTurn(s.firstTurns.t[3], 3)],
      ["사람 · 전문검사 조기 의뢰", byTurn(s.firstTurns.x[7], 3)], ["강아지 · 동물병원 입원·치료", byTurn(s.firstTurns.d[6], 2)],
      ["강아지 · 장기 기능 평가", byTurn(s.firstTurns.d[1], 3)], ["강아지 · 감염병 검사 의뢰", byTurn(s.firstTurns.d[2], 3)]]
  };

  function assessCase(id, state, result, trace, board, verdict) {
    const number = Number(id.slice(-3));
    const { ending, apSpent, testsOrdered, turnsPlayed } = result;
    const caseNotes = root.UGReasoningBoard.notes(board);
    const cards = new Map(root.UGReasoningBoard.nodes(board).map(card => [card.id, card]));
    const reasoningLinks = root.UGReasoningBoard.links(board).map(([a,b]) => ({
      a: cards.get(a).title, aTurn: cards.get(a).turn, b: cards.get(b).title, bTurn: cards.get(b).turn
    }));
    const reasoning = { reasoningNotes: caseNotes, reasoningLinks };
    if (number === 1) return { ...assessCase001({ ...state, assessmentTrace: trace }, ending, result), ...reasoning };

    const criteria = goalsByCase[number] ?? root.UGClinicalReviewFull?.goals[number];
    const goals = (criteria?.(state) ?? []).map(([label, value]) => ({ label, done: Boolean(value) }));
    const fatal = verdict === "DECEASED" || root.UGClinicalReviewFull?.fatal(number, ending);
    const grade = fatal ? "F" : ({ both: "S", bothIncomplete: "A", human: "B", A: "S", B: "B", C: "C", D: "C", E: "C", F: "F" })[ending.split("-")[0]] ?? "C";
    const authored = root.UGClinicalReviewFull?.outcome(number, ending);
    const dualPatient = number === 3 && ({ both:"사람 환자와 반려견 생존", bothIncomplete:"사람 환자와 반려견 생존 · 추가 평가",
      human:"사람 환자 생존 · 반려견 사망", dog:"사람 환자 사망 · 반려견 생존", none:"사람 환자와 반려견 사망" })[ending];
    const outcome = authored || dualPatient || (fatal ? "사망" : verdict === "SURVIVED" ? "생존 · 경과는 후일담 참고" : "최종 경과는 위 후일담 참고");
    const timeline = trace.complete ? trace.actions : [
      ...[...(state.logs ?? [])].reverse().map(item => ({ turn: item.turn, label: item.title })),
      ...trace.actions.filter(item => item.id === "turn-end")
    ].sort((a,b) => a.turn - b.turn);
    return { version:1, caseId:id, ending, grade, outcome, traceComplete:trace.complete, metrics:{apSpent,testsOrdered,turnsPlayed},
      goals, notes: [`달성한 목표 ${goals.filter(goal => goal.done).length}/${goals.length}`,
        ...goals.filter(goal => !goal.done).map(goal => "다시 검토할 항목 · " + goal.label)], timeline, ...reasoning };
  }

  function render(container,report,openBoard){
    const doc=container.ownerDocument;
    const section=doc.createElement("section");
    section.className="ug-card ug-card-wide cr-review";
    section.setAttribute("aria-label","최종 진료 평가보고서");

    const add=(parent,tag,value)=>{const el=doc.createElement(tag);el.textContent=value;parent.append(el);return el;};
    add(section,"h2","최종 진료 평가보고서");
    if(report.clinician)add(section,"p","담당 의료진 · "+report.clinician);
    add(section,"p",`진료 평가 ${report.grade??"미평가"} · 환자 예후: ${report.outcome}`);
    if(report.route)add(section,"p",`진료 방식: ${report.route}`);
    add(section,"p",`사용 AP ${report.metrics.apSpent} · 검사 의뢰 ${report.metrics.testsOrdered}건 · ${report.metrics.turnsPlayed}턴`);
    add(section,"h3","진료 목표");
    const list=doc.createElement("ul");section.append(list);
    for(const goal of report.goals)add(list,"li",`${goal.done?"✓ 달성":"○ 미달성"} · ${goal.label}`);
    add(section,"h3","판단 및 개선점");
    for(const note of report.notes)add(section,"p",note);
    const details=doc.createElement("details");section.append(details);add(details,"summary","진료 과정 확인");
    const history=doc.createElement("ol");details.append(history);
    for(const item of report.timeline)add(history,"li",`${item.turn}턴 · ${item.label}${Number.isInteger(item.cost)?` (${item.cost} AP)`:""}`);
    if(!report.traceComplete)add(section,"p","이전 저장 데이터에서는 행동별 AP 및 진료 순서를 완전히 복원할 수 없습니다.");
    if(Array.isArray(report.reasoningNotes)){
      add(section,"h3","나의 추론 메모");
      if(!report.reasoningNotes.length)add(section,"p","작성한 메모 없음");
      for(const note of report.reasoningNotes){
        const p=add(section,"p",note.turn+"턴 작성 · "+note.text);
        p.style.whiteSpace="pre-wrap";
      }
    }
    if(Array.isArray(report.reasoningLinks)){
      add(section,"h3","나의 단서 연결");
      const connections=doc.createElement("ul");section.append(connections);
      for(const link of report.reasoningLinks)add(connections,"li",link.a+" ("+link.aTurn+"턴) ↔ "+link.b+" ("+link.bTurn+"턴)");
      if(!report.reasoningLinks.length)add(connections,"li","작성한 연결 없음");
      add(section,"p","자유롭게 기록한 추론 관계입니다. 연결 수나 사용 여부는 진료 등급에 영향을 주지 않습니다.");
    }
    add(section,"p","게임 내 설정에 따른 평가입니다. 실제 임상 진료 평가 또는 지침이 아닙니다.");
    if (openBoard) {
      const button=add(section,"button","최종 화이트보드 보기");
      button.type="button";
      button.className="ug-btn";
      button.addEventListener("click", openBoard);
    }
    container.after(section);
    return section;
  }
  return {record,assessCase001,assessCase,render};
})();
if(typeof module==="object"&&module.exports)module.exports=api;else root.UGClinicalReview=api;
})(globalThis);
