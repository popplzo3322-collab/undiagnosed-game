/* Misdiagnosed — post-case review pilot. */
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
  function render(container,report){
    const doc=container.ownerDocument;
    const section=doc.createElement("section");
    section.className="ug-card";
    section.setAttribute("aria-label","최종 진료 결과보고서");
    section.style.cssText="margin:20px 0;padding:16px;overflow-wrap:anywhere";
    const add=(parent,tag,value)=>{const el=doc.createElement(tag);el.textContent=value;parent.append(el);return el;};
    add(section,"h2","최종 진료 결과보고서");
    add(section,"p",`진료 평가 ${report.grade??"미평가"} · 환자 예후: ${report.outcome}`);
    add(section,"p",`진료 방식: ${report.route}`);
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
    container.append(section);
    return section;
  }
  return {record,assessCase001,render};
})();
if(typeof module==="object"&&module.exports)module.exports=api;else root.UGClinicalReview=api;
})(globalThis);
