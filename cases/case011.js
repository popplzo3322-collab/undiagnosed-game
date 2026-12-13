/* Interactive rules and presentation for CASE 011. */
"use strict";

const gameplay = UGGame.openCase("case-011");

const BOOK=Object.fromEntries(Object.entries(window.caseReference).map(([label,e])=>[label,e.title+"\n\n"+e.body]));

const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
let g,tab="history",bookTab="활력징후";
function reset(){UGUI.prepareCase();g=gameplay.reset({h:new Set(),r:new Set(),x:new Set(),t:new Set(),labs:[],logs:[],tx:{},ended:false,submitted:false,sbp:84,dbp:52,hr:118,rr:24,na:128,k:4.3,cr:1.3,glucose:76,lactate:3.0,crisis:false,rescue:false,verified:false,latestDialogue:"",response:"",outcome:null});tab="history";bookTab="활력징후";for(const id of ["ending","final","diagnosisForm","labmodal"])$(id).classList.add("hidden");$("intro").classList.remove("hidden");document.body.classList.add("case-intro-open");$("intro").scrollTop=0;for(const id of ["guess","plan","memo"])$(id).value="";$("submit").disabled=false;log("병동 인계","저혈압이 지속됩니다. 정맥 수액이 이미 진행 중이며 응급 대응팀에 연락한 상태입니다. 현장 혈당 76 mg/dL.");render();}
function log(title,body,tone){window.UGSFX?.log(title,body,tone);g.logs.unshift({turn:g.turn,title,body,tone:tone||""});}
function canAct(ap,test){return gameplay.can(ap,test?1:0);}
function historyVisible(i){return !!H[i];}
function history(i){if(!H[i]||!canAct(1,false)||g.h.has(i))return;gameplay.spend(1, 0, { id: "H-"+(i+1), label: H[i][0] });g.h.add(i);const h=H[i];g.latestDialogue="의료진: "+h[1]+"\n\n"+h[2]+": “"+h[3]+"”";log("문진 · "+h[0],g.latestDialogue);render();if(window.matchMedia&&window.matchMedia("(max-width:820px)").matches)$("latestDialogue").scrollIntoView({block:"nearest",behavior:"smooth"});}
function record(i){const r=R[i];if(!r||!canAct(1,false)||g.r.has(i))return;gameplay.spend(1, 0, { id: "R-"+(i+1), label: r.title });g.r.add(i);const j=g.labs.length;g.labs.push({title:r.title,sample:"의무기록",taken:g.turn,time:"기록 열람 "+TIMES[g.turn-1],status:"done",type:"record",rows:r.rows.map(x=>x.slice()),note:r.note});log("기록 열람 · "+r.title,"보관함에서 기록을 다시 확인할 수 있습니다.");render();openReport(j);}
function encounterState(){const bad=g.sbp<75,stable=g.sbp>=100;return ["S"+g.turn+" · 일반 내과 병동 · "+TIMES[g.turn-1],bad?"응급 경고 · 순환 악화":stable?"순환 안정화 · 재평가":"지속되는 저혈압",(bad?"환자의 반응이 느려지고 말초가 차가워집니다.":stable?"환자의 대답이 또렷해지고 어지럼증이 줄었습니다.":"환자는 기운이 없고 어지럽다고 말합니다.")+"\n현장 혈당 "+g.glucose+" mg/dL"+(g.response?"\n\n"+g.response:""),g.turn===1?"37.6":"37.2",g.sbp+"/"+g.dbp,String(g.hr),String(g.rr),"97","상태 변화와 기록, 검체 채취 시점을 함께 확인하세요."];}
function reportData(type){
const chem=[["Na",g.na+" mmol/L","135–145",g.na<135?"LOW":""],["K",g.k.toFixed(1)+" mmol/L","3.5–5.0"],["Glucose",g.glucose+" mg/dL","임상 상황에 따라 해석",g.glucose<70?"LOW":""],["Cr",g.cr.toFixed(1)+" mg/dL","0.5–1.1",g.cr>1.1?"HIGH":""],["BUN",Math.round(g.cr*22)+" mg/dL","7–20",g.cr*22>20?"HIGH":""]];
return ({
cbc:{rows:[["WBC","8,900 /µL","4,000–11,000"],["호중구","65%","40–70%"],["림프구","23%","20–40%"],["단핵구","6%","2–8%"],["호산구","6%","1–4%","HIGH"],["Hb","12.3 g/dL","12–16"],["혈소판","242,000 /µL","150,000–450,000"]],note:"호산구가 경미하게 증가했습니다. 단독으로 원인을 확정할 수 없습니다."},
chem:{rows:chem,note:"채혈 시점 수치입니다. 이전 수치와 치료 반응을 비교합니다."},
repeat:{rows:chem,note:"현재 채혈 결과입니다. 전해질 교정 속도, 혈당 및 신기능을 계속 추적합니다."},
hormone:{rows:[["Cortisol","1.8 µg/dL","오전 참고치 5–25 (검사실 가상 범위)","LOW"],["ACTH","5 pg/mL","7–63 (가상 범위)","LOW"]],note:"스테로이드 투여 전 검체입니다. 채혈 시각, 급성 스트레스, 약물 이력과 함께 해석합니다."},
infection:{rows:[["CRP","9.2 mg/L","<5","HIGH"],["혈액배양","배양 진행 중","최종 결과는 수일 소요"]],note:"감염을 배제할 수 없습니다. 임상 소견을 종합합니다."},
gas:{rows:[["pH",g.sbp<75?"7.30":"7.36","7.31–7.41"],["HCO₃⁻",g.sbp<75?"18 mmol/L":"21 mmol/L","22–28","LOW"],["Lactate",g.lactate.toFixed(1)+" mmol/L","0.5–2.0",g.lactate>2?"HIGH":""]],note:"관류 상태에 따른 변화가 가능합니다."},
ecg:{sample:"심전도 판독",rows:[["리듬",g.hr>100?"동성 빈맥":"동율동","현재 기록"],["ST-T","급성 허혈을 시사하는 뚜렷한 변화 없음","임상과 종합"]],note:"심전도 단독으로 심장 원인을 배제하지 않습니다."},
thyroid:{rows:[["TSH","2.3 mIU/L","0.4–4.0"],["Free T4","1.1 ng/dL","0.8–1.8"]],note:"뚜렷한 갑상선 기능 이상은 확인되지 않습니다."}
})[type];}
function testVisible(x){return x.type!=="repeat"||g.tx.steroid||g.tx.fluid||g.tx.glucose;}
function testLocked(x,i){return !testVisible(x)||(x.type==="hormone"?g.labs.some(r=>r.type==="hormone"):x.type==="repeat"?g.labs.some(r=>r.type==="repeat"&&r.taken===g.turn):g.x.has(i));}
function captureHormone(auto){if(g.labs.some(r=>r.type==="hormone"))return;const d=reportData("hormone");g.labs.push({title:"코르티솔·ACTH 검사",type:"hormone",sample:"치료 전 정맥혈",taken:g.turn,time:TIMES[g.turn-1],status:"pending",rows:[],note:"검체 접수 완료. 결과 보고 대기 중.",snapshot:d});g.x.add(2);log("검사 의뢰 · 코르티솔·ACTH",auto?"응급 투여 직전 검체를 함께 확보했습니다. 치료를 지연하지 않습니다.":"검체를 채취했습니다. 결과는 다음 진료 시점에 확인합니다.");}
function study(i){const x=X[i];if(!x||!canAct(x.cost||2,true)||testLocked(x,i))return;gameplay.spend(x.cost||2,1, { id: "LAB-"+(i+1), label: x.title });g.x.add(i);if(x.type==="hormone"){captureHormone(false);}else{g.labs.push({...reportData(x.type),title:x.title,type:x.type,sample:reportData(x.type).sample||"정맥혈",taken:g.turn,time:TIMES[g.turn-1],status:x.type==="infection"?"preliminary":"done"});if(x.type==="repeat")g.verified=!!(g.tx.steroid&&g.tx.maintenance&&g.sbp>=100&&g.glucose>=70);log("검사 · "+x.title,"검사·의무기록 보관함에서 상세 결과를 확인할 수 있습니다.");}render();openReport(g.labs.length-1);}
function treatmentVisible(t){if(t.key==="maintenance")return !!g.tx.steroid&&g.turn>g.tx.steroid;if(t.key==="education")return !!g.tx.consult&&g.sbp>=100&&g.glucose>=70;if(t.key==="rescue")return g.crisis||g.sbp<75;if(t.key==="pressor")return g.sbp<90;return true;}
function treatmentLocked(t,i){return !treatmentVisible(t)||(t.key==="glucose"||t.key==="fluid"?g.tx[t.key]===g.turn:g.t.has(i));}
function treat(i){
const t=T[i];if(!t||!canAct(t.cost||2,false)||treatmentLocked(t,i))return;gameplay.spend(t.cost||2, 0, { id: "TX-"+(i+1), label: t.title });g.t.add(i);g.tx[t.key]=g.turn;if(t.key==="fluid"&&!g.firstFluid)g.firstFluid=g.turn;let response="";
if(t.key==="fluid"){g.sbp=Math.min(g.tx.steroid?118:94,g.sbp+8);g.dbp=Math.min(72,g.dbp+5);g.hr=Math.max(86,g.hr-6);g.cr=Math.max(.8,g.cr-.1);g.lactate=Math.max(1.1,g.lactate-.4);response="0.9% 생리식염수 IV. 고령 환자의 체액 상태, 소변량과 폐울혈 여부를 평가하며 수액을 조절했습니다. 혈압이 일부 상승했습니다.";}
if(t.key==="glucose"){if(g.glucose<70){g.glucose=94;response="저혈당에 대해 정맥 포도당을 투여하고 혈당을 재확인했습니다. 혈당은 회복했지만 순환 상태와 원인은 별도 평가합니다.";}else response="현재 혈당은 교정이 필요한 수준이 아니어서 정맥 포도당 추가 투여를 보류하고 추적합니다.";}
if(t.key==="steroid"){captureHormone(true);g.sbp=Math.min(104,g.sbp+6);g.dbp+=4;g.hr=Math.max(88,g.hr-5);response="Hydrocortisone 100 mg IV 투여. 기존 등장성 수액과 감시를 계속하고, 24시간 200 mg 상당의 유지 투여를 즉시 시작하도록 지시했습니다. 투여 직후에는 혈압이 아직 충분히 회복되지 않을 수 있습니다.";}
if(t.key==="antibiotic"){response="감염원을 평가하고 필요 시 배양을 확보하며 전문팀의 경험적 정맥 항균 치료를 진행합니다. 즉각적인 혈압 변화는 없습니다. 감염 가능성과 비감염성 원인을 모두 재평가합니다.";}
if(t.key==="pressor"){if(g.sbp<90){g.sbp=Math.min(96,g.sbp+12);g.dbp+=7;response="전문팀이 체액 상태를 재평가하고 norepinephrine 정맥 투여를 조절합니다. 혈압이 일시적으로 상승하지만 원인 치료가 필요합니다.";}else response="현재 혈압을 재평가해 추가 혈압상승제 투여는 보류합니다.";}
if(t.key==="oral")response="구토와 불안정한 순환 상태에서는 경구 흡수가 불확실하므로 전문팀이 기존 경구 용량만으로 재개하는 것을 보류합니다. 유의한 상태 변화는 없습니다.";
if(t.key==="mineral")response="전문팀이 전해질과 호르몬 상태를 검토합니다. Fludrocortisone 추가 투여는 현 단계에서 보류합니다. 유의한 상태 변화는 없습니다.";
if(t.key==="maintenance"){response="Hydrocortisone 유지 투여가 중단 없이 진행 중인지 확인했습니다. 혈압, 혈당, 전해질과 체액 균형을 추적하며 경구 전환은 안정화 후 판단합니다.";}
if(t.key==="consult")response=g.tx.steroid?"내분비내과 회신: 현재 비경구 치료와 수액을 유지하고 회복 후 경구 전환 및 HPA 축 회복 평가를 계획합니다. 류마티스내과와 안전한 감량을 협의합니다.":"내분비내과 회신: 순환 불안정의 원인과 약물 이력을 검토 중입니다. 응급 치료는 검사 완료를 기다리지 않고 판단해야 합니다.";
if(t.key==="education")response="환자와 보호자에게 임의 중단을 피하고 의료진과 감량 계획을 상의하도록 설명했습니다. 급성 질환 때의 응급 복약 계획, 구토로 복용할 수 없을 때 의료기관에 연락하는 방법을 안내하고 이해 여부를 확인했습니다.";
if(t.key==="anti")response="항구토제 투여 후 구역감이 줄었습니다. 저혈압과 무력감에 대한 원인 치료는 별도로 필요합니다.";
if(t.key==="rescue"){g.rescue=true;g.sbp=Math.max(90,g.sbp);g.dbp=Math.max(54,g.dbp);g.hr=Math.min(g.hr,115);if(g.glucose<70)g.glucose=90;response="응급 대응팀이 순환 및 혈당을 안정화하고 집중치료를 준비합니다. 원인 치료와 지속 감시가 필요합니다.";}
g.response+=(g.response?"\n\n":"")+response;log(t.title,response);render();}
function openReport(i){const r=g.labs[i];if(r){const {snapshot,...visible}=r;UGReports.open({...visible,patient:"CASE 011 · 72세 여성"});}}
function release(){for(const r of g.labs)if(r.status==="pending"&&r.type==="hormone"){Object.assign(r,r.snapshot,{status:"done"});delete r.snapshot;log("검사 결과 · 코르티솔·ACTH","치료 전 채혈 결과가 도착했습니다.");}for(const r of g.labs)if(r.type==="infection"&&!r.interim&&g.turn>r.taken){r.interim=true;r.rows[1]=["혈액배양","현재까지 균 미검출","최종 결과 대기"];log("혈액배양 중간 보고","현재까지 결과를 확인할 수 있습니다. 감염을 배제하지 않습니다.");}}
function next(){if(g.ended)return;UGReports.close();if(g.turn===4){finish();return;}
if(g.tx.steroid){g.sbp=Math.min(118,g.sbp+(g.tx.fluid?14:8));g.dbp=Math.min(72,g.dbp+6);g.hr=Math.max(84,g.hr-9);g.rr=Math.max(18,g.rr-2);g.na=Math.min(136,g.na+(g.turn===3?3:2));g.cr=Math.max(.8,g.cr-.2);g.glucose=Math.min(108,g.glucose+10);g.lactate=Math.max(1.2,g.lactate-.6);}
else{g.sbp=Math.max(54,g.sbp-(g.turn===1?5:13));g.dbp=Math.max(32,g.dbp-4);g.hr=Math.min(148,g.hr+9);g.rr=Math.min(32,g.rr+2);g.na=Math.max(122,g.na-1);g.cr=Math.min(2.4,g.cr+.2);g.glucose=Math.max(48,g.glucose-(g.turn===1?4:12));g.lactate+=.8;}
gameplay.advance();g.response="";g.latestDialogue="";release();
if(g.sbp<75||g.glucose<60){g.crisis=true;log("응급 이벤트 · 순환 및 의식 악화","환자의 반응이 느려집니다. 혈압과 현장 혈당을 즉시 확인하고 응급 대응팀과 안정화하십시오.","alert");}
else log("진료 경과 · "+TIMES[g.turn-1],g.tx.steroid?"치료 반응과 혈당·체액 상태를 재평가합니다.":"초기 처치에도 저혈압과 무력감이 지속됩니다.");
render();}
function finish(){if(g.ended)return;const waiting=g.labs.some(r=>r.status==="pending");release();if(waiting){log("최종 검사 보고","최종 소견 제출 전 새 검사 결과를 확인할 수 있습니다.");render();}gameplay.endActions();$("ending").classList.remove("hidden");$("diagnosisForm").classList.remove("hidden");$("endingTitle").textContent="최종 소견";$("endingBody").textContent="문진, 의무기록, 검사와 처치 경과를 종합해 진단 및 이후 치료 방침을 선택하세요.";$("next").disabled=true;render();$("ending").scrollIntoView({behavior:"smooth",block:"start"});}
function submitFinal(){
if(!g.ended||g.submitted)return;const guess=$("guess").value,plan=$("plan").value;if(!guess||!plan){alert("진단과 이후 치료 방침을 선택해 주세요.");return;}g.submitted=true;$("submit").disabled=true;let out,title,body;
const ready=guess==="drug"&&plan==="follow"&&g.h.has(2)&&g.r.has(0)&&g.tx.steroid<=2&&g.firstFluid<=2&&g.tx.maintenance&&g.tx.consult&&g.tx.education&&g.verified&&!g.crisis&&g.sbp>=100&&g.glucose>=70;
if(ready){out="A";title="약을 끊는 방법";body="치료와 재평가가 이어졌고 정순 씨의 혈압과 전신 상태가 안정되었습니다. 전문팀은 이후 복약 및 감량 계획을 함께 마련했습니다.\n\n며칠 뒤, 퇴원을 준비하는 정순 씨는 안경을 고쳐 쓰고 설명서를 천천히 읽었습니다.\n\n“약을 먹는 방법만 알았지, 끊는 방법도 따로 있는 줄은 몰랐네요.”\n\n설명서를 접어 가방에 넣으며 웃었습니다.\n\n“다음부터는 선생님한테 먼저 물어볼게요.”";}
else if(g.tx.steroid&&g.sbp>=90&&g.glucose>=70){out="B";title=g.crisis?"다시 돌아온 아침":"다음 근무자에게";body="정순 씨의 순환 상태가 개선되었지만 추가 관찰과 치료 계획이 필요합니다. 다음 근무자가 기록을 확인하고 진료를 이어갑니다.\n\n남편은 병상 옆 의자에 앉아 아내가 다시 산책할 수 있는 날을 기다립니다.";}
else if(g.rescue||g.tx.steroid||g.tx.pressor){out="C";title="아직 끝나지 않은 밤";body="응급 대응팀이 순환 안정화를 위해 집중치료를 이어갑니다. 아직 의식과 혈압의 회복이 충분하지 않습니다.\n\n남편은 약 가방을 두 손으로 꼭 쥐고 기다립니다.";}
else{out="D";title="돌아오지 않는 기운";body="환자의 순환과 의식 상태가 악화되었습니다. 응급 대응팀이 집중치료실로 이송하여 소생술과 원인 평가를 진행합니다. 치료가 지연되어 예후가 불확실합니다.\n\n병상 옆에 놓인 가방은 그대로 남아 있습니다.";}
g.outcome=out;gameplay.complete(({"다시 돌아온 아침":"B-crisis"})[title]||out);window.UGSFX?.ending(out);$("endingTitle").textContent="ENDING "+out+" · "+title;$("endingBody").textContent=body;$("final").textContent=out==="A"?"최종 진단 · 장기간 글루코코르티코이드 복용 중단에 따른 부신 위기. 장기 스테로이드는 HPA 축을 억제할 수 있으며 갑작스러운 중단과 급성 질환은 코르티솔 부족을 유발할 수 있습니다. 알도스테론 기능은 대체로 보존되어 칼륨이 정상일 수 있습니다. 응급 비경구 호르몬 보충 및 수액, 혈당·전해질 감시가 중요합니다. 검사 결과가 나오기 전에 필요한 치료를 시작하고 안정화 후 감량 및 응급 복약 교육을 마련해야 합니다. 환자의 수치·반응·시간은 교육용 가상 설정입니다.\n\n미확진 · SEASON II / CASE 011":"";$("final").classList.toggle("hidden",out!=="A");}
const actionButton = UGUI.actionButton;
function renderActions(){
 const nav=$("tabs"),a=$("actions");nav.innerHTML="";a.innerHTML="";
 const meter=document.createElement("span");meter.className="case-action-meter";meter.textContent=g.turn+"턴 · "+TIMES[g.turn-1]+" · "+g.ap+" AP · 검사 "+g.count+"/2";nav.appendChild(meter);
 [["history","문진"],["records","의무기록"],["test","검사"],["therapy","처치"]].forEach(pair=>{
  const btn=document.createElement("button");btn.textContent=pair[1];btn.className=tab===pair[0]?"active":"";btn.setAttribute("aria-pressed",String(tab===pair[0]));
  btn.onclick=()=>{tab=pair[0];renderActions()};nav.appendChild(btn);
 });
 const dialogue=$("latestDialogue");dialogue.textContent=g.latestDialogue||"";dialogue.classList.toggle("hidden",!g.latestDialogue||tab!=="history"||g.ended);
 if(g.ended)return;
 if(tab==="history")H.forEach((h,i)=>{if(!historyVisible(i))return;a.appendChild(actionButton("H-"+String(i+1).padStart(2,"0")+" · "+h[0],h[1],1,!canAct(1,false)||g.h.has(i),()=>history(i)));});
 if(tab==="records")R.forEach((r,i)=>{a.appendChild(actionButton("R-"+String(i+1).padStart(2,"0")+" · "+r.title,r.desc,1,!canAct(1,false)||g.r.has(i),()=>record(i)));});
 if(tab==="test")X.forEach((x,i)=>{if(!testVisible(x))return;a.appendChild(actionButton("LAB-"+String(i+1).padStart(2,"0")+" · "+x.title,x.desc,x.cost||2,!canAct(x.cost||2,true)||testLocked(x,i),()=>study(i)));});
 if(tab==="therapy")T.forEach((t,i)=>{
  if(!treatmentVisible(t))return;
  a.appendChild(actionButton("TX-"+String(i+1).padStart(2,"0")+" · "+t.title,t.desc,t.cost||2,!canAct(t.cost||2,false)||treatmentLocked(t,i),()=>treat(i)));
 });
}
function renderBook(){UGUI.referenceBook($("books"), $("book"), BOOK, bookTab, key => {bookTab=key;renderBook();});}
function render(){
 const p=encounterState();$("turn").textContent=g.turn+" / 4 · "+TIMES[g.turn-1];$("ap").textContent=g.ap+" AP";$("count").textContent=g.count+" / 2";
 $("turnTrack").innerHTML=Array.from({length:4},(_,i)=>'<span class="dot '+(i<g.turn?"on":"")+'"></span>').join("");
 $("apTrack").innerHTML=Array.from({length:4},(_,i)=>'<span class="dot '+(i<g.ap?"on":"")+'"></span>').join("");
 $("status").textContent=g.ended?"진료 종료":p[1];$("stateDesc").textContent=g.ended?"최종 경과 확인":"문진 · 검사 · 처치";
 $("statecode").textContent=p[0];$("statetitle").style.color=(g.sbp<75)?"#ff9a9a":"";$("statetitle").textContent=p[1];$("speech").textContent=p[2];$("statehint").textContent=p[8];
 window.UGSFX?.observe(g.turn,p[5],g.ended);$("vitals").innerHTML=[["체온",p[3]+"°C"],["혈압",p[4]+" mmHg"],["심박수",p[5]+" bpm"],["호흡수",p[6]+"/min"],["SpO₂",p[7]+"%"],["현장 혈당",g.glucose+" mg/dL"]].map(v=>'<div><small>'+esc(v[0])+'</small><b>'+esc(v[1])+'</b></div>').join("");
 const treated=[...g.t].map(i=>T[i].title);$("flags").innerHTML=(treated.length?treated:["기록된 처치 없음"]).map(t=>"<span>"+esc(t)+"</span>").join("");
 $("journal").innerHTML=g.logs.map(item=>'<div class="entry '+(item.tone==="alert"?"alert":"")+'"><small>'+item.turn+'턴 · '+TIMES[item.turn-1]+'</small><strong>'+esc(item.title)+'</strong><p>'+esc(item.body)+'</p></div>').join("");
 const evid=[...g.h].map(i=>"H-"+String(i+1).padStart(2,"0")).concat([...g.r].map(i=>"R-"+String(i+1).padStart(2,"0")),[...g.x].map(i=>"LAB-"+String(i+1).padStart(2,"0")),[...g.t].map(i=>"TX-"+String(i+1).padStart(2,"0")));
 $("evidence").innerHTML=(evid.length?evid:["아직 획득한 정보가 없습니다."]).map(t=>"<span>"+esc(t)+"</span>").join("");
 const box=$("reports");box.innerHTML="";
 g.labs.forEach((r,i)=>{const btn=document.createElement("button");btn.textContent=(r.status==="pending"?"검사 대기 · ":r.status==="preliminary"?"중간 보고 · ":"")+r.title+" · "+r.taken+"턴";btn.onclick=()=>openReport(i);box.appendChild(btn);});
 if(!g.labs.length)box.innerHTML='<span class="ug-hint">아직 열람하거나 검사한 항목이 없습니다.</span>';
 $("next").textContent=g.turn===4?"진료 종료 · 최종 소견 →":"다음 턴 · "+TIMES[g.turn]+" →";$("next").disabled=g.ended;
 renderActions();renderBook();
}

$("start").onclick=()=>{window.UGSFX?.begin();$("intro").classList.add("hidden");document.body.classList.remove("case-intro-open");window.scrollTo(0,0)};
$("reset").onclick=reset;$("replay").onclick=reset;$("next").onclick=next;$("submit").onclick=submitFinal;
reset();

gameplay.connect({
  openReasoningReport: openReport,
  useState: state => { g = state; },
  render,
  renderBook,
  getView: () => ({ tab, bookTab }),
  setView: view => { tab = view.tab; bookTab = view.bookTab; }
});
