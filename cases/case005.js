/* Interactive rules and presentation for CASE 005. */
"use strict";

const gameplay = UGGame.openCase("case-005");
const scenes = createLegacySceneView("case005SceneImages", { endings: { A: 7, B: 8, C: 9, D: 10 } });

const BOOK=Object.fromEntries(Object.entries(window.caseReference).map(([label, entry])=>[label, entry.title+"\n\n"+entry.body]));

const $=id=>document.getElementById(id);
const esc=t=>String(t).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;");
let g,tab="history",bookTab="활력징후";
function reset(){UGUI.prepareCase();
 g=gameplay.reset({h:new Set(),x:new Set(),t:new Set(),labs:[],pending:[],logs:[],tx:{},harm:0,ended:false,submitted:false,outcome:"",response:""});
 tab="history";bookTab="활력징후";
 $("intro").classList.remove("hidden");$("intro").scrollTop=0;$("ending").classList.add("hidden");$("diagnosisForm").classList.add("hidden");$("final").classList.add("hidden");$("final").textContent="";$("guess").value="";$("submit").disabled=false;$("labmodal").classList.add("hidden");$("memo").value="";
 log("응급실 접수",INTRO_LOG);render();
}
function log(title,body,tone){window.UGSFX?.log(title,body,tone);g.logs.unshift({turn:g.turn,title,body,tone:tone||""});}
function canAct(ap,test){return gameplay.can(ap,test?1:0);}
function treatmentResponseBy(turn){
 return g.harm===0&&[g.tx.electrolyte,g.tx.fluid].some(treated=>treated&&treated<turn);
}
function encounterState(){
 const good=treatmentResponseBy(g.turn);
 const stage=[
 ["S1 · 초기 평가","설사는 줄었지만","아이는 질문에 대답하지만 쉽게 지쳐 보입니다. 어머니는 설사가 호전되었다고 말하는 반면, 소변량은 눈에 띄게 줄었습니다.","37.2","121/79","118","22","99","소변량이 줄어든 이유를 평가해야 합니다."],
 ["S2 · 상태 재평가","계속되는 무기력","아이는 물을 조금 마시고 다시 눈을 감습니다. 소변량은 여전히 적고 어머니는 얼굴빛이 더 창백해 보인다고 말합니다.","37.1","126/81","122","23","99","단순한 설사 회복 과정인지, 새 합병증이 있는지 재평가가 필요합니다."],
 ["S3 · 지속 관찰","달라진 혈압과 소변량","아이는 팔이 조금 붓는 느낌이라고 말합니다. 어머니는 소변이 여전히 적은 것 같다고 설명합니다. 반복 확인이 필요한 상황입니다.","37.2","131/84","124","24","98","혈액과 신장 기능의 변화를 추적해야 합니다."],
 ["S4 · 경과 판단","갈림길에 선 상태","환자는 병원에서 지속적으로 관찰되고 있습니다. 이전 치료와 검사 선택에 따라 안정화 또는 중증 관리가 필요한 상황입니다.","37.0","128/82","116","22","99","현재 평가와 필요한 후속 대응을 정리해야 합니다."]
 ][g.turn-1].slice();
 stage[9]=Math.min(g.turn+1,4);
 if(g.turn>=3&&good){stage[9]=5;stage[1]="조금씩 안정되는 상태";stage[2]="체액 또는 전해질에 대한 처치 이후 경과를 살피고 있습니다. 무기력은 아직 남아 있지만 혈압과 전신 상태는 점차 안정되고 있습니다.";stage[4]="119/75";stage[5]="108";stage[8]="신장기능과 소변량은 계속 추적해야 합니다.";}
 if(g.harm>0&&g.turn>=3){stage[9]=6;stage[1]="악화되는 전신 상태";stage[2]="아이가 더 지쳐 보이고 혈압과 부종에 대한 반복 확인이 필요합니다. 추가적인 전문 진료가 시급합니다.";stage[4]="136/88";stage[5]="129";}
 if(g.response){stage[2]+="\n\n[처치 직후 기록]\n"+g.response;}
 return stage;
}
function reportData(type,reportTurn){
 const harmful=g.harm>0,stabilized=treatmentResponseBy(reportTurn);
 const later=reportTurn>=3;
 const chemicalCr=later?(stabilized?"1.6":"2.4"):"1.8";
 const chemicalK=later?(stabilized?"5.0":harmful?"6.4":"5.9"):"5.7";
 const rows={
 cbc:[["Hemoglobin","8.4 g/dL","소아 연령별 기준에서 감소","LOW"],["WBC","10,600 /µL","연령별 비교 필요",""],["Platelets","74,000 /µL","약 150,000–450,000","LOW"]],
 chem:[["Na","134 mmol/L","135–145","LOW"],["K",chemicalK+" mmol/L","3.5–5.0","HIGH"],["BUN",later?"55 mg/dL":"43 mg/dL","연령별 비교 필요","HIGH"],["Creatinine",chemicalCr+" mg/dL","7세 소아에서는 상승 소견","HIGH"],["Glucose","98 mg/dL","임상 참고",""]],
 urine:[["단백뇨","2+","음성","HIGH"],["잠혈","2+","음성","HIGH"],["적혈구","8–12 /HPF","0–2 /HPF","HIGH"],["백혈구","0–2 /HPF","임상 참고",""]],
 smear:[["말초혈액도말","분열적혈구 관찰","정상에서는 드묾","HIGH"],["LDH","1,280 U/L","검사실 기준치 초과","HIGH"],["하프토글로빈","낮음","용혈 시 감소 가능","LOW"],["간접 빌리루빈","상승","검사실 참고치 초과","HIGH"]],
 stool:[["장내 병원체 표적","시가독소 유전자(stx2) 검출","양성 결과","HIGH"],["그 외 검사 표적","일부 불검출","검사 패널 범위 내",""],["검사 해석","감염 가능성 뒷받침","음식 노출원 확정은 아님",""]],
 culture:[["대변 배양","일부 균 동정 진행 중","최종 결과 미확정",""],["검사실 의견","PCR·임상 정보 함께 평가","추가 검토 필요",""]],
 coag:[["PT","12.3초","검사실 정상 범위",""],["aPTT","30초","검사실 정상 범위",""],["피브리노겐","285 mg/dL","200–400",""]],
 sono:[["신장 형태","뚜렷한 수신증 없음","요로 폐쇄 소견 없음",""],["신장 실질","양측 경도 에코 증가","비특이 소견",""],["방광 내 소변","소량 관찰","임상 경과와 함께 판단",""]],
 crp:[["CRP","24 mg/L","< 5 mg/L","HIGH"]],
 follow:[["Na","134 mmol/L","135–145","LOW"],["K",chemicalK+" mmol/L","3.5–5.0","HIGH"],["BUN",later?"55 mg/dL":"43 mg/dL","연령별 평가 필요","HIGH"],["Creatinine",chemicalCr+" mg/dL","7세 소아에서는 상승","HIGH"]]
 };
 const samples={cbc:"정맥혈",chem:"정맥혈",urine:"소변",smear:"정맥혈",stool:"대변",culture:"대변",coag:"정맥혈",sono:"영상검사",crp:"정맥혈",follow:"정맥혈"};
 const notes={
 cbc:"혈색소와 혈소판이 모두 감소되어 있습니다. 출혈·용혈·소모성 질환 등 여러 가능성과 함께 해석합니다.",
 chem:"신기능과 전해질에서 주의가 필요한 이상 소견이 있습니다. 소변량·체액 상태 및 심장 평가와 함께 해석해야 합니다.",
 urine:"요검사에서 단백과 잠혈이 확인됩니다. 원인 평가와 신장기능 추적이 필요합니다.",
 smear:"분열적혈구와 용혈 관련 지표 변화가 관찰됩니다. CBC·신장기능·응고검사를 함께 검토하십시오.",
 stool:"시가독소 관련 장내 병원체 노출 가능성을 뒷받침하는 결과입니다. 과거 특정 음식이 원인이라는 사실까지 확정하는 것은 아닙니다.",
 culture:"배양과 동정 결과가 모두 확정된 것은 아닙니다. 병원체 유전자검사와 임상 자료를 함께 검토해야 합니다.",
 coag:"현재 검사에서 뚜렷한 소모성 응고장애를 시사하는 소견은 확인되지 않았습니다.",
 sono:"구조적 폐쇄가 뚜렷하지 않더라도 기능적 신장 손상 가능성은 배제되지 않습니다.",
 crp:"염증 표지자는 비특이적입니다. CRP 수치 하나로 원인 미생물이나 장기 손상 정도를 확정할 수 없습니다.",
 follow:"진료 경과 중 채혈한 추적 검사입니다. 치료 및 체액 상태에 따라 경과가 달라질 수 있는 가상 수치입니다."
 };
 return {type,title:X.find(q=>q.type===type).title,sample:samples[type],rows:rows[type],note:notes[type],taken:reportTurn,status:"done"};
}
function openReport(i){const r=g.labs[i];if(!r)return;UGReports.open({...r,patient:"CASE 005 · 7세 여아",status:r.type==="culture"&&r.status!=="pending"?"preliminary":r.status,});}
function canHistory(i){
 if(i===5)return g.h.has(4);if(i===6||i===7)return g.h.has(5);return true;
}
function history(i){
 if(!canAct(1,false)||g.h.has(i)||!canHistory(i))return;
 gameplay.spend(1, 0, { id: "H-"+(i+1), label: H[i][0] });g.h.add(i);log("H-"+String(i+1).padStart(2,"0")+" · "+H[i][0],H[i][1]);render();
}
function study(i){
 const x=X[i];if(!x||!canAct(2,true)||g.x.has(i))return;
 if(x.type==="follow"&&!g.x.has(1))return;
 gameplay.spend(2,1, { id: "LAB-"+(i+1), label: x.title });g.x.add(i);
 if(x.delay){
  const report={type:x.type,title:x.title,sample:"대변",rows:[["검사 진행","결과 대기 중","접수 완료",""]],note:g.turn===4?"검사실 접수가 완료되었습니다. 최종 보고 전에 검사 결과 확인 단계에서 도착합니다.":"검사실 접수가 완료되었습니다. 결과는 다음 진료 턴 이후에 도착할 예정입니다.",taken:g.turn,status:"pending"};
  const reportIndex=g.labs.push(report)-1;g.pending.push({type:x.type,due:g.turn+x.delay,reportIndex,ordered:g.turn});
  log("LAB-"+String(i+1).padStart(2,"0")+" · "+x.title,"검체가 접수되었습니다. 결과 보고를 기다리고 있습니다.");
 }else{
  const report=reportData(x.type,g.turn);g.labs.push(report);
  log("LAB-"+String(i+1).padStart(2,"0")+" · "+x.title,"검사실 결과지가 도착했습니다. 수치를 확인하고 환자의 상태와 함께 해석하십시오.");
 }
 render();openReport(g.labs.length-1);
}
function treat(i){
 const action=T[i];if(!action||!canAct(action.cost||2,false)||g.t.has(i))return;
 if(action.key==="electrolyte"&&!g.x.has(1)&&!g.x.has(9))return;
 gameplay.spend(action.cost||2, 0, { id: "TX-"+(i+1), label: action.title });g.t.add(i);g.tx[action.key]=g.turn;
 const responses={
 consult:"소아 신장·중환자팀 회신: 소변량 감소와 전신 상태를 재평가했습니다. 체액 균형·혈압·신장기능·전해질을 추적하고 확보한 결과에 따라 치료계획을 조정합니다.",
 monitor:"섭취·배설량, 소변량, 체중과 혈압을 집중 감시하기 시작합니다.",
 electrolyte:"전해질 이상에 대한 응급 평가와 감시·관리를 시작했습니다. 추적 결과가 필요합니다.",
 fluid:"현재 수분 상태와 소변량을 먼저 평가해 개별화된 수액 처방을 시행합니다.",
 renal:"소아 신장팀 회신: 체액 과부하, 전해질 이상, 소변량 및 신장기능 경과를 검토합니다. 현재 자료만으로 실제 신장대체요법 시행을 확정하지 않고 필요 시 준비합니다.",
 overfluid:"소변량이 적은 상황에서 수액을 일률적으로 늘렸습니다. 체액 과부하 가능성에 대한 재평가가 필요합니다.",
 antidiarrheal:"설사는 줄어들었지만, 장운동 억제약이 모든 감염성 설사에 적합한 것은 아닙니다. 의학적 위험을 재평가해야 합니다.",
 antibiotic:"항균제 투여가 시행됐습니다. 설사의 원인에 따라 이득과 위험이 다르므로 검체 결과와 임상 상황의 재검토가 필요합니다.",
 discharge:"환자가 귀가했습니다. 현재의 소변량 감소와 창백함이 안전하게 평가되었는지 불확실합니다."
 };
 if(["overfluid","antidiarrheal","antibiotic","discharge"].includes(action.key))g.harm+=(action.key==="discharge"?2:1);
 g.response=(g.response?g.response+"\n\n":"")+responses[action.key];log("TX-"+String(i+1).padStart(2,"0")+" · "+action.title,responses[action.key],g.harm?"alert":"");render();
}
function scoreOutcome(){
 const fast=!!(g.tx.consult&&g.tx.consult<=2&&g.tx.monitor&&g.tx.monitor<=2);
 const complete=!!(g.tx.electrolyte||g.tx.renal);
 // A엔딩은 필수 치료뿐 아니라 빈혈·혈소판 감소·신기능 이상,
 // 용혈 또는 원인 감염을 뒷받침하는 검사 근거가 있어야 한다.
 const evidence=g.x.has(0)&&g.x.has(1)&&(g.x.has(3)||g.labs.some(r=>r.type==="stool"&&r.status==="done"));
 if(fast&&complete&&evidence&&g.harm===0)return "A";
 if(g.tx.consult&&g.tx.monitor&&g.harm===0)return "B";
 if((g.tx.consult||g.tx.monitor||g.tx.fluid)&&g.harm<2)return "C";
 return "D";
}

