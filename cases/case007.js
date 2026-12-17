/* Interactive rules and presentation for CASE 007. */
"use strict";

const gameplay = UGGame.openCase("case-007");
const scenes = createLegacySceneView("case007SceneImages", { endings: { A: 8, B: 7, "B-recovery": 6, C: 3, D: 3, "D-alarm": 5, "D-arrhythmia": 9, "D-untreated": 10 } });

const BOOK=Object.fromEntries(Object.entries(window.caseReference).map(([label, entry])=>[label, entry.title+"\n\n"+entry.body]));

const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
let g,tab="history",bookTab="활력징후";
function reset(){UGUI.prepareCase();scenes.showEnding($("endingScene"));
 g=gameplay.reset({h:new Set(),x:new Set(),t:new Set(),labs:[],logs:[],tx:{},ended:false,submitted:false,response:"",verified:false,complication:false,safeInsulin:false,recovered:false});
 tab="history";bookTab="활력징후";
 for(const id of ["ending","final","diagnosisForm","labmodal"])$(id).classList.add("hidden");
 $("intro").classList.remove("hidden");$("intro").scrollTop=0;
 for(const id of ["guess","plan","memo"])$(id).value="";
 $("submit").disabled=false;
 log("응급실 접수","구토와 복통으로 내원했습니다. 숨이 깊고 빠릅니다.");render();
}
function log(title,body,tone){window.UGSFX?.log(title,body,tone);g.logs.unshift({turn:g.turn,title,body,tone:tone||""});}
function canAct(ap,test){return gameplay.can(ap,test?1:0);}
function needsDkaStabilization(){
 return !g.safeInsulin&&!g.tx.replace&&!g.tx.rescue;
}
function dkaDeterioration(){
 // A completed handoff stops turn-based deterioration. It does not resolve the acidosis.
 // Give the original early arrhythmia its own clinical course.
 if(g.complication&&g.tx.insulin<3)return undefined;
 return needsDkaStabilization() ? DKA_DECLINE[(g.tx.handoff||g.turn)-2] : undefined;
}
function encounterState(){
 const hydrated=!!(g.tx.fluid||g.tx.replace);
 const decline=dkaDeterioration();
 if(decline){
  const handedOff=!!g.tx.handoff;
  const speech=handedOff?"중환자팀과 함께 호흡·순환을 지지하고 있습니다. 의식과 대사 상태를 계속 관찰합니다.":decline.speech;
  const rhythm=g.complication?" 불규칙한 박동도 계속 관찰됩니다.":"";
  const hint=g.complication?"인슐린 투여 이후 모니터에서 불규칙한 심장 박동이 관찰됩니다.":decline.hint;
  const circulation=hydrated?1:0;
  return ["S"+g.turn+" · 재평가",handedOff?"집중치료 인계":decline.title,speech+rhythm+(g.response?"\n\n"+g.response:""),
   "36.9",decline.bp[circulation],decline.pulse[circulation],decline.rr,"99",
   handedOff?"중환자팀이 순환과 전해질을 감시하며 치료를 이어갑니다.":hint,handedOff?7:4];
 }
 const states=[
  ["복통과 빠른 호흡","환자가 구토 봉투를 쥔 채 문장 중간마다 깊게 숨을 들이쉽니다."],
  ["숨을 쉬는 데 힘이 들어요","환자가 침대에 등을 기대지만 깊은 호흡은 이어집니다."],
  ["지속되는 깊은 호흡","환자가 입술에 물을 묻힙니다. “숨 쉬는 데 힘이 다 들어가는 것 같아요.”"],
  ["진료 경과","환자가 비닐봉지를 내려놓습니다. “아까보다는 숨이 편해요.”"]
 ];
 const [title,speech]=states[g.turn-1];
 const active=g.complication&&!g.recovered;
 const note=active?"모니터에서 불규칙한 심장 박동이 반복됩니다. 환자: “가슴이 자꾸 덜컥거려요.”":g.recovered?"불규칙한 박동이 줄어들고 가슴 두근거림이 완화되었습니다. 대사 이상에 대한 진료는 계속 필요합니다.":g.turn===4&&!g.safeInsulin?"환자는 여전히 깊고 빠르게 숨을 쉬고 있습니다.":speech;
 return ["S"+g.turn+(active?" · 모니터 경고":" · 진료 경과"),active?"부정맥 발생":g.recovered?"응급 대응 후 재평가":title,note+(g.response?"\n\n"+g.response:""),"36.9",hydrated?"112/72":"104/68",active?"108":hydrated?"108":"118",g.safeInsulin&&(!g.complication||g.recovered)?"26":"30","99","진료 중 얻은 소견을 비교하세요.",active?5:g.recovered?6:g.turn===1?2:3];
}
function history(i){
 if(!H[i]||!canAct(1,false)||g.h.has(i))return;
 gameplay.spend(1, 0, { id: "H-"+(i+1), label: H[i][0] });g.h.add(i);log("문진 · "+H[i][0],H[i][1]);render();
}
function potassium(){if(g.complication){if(g.tx.restart)return 3.6;if(g.tx.rescue&&g.turn>g.tx.rescue)return 3.7;return 2.7;}return g.safeInsulin?3.6:g.tx.replace&&g.turn>g.tx.replace?3.7:3.0;}
function reportData(type){
 const k=potassium();
 const decline=dkaDeterioration();
 const rowK=["칼륨",k.toFixed(1)+" mmol/L","3.5–5.0",k<3.5?"LOW":""];
 const metabolic=[["정맥혈 pH",decline?.ph??(g.safeInsulin?"7.27":"7.18"),"정맥혈 참고치 7.31–7.41","LOW"],["HCO₃⁻",(decline?.bicarbonate??(g.safeInsulin?"15":"10"))+" mmol/L","22–28","LOW"],["β-하이드록시부티레이트",(decline?.ketones??(g.safeInsulin?"2.4":"5.4"))+" mmol/L","< 0.6","HIGH"]];
 const glucose=["혈당",g.safeInsulin?"218 mg/dL":"348 mg/dL","임상 상황에 따라 해석","HIGH"];
 return {
  blood:{sample:"정맥혈",rows:[glucose,rowK,["Na⁺","133 mmol/L","135–145","LOW"],["Cl⁻","98 mmol/L","98–107"],["Cr","1.3 mg/dL","0.7–1.3"],["WBC","13,200 /µL","4,000–11,000","HIGH"],["Hb","15.7 g/dL","13–17"],["혈소판","268,000 /µL","150,000–450,000"]],note:"채혈 시점의 수치입니다."},
  exam:{sample:"복부 진찰",rows:[["압통","복부 전반","뚜렷한 국소 압통이나 반발통 없음"]],note:"복부 전반에 압통이 있습니다."},
  gas:{sample:"정맥혈",rows:metabolic,note:"산염기 및 혈중 케톤 결과입니다."},
  xray:{sample:"흉부 단순 방사선 영상",rows:[["폐야","뚜렷한 침윤 없음","기흉 소견 없음"]],note:"흉부 X-ray 판독 결과입니다."},
  lipase:{sample:"정맥혈",rows:[["리파아제","32 U/L","13–60"]],note:"검사실 참고 범위 이내입니다."},
  repeat:{sample:"정맥혈",rows:[rowK,["Na⁺","135 mmol/L","135–145"]],note:"현재 시점의 전해질 결과입니다."},
  response:{sample:"정맥혈",rows:[glucose,rowK,...metabolic],note:"이전 검사와 비교해 치료 반응을 평가합니다."},
   ecg:{sample:"심전도 리듬 기록 (유도 II)",rows:[["기저 심박동","동성 빈맥 · 약 108회/분","규칙적인 좁은 QRS"],["심실 조기수축","반복 관찰","조기에 나타나는 넓은 QRS, 선행 P파 없음"],["판독","빈번한 심실 조기수축을 동반한 동성 빈맥","심실에서 정상 박동보다 일찍 발생하는 박동이 반복됩니다."]],note:"심전도는 부정맥의 형태를 확인합니다. 혈중 전해질 농도 및 원인은 별도 검사와 임상 경과를 함께 판단해야 합니다."}
 }[type];
}
function testVisible(x){
 if(x.type==="repeat")return g.x.has(0)||g.complication;
  if(x.type==="ecg")return g.complication&&!g.recovered;
 if(x.type==="response")return !!g.tx.insulin&&g.turn>(g.tx.restart||g.tx.insulin)&&(!g.complication||!!g.tx.restart);
 return true;
}
function testLocked(x,i){
 if(!testVisible(x))return true;
 if(x.type==="repeat")return g.labs.some(r=>r.type==="repeat"&&r.taken===g.turn);
 if(x.type==="response")return g.x.has(i);
 return g.x.has(i);
}
function study(i){
 const x=X[i];if(!x||!canAct(x.cost||2,true)||testLocked(x,i))return;
 gameplay.spend(x.cost||2,1, { id: "LAB-"+(i+1), label: x.title });g.x.add(i);
 if(x.type==="repeat"){g.verified=potassium()>3.5;if(g.complication&&g.tx.rescue&&g.turn>g.tx.rescue&&g.verified&&!g.recovered){g.recovered=true;log("응급 대응 후 재평가","칼륨 재검에서 상승이 확인되고 모니터에서 불규칙한 박동이 줄어들었습니다. 지속 감시와 대사 이상 치료가 필요합니다.");}}
 g.labs.push({...reportData(x.type),type:x.type,title:x.title,taken:g.turn});
 log("검사 결과 · "+x.title,"검사 결과 보관함에서 상세 소견을 열 수 있습니다.");render();openReport(g.labs.length-1);
}
function treatmentVisible(t){
 if(t.key==="rescue")return g.complication;
 if(t.key==="restart")return g.complication&&g.recovered&&g.verified;
 if(t.key==="handoff")return g.turn>=3&&!g.complication&&needsDkaStabilization();
 return t.key!=="replace"||g.x.has(0);
}
function treat(i){
 const t=T[i];if(!t||!canAct(t.cost||2,false)||g.t.has(i)||!treatmentVisible(t))return;
 gameplay.spend(t.cost||2, 0, { id: "TX-"+(i+1), label: t.title });g.t.add(i);g.tx[t.key]=g.turn;
 const responses={
  fluid:"맥박이 느려지고 입 마름이 덜해졌습니다. 깊고 빠른 호흡은 이어집니다.",
  replace:"수액과 칼륨 보충을 시작했습니다. 환자는 입 마름이 조금 나아졌다고 말합니다.",
  antiemetic:"구토는 줄었지만 가만히 누워서도 숨이 깊고 빠릅니다.",
  insulin:"인슐린 투여를 시작했습니다. 혈당·칼륨 및 산염기 상태를 추적하며 치료 반응을 평가합니다.",
  rescue:"인슐린을 중단하고 칼륨 보충과 지속적인 심전도 감시를 시작했습니다. 즉시 정상화된 것으로 판단하지 않고 전해질 및 리듬을 재확인합니다.",
  restart:"전해질과 심장 리듬이 안정된 것을 확인해 인슐린 치료를 재개했습니다. 혈당과 케톤·산염기 상태를 추적합니다.",
  handoff:"응급팀과 호흡·순환을 평가하고 정맥 수액 및 전해질 감시를 시작했습니다. 중환자팀이 순환과 대사 상태의 치료를 이어갑니다."
 };
 if(t.key==="insulin"){
  g.safeInsulin=g.verified;
  if(!g.safeInsulin){g.complication=true;g.verified=false;responses.insulin+=" 환자가 두근거림을 호소합니다.";log("모니터 알람 · 부정맥 발생","환자: “가슴이 덜컥거려요.” 모니터에서 불규칙한 박동이 반복됩니다. 심전도 및 전해질 재평가가 가능합니다.","alert");}
 }
 if(t.key==="restart")g.safeInsulin=true;
  g.response=(g.response?g.response+"\n\n":"")+responses[t.key];log(t.title,responses[t.key]);render();
}
function openReport(i){const r=g.labs[i];if(!r)return;UGReports.open({...r,patient:"CASE 007 · 28세 남성",figure:r.type==="ecg"?UGReports.ecg(7):"",});}
function finish(){
 if(g.ended)return;
 gameplay.endActions();
 $("ending").classList.remove("hidden");$("diagnosisForm").classList.remove("hidden");
 $("endingTitle").textContent="최종 소견";
 $("endingBody").textContent="진료 기록을 바탕으로 최종 진단과 다음 처치를 제출하세요.";
 render();$("ending").scrollIntoView({behavior:"smooth",block:"start"});
}
function persistentArrhythmia(){
 return g.complication&&!g.recovered&&!g.tx.rescue&&g.turn-g.tx.insulin>=2;
}
function submitFinal(){
 if(!g.ended||g.submitted)return;
 const guess=$("guess").value;if(!guess){alert("최종 진단을 선택해 주세요.");return;}
 if(!$("plan").value){alert("다음 처치를 선택해 주세요.");return;}
 g.submitted=true;$("submit").disabled=true;
 const plan=$("plan").value;
 const ready=g.x.has(0)&&g.x.has(2)&&g.x.has(5)&&g.x.has(6)&&g.safeInsulin;
 let title="치료 지연",body="환자의 호흡은 여전히 깊고 빠릅니다. 다음 근무자가 대사 이상을 다시 평가하고 치료를 이어갑니다.";
 let deathEnding;
 if(persistentArrhythmia()){
  deathEnding="D-arrhythmia";
  title="박동 뒤의 정적";
  body="불규칙한 박동이 여러 차례 이어졌지만 응급 대응이 시작되지 않았습니다. 심한 칼륨 저하와 대사 이상이 지속되며 환자의 의식과 순환이 악화되었습니다. 의료진이 응급 소생을 시도했으나 치명적인 부정맥에서 회복하지 못해 환자는 사망했습니다. 진료 기록에는 두근거림이 처음 시작된 시각이 남았습니다.";
 }else if(needsDkaStabilization()&&!g.tx.handoff){
  deathEnding="D-untreated";
  title="멈추지 못한 산증";
  body="준호 씨의 호흡은 시간이 지날수록 깊고 빨라졌습니다.\n\n처음에는 복통을 호소하던 그는 어느 순간부터 의료진의 질문에도 제대로 대답하지 못했습니다.\n\n진료가 끝난 뒤에도 혈압은 계속 떨어졌고, 뒤늦게 시작된 응급처치에도 심각한 대사 이상과 순환부전은 회복되지 않았습니다.\n\n준호 씨는 끝내 사망했습니다.\n\n동생은 병원에 오기 전, 오빠가 했던 말을 떠올렸습니다.\n\n“그냥 배탈인가 봐. 조금 쉬면 괜찮아지겠지.”\n\n그날의 복통은 단순한 배탈이 아니었습니다.";
 }else if(g.complication){
  if(g.recovered){title="다시 고른 박동";body=g.tx.restart?"응급 대응으로 심장 리듬과 전해질이 안정되었고 인슐린 치료를 재개했습니다. 초기 치료가 지연되어 추가 입원 치료가 필요합니다.":"응급 대응으로 불규칙한 박동이 줄고 전해질이 안정되었습니다. 케톤산증 치료는 아직 끝나지 않아 전문팀이 치료를 이어갑니다.";}else{title="모니터 알람";body=g.tx.rescue?"인슐린을 중단하고 칼륨 보충과 감시를 시작했지만 재검으로 안정 여부를 확인하지 못했습니다. 추가 응급 평가가 필요합니다.":"환자의 불규칙한 박동이 지속됩니다. 의료진은 인슐린 투여를 중단하고 전해질 이상에 대한 응급 대응을 시작합니다. 케톤산증 치료가 지연됩니다.";}
 }else if(g.safeInsulin&&plan==="stop"){
  title="내려간 숫자";body="혈당이 내려가 인슐린을 중단했습니다. 구역감과 깊은 호흡이 이어지고, 재검에서 케톤과 산증이 남아 있어 치료를 다시 시작합니다.";
 }else if(guess==="dka"&&plan==="continue"&&ready){
  title="한 문장을 끝까지";body="다음 날 아침, 케톤 0.4 mmol/L, 정맥혈 pH 7.34. 식사를 다시 시작한 환자와 피하 인슐린 전환 계획을 점검합니다.\n\n“어제는 말 한마디 하려면 중간에 꼭 숨을 쉬어야 했는데, 지금은 한 문장을 끝까지 말할 수 있네요.”\n\n이번에는 정말 한 번에 끝까지 말했습니다.";
 }else if(g.safeInsulin){
  title="야간 인계";body="환자의 상태는 안정되었고 입원 치료를 이어갑니다. 다음 근무자가 케톤과 산증의 경과를 다시 확인합니다.";
 }
 const grade=title==="한 문장을 끝까지"?"A":title==="다시 고른 박동"||title==="야간 인계"?"B":title==="내려간 숫자"?"C":"D";const endingId=({"다시 고른 박동":"B-recovery","모니터 알람":"D-alarm"})[title]||grade;
 gameplay.complete(deathEnding??endingId);scenes.showEnding($("endingScene"), deathEnding??endingId);window.UGSFX?.ending(grade);
 $("endingTitle").textContent="ENDING "+grade+" · "+title;$("endingBody").textContent=body;
 $("final").textContent=grade==="A"?"최종 진단 · 당뇨병성 케톤산증. 깊고 빠른 호흡, 케톤 증가와 산증이 주요 단서였습니다. 이 환자는 칼륨이 낮아 보충 후 재확인을 거쳐 인슐린을 시작해야 했습니다. 혈당이 먼저 떨어져도 케톤산증이 지속될 수 있습니다. 심전도는 부정맥을 확인하는 유용한 검사이며, 응급 대응과 전해질 확인을 지연시키지 않아야 합니다.":"";$("final").classList.toggle("hidden",!(grade==="A"));
}
function next(){
 if(g.ended)return;
 if(g.turn===4){finish();return;}
 gameplay.advance();g.response="";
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
 if(tab==="history")H.forEach((h,i)=>{a.appendChild(actionButton("H-"+String(i+1).padStart(2,"0")+" · "+h[0],"환자 문진",1,!canAct(1,false)||g.h.has(i),()=>history(i)));});
 if(tab==="test")X.forEach((x,i)=>{if(!testVisible(x))return;a.appendChild(actionButton("LAB-"+String(i+1).padStart(2,"0")+" · "+x.title,x.desc,x.cost||2,!canAct(x.cost||2,true)||testLocked(x,i),()=>study(i)));});
 if(tab==="therapy")T.forEach((t,i)=>{
  if(!treatmentVisible(t))return;
  a.appendChild(actionButton("TX-"+String(i+1).padStart(2,"0")+" · "+t.title,t.desc,t.cost||2,!canAct(t.cost||2,false)||g.t.has(i),()=>treat(i)));
 });
}
function renderBook(){UGUI.referenceBook($("books"), $("book"), BOOK, bookTab, key => {bookTab=key;renderBook();});}
function render(){
 const p=encounterState();
 scenes.show($("patientScene"), g.ended ? undefined : (p[9]));
 $("turn").textContent=g.turn+" / 4";$("ap").textContent=g.ap+" AP";$("count").textContent=g.count+" / 2";
 $("turnTrack").innerHTML=Array.from({length:4},(_,i)=>'<span class="dot '+(i<g.turn?"on":"")+'"></span>').join("");
 $("apTrack").innerHTML=Array.from({length:4},(_,i)=>'<span class="dot '+(i<g.ap?"on":"")+'"></span>').join("");
 $("status").textContent=g.ended?"진료 종료":p[1];$("stateDesc").textContent=g.ended?"최종 경과 확인":"문진 · 검사 · 처치";
 $("statecode").textContent=p[0];$("statetitle").style.color=(g.complication&&!g.recovered)||(g.turn>=3&&needsDkaStabilization()&&!g.tx.handoff)?"#ff9a9a":"";$("statetitle").textContent=p[1];$("speech").textContent=p[2];$("statehint").textContent=p[8];
 window.UGSFX?.observe(g.turn,p[5],g.ended);$("vitals").innerHTML=[["체온",p[3]+"°C"],["혈압",p[4]+" mmHg"],["심박수",p[5]+" bpm"],["호흡수",p[6]+"/min"],["SpO₂",p[7]+"%"]].map(v=>'<div><small>'+esc(v[0])+'</small><b>'+esc(v[1])+'</b></div>').join("");
 const treated=[...g.t].map(i=>T[i].title);$("flags").innerHTML=(treated.length?treated:["기록된 처치 없음"]).map(t=>"<span>"+esc(t)+"</span>").join("");
 $("journal").innerHTML=g.logs.map(item=>'<div class="entry '+(item.tone==="alert"?"alert":"")+'"><small>'+item.turn+'턴 · 진료 기록</small><strong>'+esc(item.title)+'</strong><p>'+esc(item.body)+'</p></div>').join("");
 const evid=[...g.h].map(i=>"H-"+String(i+1).padStart(2,"0")).concat([...g.x].map(i=>"LAB-"+String(i+1).padStart(2,"0")),[...g.t].map(i=>"TX-"+String(i+1).padStart(2,"0")));
 $("evidence").innerHTML=(evid.length?evid:["아직 획득한 정보가 없습니다."]).map(t=>"<span>"+esc(t)+"</span>").join("");
 const box=$("reports");box.innerHTML="";
 g.labs.forEach((r,i)=>{const btn=document.createElement("button");btn.textContent=(r.status==="pending"?"검사 대기 · ":"")+r.title+" · "+r.taken+"턴";btn.onclick=()=>openReport(i);box.appendChild(btn);});
 if(!g.labs.length)box.innerHTML='<span class="ug-hint">아직 검사한 항목이 없습니다.</span>';
 $("next").textContent=g.turn===4?("진료 종료 · 최종 소견 →"):"다음 턴 →";$("next").disabled=g.ended;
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
