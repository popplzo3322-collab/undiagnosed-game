/* Interactive rules and presentation for CASE 006. */
"use strict";

const gameplay = UGGame.openCase("case-006");
const scenes = createLegacySceneView("case006SceneImages", { endings: { A: 6, B: 7, C: 8, D: 9, "D-systemic-complications": 10 } });

const BOOK=Object.fromEntries(Object.entries(window.caseReference).map(([label, entry])=>[label, entry.title+"\n\n"+entry.body]));

const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
let g,tab="history",bookTab="활력징후";
function reset(){UGUI.prepareCase();scenes.showEnding($("endingScene"));
 g=gameplay.reset({h:new Set(),x:new Set(),t:new Set(),labs:[],logs:[],tx:{},ended:false,submitted:false,response:""});
 tab="history";bookTab="활력징후";
 $("intro").classList.remove("hidden");$("intro").scrollTop=0;$("ending").classList.add("hidden");$("final").classList.add("hidden");
 $("diagnosisForm").classList.add("hidden");$("labmodal").classList.add("hidden");
 $("guess").value="";$("memo").value="";$("final").textContent="";$("submit").disabled=false;
 log("응급실 기록","왼쪽 경골 골절 정복 및 부목 고정 이후 통증이 재발했습니다. 왼발은 따뜻하고 발등 맥박이 촉지됩니다.");render();
}
function log(title,body,tone){window.UGSFX?.log(title,body,tone);g.logs.unshift({turn:g.turn,title,body,tone:tone||""});}
function canAct(ap,test){return gameplay.can(ap,test?1:0);}
function encounterState(){
 const symptoms=[
  ["다시 심해진 통증","가만히 있어도 종아리 통증이 점점 심해집니다.",102,20],
  ["새로 생긴 저림","“엄지랑 둘째 발가락 사이가 찌릿해요.”",109,22],
  ["발가락에 힘이 빠짐","저림이 뚜렷해지고 발가락을 들어 올리기 어렵습니다.",114,23],
  ["둔해지는 감각","“이제 만지는 것도 왼발은 좀 둔해요.”",116,24]
 ];
 const [title,speech,hr,rr]=symptoms[g.turn-1];
 const observation=g.surgeryTurn?"응급 감압 수술로 이어졌습니다.":"진료 중 직접 확인한 증상과 검사만 공개됩니다.";
 return ["S"+g.turn+" · 골절 후 경과",g.surgeryTurn?"응급 수술":title,(g.surgeryTurn?"응급 감압 수술 후 경과를 관찰합니다.":speech)+(g.response?"\n\n"+g.response:""),"36.8","124/72",hr,rr,99,observation];
}
function history(i){
 if(!H[i]||!canAct(2,false)||g.h.has(i))return;
 gameplay.spend(2, 0, { id: "H-"+(i+1), label: H[i][0] });g.h.add(i);log("문진 · "+H[i][0],H[i][1]);render();
}
function reportData(type){
 const turn=g.turn, index=turn-1;
 const all={
  exam:{sample:"왼쪽 하지",rows:[["종아리","팽팽함","반대쪽과 비교"],["엄지발가락 수동 굴곡","앞쪽 종아리 통증이 크게 증가","수동 신장 소견"]],note:"진찰자가 발가락을 움직일 때 통증이 악화됩니다."},
  neuro:{sample:"왼쪽 하지",rows:[["발등 맥박","촉지됨","반대쪽과 비교"],["첫째·둘째 발가락 사이 감각",turn>=2?"감소":"보존","좌우 감각 비교"],["발가락 신전 근력",turn>=3?"저하":"보존","좌우 운동 비교"]],note:"신경·혈관 소견은 진료 턴에 따라 바뀔 수 있습니다."},
  blood:{sample:"정맥혈",rows:[["WBC",[10.8,10.9,11,11][index]+" ×10³/µL","4.0–11.0"],["Hb",[14.5,14.5,14.4,14.4][index]+" g/dL","13–17"],["혈소판",[247,247,245,245][index]+" ×10³/µL","150–450"],["Na⁺","139 mmol/L","135–145"],["K⁺",[4.1,4.2,4.4,4.6][index]+" mmol/L","3.5–5.0"],["크레아티닌","0.9 mg/dL","0.7–1.3"],["CK",[160,230,410,780][index]+" U/L","40–250",turn>=3?"HIGH":""]],note:"채혈 시점의 수치입니다. CK는 골격근 손상에 따라 상승할 수 있습니다."},
  xray:{sample:"경골 단순 방사선 영상",rows:[["골절 정렬","정복 직후와 비교해 유지","이전 영상과 비교"]],note:"골절 정렬을 확인했습니다."},
  pressure:{sample:"왼쪽 종아리 전방 구획",rows:[["구획압","52 mmHg","측정값"],["동시 이완기 혈압","72 mmHg","측정값"],["차이(ΔP)","20 mmHg","이완기 혈압 − 구획압","LOW"]],note:"진찰 소견과 함께 해석합니다."}
 };
 return all[type];
}
function testVisible(x){
 return x.type!=="pressure"||!!g.tx.consult;
}
function testLocked(x,i){
 if(!testVisible(x))return true;
 return (g.x.has(i)&&(x.type!=="blood"&&x.type!=="neuro"||g.labs.some(l=>l.type===x.type&&l.taken===g.turn)));
}
function study(i){
 const x=X[i];if(!x||!canAct(x.cost||2,true)||testLocked(x,i))return;
 gameplay.spend(x.cost||2,1, { id: "LAB-"+(i+1), label: x.title });g.x.add(i);
 g.labs.push({...reportData(x.type),title:x.title,type:x.type,taken:g.turn});
 log("검사 결과 · "+x.title,"검사 결과 보관함에서 상세 소견을 열 수 있습니다.");render();openReport(g.labs.length-1);
}
function canOperate(){return !!(g.tx.release&&g.tx.consult&&(g.x.has(0)||g.x.has(4)));}
function treat(i){
 const t=T[i];if(!t||!canAct(t.cost,false)||g.t.has(i)||(t.key==="surgery"&&!canOperate()))return;
 if(t.key==="surgery"){g.surgeryTurn=g.turn;g.t.add(i);g.tx.surgery=g.turn;g.response=(g.response?g.response+"\n\n":"")+"정형외과 수술 회신: 응급 감압술을 진행했습니다. 수술 후 통증·감각·운동 기능을 추적합니다. 기능 회복 여부는 최종 경과에서 평가합니다.";log(t.title,"응급 감압술 시행. 수술 후 신경·혈관 상태와 통증을 재평가합니다.");finish();return;}
 gameplay.spend(t.cost, 0, { id: "TX-"+(i+1), label: t.title });g.t.add(i);g.tx[t.key]=g.turn;
 const responses={
  analgesia:"통증이 잠시 줄어도 종아리 안쪽의 압박감은 남아 있습니다.",
  release:"외부에서 조이는 느낌은 줄었지만 깊은 종아리 통증이 지속됩니다.",
  consult:(g.x.has(0)?"정형외과 회신: 확보된 하지 진찰 소견을 검토했습니다. 외부 압박 해제 후 지속되는 소견을 고려해 응급 감압 필요성을 판단합니다.":"정형외과 회신: 외상 및 통증 경과를 재평가했습니다. 직접 확보된 진찰 근거가 부족하면 구획압 측정을 통해 추가 평가할 수 있습니다.")
 };
 g.response=(g.response?g.response+"\n\n":"")+responses[t.key];log(t.title,responses[t.key]);render();
}
function openReport(i){const r=g.labs[i];if(!r)return;UGReports.open({...r,patient:"CASE 006 · 28세 남성",});}
function finish(){
 if(g.ended)return;
 gameplay.endActions();
 $("ending").classList.remove("hidden");$("diagnosisForm").classList.remove("hidden");
 $("endingTitle").textContent="최종 소견";
 $("endingBody").textContent=g.surgeryTurn?"응급 감압 수술을 진행했습니다. 진료 기록을 바탕으로 최종 진단을 제출하세요.":"진료가 끝났습니다. 확보한 소견으로 최종 진단을 제출하세요.";
 render();$("ending").scrollIntoView({behavior:"smooth",block:"start"});
}
function prolongedCompression(){return !g.surgeryTurn&&!g.tx.release&&!g.tx.consult;}
function submitFinal(){
 if(!g.ended||g.submitted)return;
 const guess=$("guess").value;if(!guess){alert("최종 진단을 선택해 주세요.");return;}
 g.submitted=true;$("submit").disabled=true;
 const correct=guess==="compartment";
 const saved=correct&&g.surgeryTurn&&g.tx.consult<=3&&(g.surgeryTurn-g.tx.consult)<=2;
 const fatal=prolongedCompression();
 const grade=saved?"A":g.surgeryTurn?(correct?"B":"C"):"D";const endingId=fatal?"D-systemic-complications":grade;gameplay.complete(endingId);scenes.showEnding($("endingScene"), endingId);window.UGSFX?.ending(grade);
 $("endingTitle").textContent="ENDING "+grade+" · "+(fatal?"늦게 도착한 기록":saved?"기능 보존":g.surgeryTurn?(correct?"늦은 감압":"감압 후 진단 불일치"):"수술 지연");
 $("endingBody").textContent=fatal
 ?"외부 압박을 풀거나 응급 수술 평가로 이어지지 않은 채 진료가 끝났습니다. 이후 수 시간에 걸쳐 다리 근육의 손상이 진행되었습니다. 뒤늦은 감압과 집중치료에도 광범위한 근육 손상과 급성 신장 손상으로 심각한 전해질 이상이 지속되었습니다. 환자는 다음 날 치명적인 부정맥으로 사망했습니다. 의료진은 처음 발가락의 힘이 떨어졌다고 기록된 시점을 다시 확인했습니다."
 :saved?"응급 감압 후 발가락 운동과 감각이 회복됩니다.":g.surgeryTurn?(correct?"감압술을 시행했지만 이 환자에게는 발가락 감각 저하와 근력 약화가 남았습니다.":"감압술은 시행했지만 보고한 진단이 수술 소견과 일치하지 않습니다."):"환자의 상태가 악화되어 추가적인 응급 평가와 치료가 필요합니다. 초기 진료에서는 필요한 수술이 이루어지지 않았습니다.";
 $("final").textContent=saved?"최종 진단 · 경골 골절 후 급성 구획증후군. 악화하는 통증, 수동 신장 통증과 감각 변화가 단서였습니다. 발등 맥박이 잡히거나 초기 CK가 정상이어도 구획증후군이 진행될 수 있습니다.":"";$("final").classList.toggle("hidden",!(saved));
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
 if(tab==="history")H.forEach((h,i)=>{a.appendChild(actionButton("H-"+String(i+1).padStart(2,"0")+" · "+h[0],"환자 문진",2,!canAct(2,false)||g.h.has(i),()=>history(i)));});
 if(tab==="test")X.forEach((x,i)=>{if(!testVisible(x))return;a.appendChild(actionButton("LAB-"+String(i+1).padStart(2,"0")+" · "+x.title,x.desc,x.cost||2,!canAct(x.cost||2,true)||testLocked(x,i),()=>study(i)));});
 if(tab==="therapy")T.forEach((t,i)=>{
  if(t.key==="surgery"&&!canOperate())return;
  a.appendChild(actionButton("TX-"+String(i+1).padStart(2,"0")+" · "+t.title,t.desc,t.cost,!canAct(t.cost,false)||g.t.has(i),()=>treat(i)));
 });
}
function renderBook(){UGUI.referenceBook($("books"), $("book"), BOOK, bookTab, key => {bookTab=key;renderBook();});}
function render(){
 const p=encounterState();
 scenes.show($("patientScene"), g.ended ? undefined : Math.min(g.turn + 1, 4));
 // The surgery action advances immediately to the final assessment.
 if (!g.submitted) scenes.show($("endingScene"), g.ended && g.surgeryTurn ? 5 : undefined);
 $("turn").textContent=g.turn+" / 4";$("ap").textContent=g.ap+" AP";$("count").textContent=g.count+" / 2";
 $("turnTrack").innerHTML=Array.from({length:4},(_,i)=>'<span class="dot '+(i<g.turn?"on":"")+'"></span>').join("");
 $("apTrack").innerHTML=Array.from({length:4},(_,i)=>'<span class="dot '+(i<g.ap?"on":"")+'"></span>').join("");
 $("status").textContent=g.ended?"진료 종료":p[1];$("stateDesc").textContent=g.ended?"최종 경과 확인":"문진 · 검사 · 처치";
 $("statecode").textContent=p[0];$("statetitle").textContent=p[1];$("speech").textContent=p[2];$("statehint").textContent=!g.ended&&g.turn>=3&&prolongedCompression()
  ?"감각과 근력 저하가 진행됩니다. 외부 압박을 해제하고 응급 수술 평가를 지연하지 않아야 합니다."
  :p[8];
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