function finish(){
 if(g.ended)return;const outcome=scoreOutcome();
 if(outcome==="C"&&gameplay.gateDiagnosis("next",finish))return;
 gameplay.endActions();g.outcome=outcome;const ep=EP[g.outcome];
 const rescued=g.outcome==="A"||g.outcome==="B";
 $("ending").classList.remove("hidden");$("endingTitle").textContent=rescued?"최종 소견":ep.title;
 $("endingBody").textContent=rescued?"확보한 기록으로 진단을 제출하세요.":ep.body;
 if(!rescued){gameplay.complete(g.outcome);window.UGSFX?.ending(g.outcome);}
 $("diagnosisForm").classList.toggle("hidden",!rescued);
 $("final").textContent="";$("final").classList.add("hidden");$("submit").disabled=false;
 render();$("ending").scrollIntoView({behavior:"smooth",block:"start"});
}
function submitFinal(){
 if(!g.ended||g.submitted||!(g.outcome==="A"||g.outcome==="B"))return;
 const guess=$("guess").value;if(!guess){alert("최종 진단을 선택해 주세요.");return;}
 g.submitted=true;const right=guess==="hus";if(g.outcome==="A"&&!right){g.outcome="B";} $("endingTitle").textContent=EP[g.outcome].title;$("endingBody").textContent=EP[g.outcome].body;
 const explanation="최종 진단: 용혈성요독증후군(HUS).\n\n이 가상 사건에서는 시가독소 생성 대장균(STEC)에 의한 장 감염 이후, 적혈구가 손상되고 혈소판이 감소하며 급성 신손상이 발생했습니다. 혈액검사상 빈혈과 혈소판 감소, 신기능 이상 및 말초혈액도말의 분열적혈구가 주요 근거였습니다.\n\n설사가 잦아든 뒤에도 창백함과 소변량 감소가 나타날 수 있습니다. 대변 병원체 검사를 의뢰했다면 감염을 뒷받침하는 추가 정보를 얻을 수 있습니다.\n\n추석 가족 식사의 덜 익힌 다진 고기는 가능한 노출 경로이지만, 해당 음식이 감염원이었다는 사실이 검사로 입증된 것은 아닙니다.\n\n실제 HUS는 전문의 평가, 체액·전해질 조절, 신장기능 감시 및 필요시 신장대체요법 등 지지치료가 중요합니다. STEC 감염이 의심되면 항균제나 장운동 억제성 지사제 처방을 일률적으로 결정해서는 안 됩니다.\n\n본 엔딩의 생존 여부는 교육용 게임 분기이며 실제 환자 예후를 점수로 예측하지 않습니다.";
 gameplay.complete(g.outcome);window.UGSFX?.ending(g.outcome);scenes.showEnding($("endingScene"), g.outcome);$("final").textContent="최종 추리: "+(right?"정답":"오답")+(g.outcome==="A"?"\n\n"+explanation:"");$("final").classList.remove("hidden");$("submit").disabled=true;$("final").scrollIntoView({behavior:"smooth",block:"start"});
}
function deliverPending(final=false){
 const {due:arrive,pending}=UGCore.takeDue(g.pending,g.turn,{force:final});g.pending=pending;
 arrive.forEach(p=>{
  const result=reportData(p.type,p.ordered);result.taken=p.ordered;
  g.labs[p.reportIndex]=result;log("검사실 추가 보고 · "+result.title,"의뢰된 검사 결과가 도착했습니다. 검사결과지 보관함에서 확인할 수 있습니다.");
 });
 return arrive.length;
}
function next(){
 if(g.ended)return;if(g.turn===4){if(deliverPending(true)){render();$("reports").scrollIntoView({behavior:"smooth",block:"start"});return;}finish();return;}
 gameplay.advance();g.response="";deliverPending();
 log("진료 경과","새로운 진료 상태가 공개되었습니다.");render();
}
const actionButton = UGUI.actionButton;
function renderActions(){
 const nav=$("tabs"),a=$("actions");nav.innerHTML="";a.innerHTML="";
 [["history","문진"],["test","검사"],["therapy","처치"]].forEach(pair=>{
  const btn=document.createElement("button");btn.textContent=pair[1];btn.className=tab===pair[0]?"active":"";
  btn.onclick=()=>{tab=pair[0];renderActions()};nav.appendChild(btn);
 });
 if(g.ended)return;
 if(tab==="history")H.forEach((h,i)=>{if(!canHistory(i))return;a.appendChild(actionButton("H-"+String(i+1).padStart(2,"0")+" · "+h[0],"보호자에게 문진",1,!canAct(1,false)||g.h.has(i),()=>history(i)));});
 if(tab==="test")X.forEach((x,i)=>{if(x.type==="follow"&&!g.x.has(1))return;a.appendChild(actionButton("LAB-"+String(i+1).padStart(2,"0")+" · "+x.title,x.desc,2,!canAct(2,true)||g.x.has(i),()=>study(i)));});
 if(tab==="therapy")T.forEach((t,i)=>{if(t.key==="electrolyte"&&!g.x.has(1)&&!g.x.has(9))return;const cost=t.cost||2;a.appendChild(actionButton("TX-"+String(i+1).padStart(2,"0")+" · "+t.title,t.desc,cost,!canAct(cost,false)||g.t.has(i),()=>treat(i)));});
}
function renderBook(){UGUI.referenceBook($("books"), $("book"), BOOK, bookTab, key => {bookTab=key;renderBook();});}
function render(){
 const p=encounterState();
 scenes.show($("patientScene"), g.ended ? undefined : (p[9]));
 scenes.showEnding($("endingScene"), g.outcome);
 $("turn").textContent=g.turn+" / 4";$("ap").textContent=g.ap+" AP";$("count").textContent=g.count+" / 2";
 $("turnTrack").innerHTML=Array.from({length:4},(_,i)=>'<span class="dot '+(i<g.turn?"on":"")+'"></span>').join("");
 $("apTrack").innerHTML=Array.from({length:4},(_,i)=>'<span class="dot '+(i<g.ap?"on":"")+'"></span>').join("");
 $("status").textContent=g.ended?"진료 종료":p[1];$("stateDesc").textContent=g.ended?"최종 경과 확인":"문진 · 검사 · 처치";
 $("statecode").textContent=p[0];$("statetitle").textContent=p[1];$("speech").textContent=p[2];$("statehint").textContent=p[8];
 window.UGSFX?.observe(g.turn,p[5],g.ended);$("vitals").innerHTML=[["체온",p[3]+"°C"],["혈압",p[4]+" mmHg"],["심박수",p[5]+" bpm"],["호흡수",p[6]+"/min"],["SpO₂",p[7]+"%"]].map(v=>'<div><small>'+esc(v[0])+'</small><b>'+esc(v[1])+'</b></div>').join("");
 const treated=[...g.t].map(i=>T[i].title);$("flags").innerHTML=(treated.length?treated:["기록된 처치 없음"]).map(t=>"<span>"+esc(t)+"</span>").join("");
 $("journal").innerHTML=g.logs.slice(0,15).map(item=>'<div class="entry '+(item.tone==="alert"?"alert":"")+'"><small>'+item.turn+'턴 · 진료 기록</small><strong>'+esc(item.title)+'</strong><p>'+esc(item.body)+'</p></div>').join("");
 const evid=[...g.h].map(i=>"H-"+String(i+1).padStart(2,"0")).concat([...g.x].map(i=>"LAB-"+String(i+1).padStart(2,"0")),[...g.t].map(i=>"TX-"+String(i+1).padStart(2,"0")));
 $("evidence").innerHTML=(evid.length?evid:["아직 획득한 정보가 없습니다."]).map(t=>"<span>"+esc(t)+"</span>").join("");
 const box=$("reports");box.innerHTML="";
 g.labs.forEach((r,i)=>{const btn=document.createElement("button");btn.textContent=(r.status==="pending"?"검사 대기 · ":"")+r.title+" · "+r.taken+"턴";btn.onclick=()=>openReport(i);box.appendChild(btn);});
 if(!g.labs.length)box.innerHTML='<span class="ug-hint">아직 검사한 항목이 없습니다.</span>';
 $("next").textContent=g.turn===4?(g.pending.length?"검사 결과 확인 →":"진료 종료 · 에필로그 →"):"다음 턴 →";$("next").disabled=g.ended;
 renderActions();renderBook();
}
$("start").onclick=()=>{window.UGSFX?.begin();$("intro").classList.add("hidden");window.scrollTo(0,0)};
$("reset").onclick=reset;$("replay").onclick=reset;$("next").onclick=next;$("submit").onclick=submitFinal;
$("closeReport").onclick=()=>{$("labmodal").classList.add("hidden")};
$("labmodal").onclick=e=>{if(e.target===$("labmodal"))$("labmodal").classList.add("hidden")};
document.addEventListener("keydown",e=>{if(e.key==="Escape")$("labmodal").classList.add("hidden")});
reset();

gameplay.connect({
  openReasoningReport: openReport,
  useState: state => { g = state; },
  render,
  renderBook,
  getView: () => ({ tab, bookTab }),
  setView: view => { tab = view.tab; bookTab = view.bookTab; }
});
