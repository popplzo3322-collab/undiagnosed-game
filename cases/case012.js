/* Interactive rules and presentation for CASE 012. */
"use strict";

const gameplay = UGGame.openCase("case-012");

const BOOK=Object.fromEntries(Object.entries(window.caseReference).map(([label,e])=>[label,e.title+"\n\n"+e.body]));

const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
let g,tab="history",bookTab="활력징후";
function reset(){UGUI.prepareCase();g=gameplay.reset({h:new Set(),r:new Set(),x:new Set(),t:new Set(),labs:[],logs:[],tx:{},ended:false,submitted:false,p:.9,k:2.8,mg:1.2,cr:.9,glucose:146,na:134,spo2:95,sbp:96,dbp:62,hr:132,rr:30,gcs:12,crisis:false,rescue:false,verified:false,latestDialogue:"",response:"",outcome:null});tab="history";bookTab="활력징후";for(const id of ["ending","final","diagnosisForm","labmodal"])$(id).classList.add("hidden");$("intro").classList.remove("hidden");document.body.classList.add("case-intro-open");$("intro").scrollTop=0;for(const id of ["guess","plan","memo"])$(id).value="";$("submit").disabled=false;log("응급실 인계","산소 공급, 심장 감시 및 기도 평가가 진행 중입니다. 의식이 회복되기 전에는 경구 섭취를 보류하고 응급팀과 재평가합니다.");render();}
function log(title,body,tone){window.UGSFX?.log(title,body,tone);g.logs.unshift({turn:g.turn,title,body,tone:tone||""});}
function canAct(ap,test){return gameplay.can(ap,test?1:0);}
function historyVisible(i){return !!H[i]&&(i<5||g.gcs>=14&&(i!==8||g.turn>=3));}
function history(i){if(!historyVisible(i)||!canAct(1,false)||g.h.has(i))return;gameplay.spend(1, 0, { id: "H-"+(i+1), label: H[i][0] });g.h.add(i);const h=H[i];g.latestDialogue="의료진: "+h[1]+"\n\n"+h[2]+": “"+h[3]+"”";log("문진 · "+h[0],g.latestDialogue);render();if(window.matchMedia&&window.matchMedia("(max-width:820px)").matches)$("latestDialogue").scrollIntoView({block:"nearest",behavior:"smooth"});}
function record(i){const r=R[i];if(!r||!canAct(1,false)||g.r.has(i))return;gameplay.spend(1, 0, { id: "R-"+(i+1), label: r.title });g.r.add(i);const j=g.labs.length;g.labs.push({title:r.title,sample:"의무·인계 기록",taken:g.turn,time:TIMES[g.turn-1],status:"done",type:"record",rows:r.rows.map(x=>x.slice()),note:r.note});log("기록 열람 · "+r.title,"보관함에서 기록을 다시 확인할 수 있습니다.");render();openReport(j);}
function encounterState(){const bad=g.gcs<10||g.spo2<90,stable=g.gcs>=14&&g.p>=1.8&&g.k>=3.3&&g.mg>=1.6;return ["S"+g.turn+" · "+(g.turn<3?"응급실":"입원 진료")+" · "+TIMES[g.turn-1],bad?"응급 경고 · 호흡 및 의식 악화":stable?"의식 회복 · 영양 및 대사 추적":"의식 저하 및 전신 쇠약",(bad?"환자의 반응이 감소하고 호흡이 불안정해집니다.":stable?"환자가 질문에 대답할 수 있습니다. 근력과 호흡을 재평가합니다.":g.gcs>=14?"환자가 질문에 대답하기 시작했지만 몸에 힘이 없다고 말합니다.":"환자는 눈을 뜨기도 하지만 질문에 대한 대답이 느립니다.")+"\nGCS "+g.gcs+"/15 · 산소 공급 중"+(g.response?"\n\n"+g.response:""),"36.2",g.sbp+"/"+g.dbp,String(g.hr),String(g.rr),String(g.spo2),"문진, 현장 기록 및 검사 결과를 종합하세요."]; }
function reportData(type){const chem=[["Na",g.na+" mmol/L","135–145",g.na<135?"LOW":""],["K",g.k.toFixed(1)+" mmol/L","3.5–5.0",g.k<3.5?"LOW":""],["Glucose",g.glucose+" mg/dL","임상 상황에 따라 해석"],["Cr",g.cr.toFixed(1)+" mg/dL","0.7–1.3"]];const electro=[["인산염 (P)",g.p.toFixed(1)+" mg/dL","2.5–4.5",g.p<2.5?"LOW":""],["Mg",g.mg.toFixed(1)+" mg/dL","1.7–2.4",g.mg<1.7?"LOW":""],["K",g.k.toFixed(1)+" mmol/L","3.5–5.0",g.k<3.5?"LOW":""],["이온화 Ca","1.14 mmol/L","1.12–1.32"]];return ({
cbc:{rows:[["WBC","7,600 /µL","4,000–11,000"],["호중구","67%","40–70%"],["림프구","24%","20–40%"],["단핵구","6%","2–8%"],["호산구","3%","1–4%"],["Hb","12.1 g/dL","13–17","LOW"],["혈소판","196,000 /µL","150,000–450,000"]],note:"경미한 빈혈 소견. 단독으로 의식 변화의 원인을 확정하지 않습니다."},
chem:{rows:chem,note:"기본 혈액화학에는 인산염과 마그네슘이 포함되지 않습니다."},
electro:{rows:electro,note:"채혈 시점 수치입니다. 전해질 변화와 임상 상태를 함께 해석합니다."},
repeat:{rows:electro.concat([chem[3],chem[2]]),note:"현재 채혈 결과입니다. 보충 효과 및 재감소 여부를 추적합니다."},
ecg:{sample:"심전도 판독",rows:[["리듬",g.hr>100?"동성 빈맥":"동율동","현재 리듬"],["QTc",g.k<3.2||g.mg<1.5?"490 ms":"445 ms","남성 일반 참고 <450 ms"],["T/U파",g.k<3.2?"T파 평탄화 및 U파 관찰":"뚜렷한 이상 없음","전해질 및 임상과 종합"]],note:"전해질 이상은 부정맥 위험을 높일 수 있습니다."},
gas:{rows:[["pH","7.35","7.31–7.41 (정맥혈)"],["HCO₃⁻","21 mmol/L","22–28","LOW"],["Lactate",g.gcs<10?"4.2 mmol/L":"2.8 mmol/L","0.5–2.0","HIGH"],["β-hydroxybutyrate","0.5 mmol/L","임상과 종합"]],note:"뚜렷한 케톤산증 소견은 없습니다."},
xray:{sample:"흉부 방사선 판독",rows:[["폐야","경미한 양측 간질성 음영","체액 상태와 종합"],["심장","뚜렷한 심비대 없음","임상과 종합"],["국소 침윤","뚜렷하지 않음","감염 배제 불가"]],note:"호흡근 기능 저하 등 영상으로 확인하기 어려운 원인도 고려합니다."},
ct:{sample:"비조영 뇌 CT 판독",rows:[["출혈","뚜렷한 급성 두개내 출혈 없음","급성 허혈은 초기 CT로 배제 불가"],["종괴 효과","없음","임상 신경학적 평가 병행"]],note:"의식 변화의 대사성·구조적 원인을 함께 고려합니다."},
infection:{rows:[["CRP","4.3 mg/L","<5"],["감염원 평가","뚜렷한 국소 감염 증상 없음","필요 시 추가 검사"]],note:"정상 염증 지표만으로 감염을 배제하지 않습니다."}
})[type];}
function testVisible(x){return x.type!=="repeat"||!!g.tx.replace;}
function testLocked(x,i){return !testVisible(x)||(x.type==="repeat"?g.labs.some(r=>r.type==="repeat"&&r.taken===g.turn):g.x.has(i));}
function study(i){const x=X[i];if(!x||!canAct(x.cost||2,true)||testLocked(x,i))return;gameplay.spend(x.cost||2,1, { id: "LAB-"+(i+1), label: x.title });g.x.add(i);const d=reportData(x.type);g.labs.push({...d,title:x.title,type:x.type,sample:d.sample||"정맥혈",taken:g.turn,time:TIMES[g.turn-1],status:"done"});if(x.type==="repeat")g.verified=!!(g.tx.replace&&g.tx.nutrition&&g.tx.vitamin&&g.p>=2.0&&g.k>=3.4&&g.mg>=1.6&&g.gcs>=14);log("검사 결과 · "+x.title,"검사·의무기록 보관함에서 상세 결과를 확인할 수 있습니다.");render();openReport(g.labs.length-1);}
function treatmentVisible(t){if(t.key==="replace")return g.x.has(2)||g.x.has(8);if(t.key==="rescue")return g.crisis||g.gcs<10;if(t.key==="social")return g.gcs>=14&&g.turn>=3;if(t.key==="resume")return !!(g.tx.nutrition&&g.tx.vitamin&&g.tx.replace&&g.gcs>=14&&g.p>=2.0&&g.k>=3.4&&g.mg>=1.6);return true;}
function treatmentLocked(t,i){return !treatmentVisible(t)||(t.key==="replace"?g.tx.replace===g.turn:g.t.has(i));}
function treat(i){const t=T[i];if(!t||!canAct(t.cost||2,false)||treatmentLocked(t,i))return;gameplay.spend(t.cost||2, 0, { id: "TX-"+(i+1), label: t.title });g.t.add(i);g.tx[t.key]=g.turn;let response="";
if(t.key==="support"){g.spo2=Math.min(98,g.spo2+2);response="기도 보호 능력, 산소 공급 및 지속 심전도 감시를 재평가했습니다. 의식이 불안정하면 경구 섭취를 피하고 응급팀과 호흡 지원 필요성을 평가합니다.";}
if(t.key==="replace"){if(!g.firstReplace)g.firstReplace=g.turn;g.p=Math.min(3.0,g.p+.7);g.k=Math.min(4.0,g.k+.4);g.mg=Math.min(2.0,g.mg+.3);g.verified=false;response="전문팀이 인산염(인산염 제제), 칼륨(염화칼륨), 마그네슘(황산마그네슘)을 검사·신기능 및 심전도에 따라 정맥 보충하고 주입 속도와 재검 계획을 정했습니다. 수치는 부분적으로 호전됩니다. 고정 용량 처방을 가정하지 않습니다.";}
if(t.key==="vitamin")response="티아민(Thiamine, 비타민 B1) 정맥 투여를 시작하고 결핍 위험에 따른 추가 보충을 계획했습니다. 영양 재개 전과 이후의 대사 상태를 관리합니다.";
if(t.key==="nutrition")response="영양지원팀과 급격한 열량·탄수화물 증가를 피하고, 심한 전해질 결핍을 먼저 교정하는 계획을 마련했습니다. 의식과 연하 안전을 확인할 때까지 경구 섭취를 보류하며, 안정화 이후 소량부터 단계적으로 공급합니다.";
if(t.key==="full"){response="현재 전해질 이상과 의식 상태 때문에 의료진은 무리한 식사량 증량을 보류했습니다. 환자 상태에 유의한 변화는 없습니다.";}
if(t.key==="dextrose"){response="현재 저혈당이 확인되지 않아 포도당 수액의 일률적 추가는 보류합니다. 탄수화물 공급량과 대사 상태를 함께 고려합니다.";}
if(t.key==="diuretic")response="경미한 부종이 있지만 저혈압 및 전해질 소실 위험을 평가해 일률적인 이뇨제 투여는 보류합니다. 체액 균형을 추적합니다.";
if(t.key==="antibiotic")response="감염원과 임상 상태를 검토했습니다. 뚜렷한 감염 근거는 아직 부족해 전문팀이 항균제 필요성을 재평가합니다. 즉각적인 변화는 없습니다.";
if(t.key==="consult")response="영양지원팀 회신: 전해질·신기능·체액 및 비타민 상태를 빈번히 확인하고, 안전한 공급 경로와 단계적 영양 증량 계획을 세웁니다.";
if(t.key==="social")response="의료사회복지팀과 주민센터 복지담당자가 환자의 동의를 바탕으로 식사 지원, 긴급복지 상담, 퇴원 뒤 연락 및 외래 추적 계획을 논의합니다.";
if(t.key==="rescue"){g.rescue=true;g.spo2=Math.max(94,g.spo2);g.gcs=Math.max(11,g.gcs);g.sbp=Math.max(90,g.sbp);g.hr=Math.min(125,g.hr);response="응급팀이 호흡 및 순환을 안정화하고 집중치료를 이어갑니다. 전해질 및 영양 관련 원인 치료는 별도로 계속해야 합니다.";}
if(t.key==="resume")response="안정화된 전해질과 연하 상태를 전문팀이 확인했습니다. 비타민과 전해질 보충을 계속하며 영양을 낮은 수준부터 재개하고 추적 결과에 따라 천천히 증량합니다.";
g.response+=(g.response?"\n\n":"")+response;log(t.title,response);render();}
function openReport(i){const r=g.labs[i];if(r)UGReports.open({...r,patient:"CASE 012 · 43세 남성"});}
function next(){if(g.ended)return;UGReports.close();if(g.turn===4){finish();return;}
if(g.tx.replace){const controlled=g.tx.nutrition&&g.tx.vitamin;g.p=Math.max(.6,Math.min(3.0,g.p+(controlled?.5:.2)));g.k=Math.max(2.4,Math.min(4.1,g.k+(controlled?.3:.1)));g.mg=Math.max(1,Math.min(2.1,g.mg+(controlled?.2:.1)));g.gcs=Math.min(15,g.gcs+2);g.spo2=Math.min(98,g.spo2+1);g.hr=Math.max(88,g.hr-12);g.rr=Math.max(18,g.rr-3);g.sbp=Math.min(112,g.sbp+5);g.dbp=Math.min(70,g.dbp+3);}
else{g.p=Math.max(.4,g.p-.15);g.k=Math.max(2.0,g.k-.2);g.mg=Math.max(.7,g.mg-.1);g.gcs=Math.max(7,g.gcs-2);g.spo2=Math.max(85,g.spo2-2);g.hr=Math.min(150,g.hr+7);g.rr=Math.min(34,g.rr+2);g.sbp=Math.max(70,g.sbp-8);}
gameplay.advance();g.response="";g.latestDialogue="";
if(g.gcs<10||g.spo2<90||g.k<2.5){g.crisis=true;log("응급 이벤트 · 호흡 및 심장 리듬 위험","환자의 의식 및 호흡 상태가 악화됩니다. 응급 대응팀이 즉시 평가하며 집중치료가 필요합니다.","alert");}
else log("진료 경과 · "+TIMES[g.turn-1],g.gcs>=14?"환자가 대답할 수 있게 되었습니다. 직접 문진과 추적 평가가 가능합니다.":"전신 쇠약과 의식 변화가 지속됩니다.");
render();}
function finish(){if(g.ended)return;gameplay.endActions();$("ending").classList.remove("hidden");$("diagnosisForm").classList.remove("hidden");$("endingTitle").textContent="최종 소견";$("endingBody").textContent="발견 당시 상황, 생활환경, 검사와 처치 경과를 종합해 진단 및 이후 치료 방침을 선택하세요.";render();$("ending").scrollIntoView({behavior:"smooth",block:"start"});}
function submitFinal(){if(!g.ended||g.submitted)return;const guess=$("guess").value,plan=$("plan").value;if(!guess||!plan){alert("진단과 이후 치료 방침을 선택해 주세요.");return;}g.submitted=true;$("submit").disabled=true;let out,title,body;const ready=guess==="refeed"&&plan==="follow"&&g.h.has(3)&&g.h.has(5)&&g.firstReplace<=1&&g.tx.vitamin<=2&&g.tx.nutrition<=2&&g.tx.consult&&g.tx.social&&g.tx.resume&&g.verified&&!g.crisis&&g.gcs>=14;
if(ready){out="A";title="약속했던 전화";body="며칠 뒤 성진 씨는 일반 병동에서 의료진의 관리 아래 조금씩 식사량을 늘려가고 있었습니다. 혈액검사 수치도 점차 안정되었습니다.\n\n병상 옆에 놓인 휴대전화가 울렸습니다.\n\n“김성진 선생님, 주민센터입니다. 몸은 좀 괜찮으세요?”\n\n성진 씨는 잠시 말을 잇지 못했습니다.\n\n“네… 이제 좀 괜찮습니다.”\n\n“퇴원하시면 생활 지원 문제도 같이 알아봐요. 식사 문제도요.”\n\n전화를 끊기 전 성진 씨가 조용히 말했습니다.\n\n“그날 찾아와 주셔서 감사합니다.”\n\n그날 저녁, 성진 씨는 의료진이 준비한 식사를 천천히 먹기 시작했습니다.\n\n내일은 다시 전화가 올 것입니다.";}
else if(g.tx.replace&&g.gcs>=14){out="B";title="아직 남은 약속";body="성진 씨의 의식과 호흡 상태는 개선됐습니다. 하지만 대사 상태와 영양 공급, 퇴원 이후 생활에 대한 계획은 더 확인해야 합니다.\n\n복지담당자는 의료진에게 연락처를 남겼습니다. 성진 씨가 다시 집으로 돌아갈 때 혼자 남겨지지 않기를 바랐습니다.";}
else if(g.rescue||g.tx.replace){out="C";title="다시 기다리는 전화";body="환자는 집중치료를 받으며 호흡과 순환 상태를 회복하기 위한 치료를 이어갑니다. 원인 평가와 영양 관리가 아직 충분하지 않습니다.\n\n복지담당자는 병원에서 소식이 오기를 기다립니다.";}
else{out="D";title="응답 없는 하루";body="의식과 호흡 상태가 악화되어 환자는 응급 소생 및 집중치료를 받게 되었습니다. 원인 치료가 지연되어 예후가 불확실합니다.\n\n그날 찾아간 사람은 자신의 연락처를 남기고 조용히 병원을 나섰습니다. 안부를 묻는 일은 아직 끝나지 않았습니다.";}
g.outcome=out;gameplay.complete(out);window.UGSFX?.ending(out);$("endingTitle").textContent="ENDING "+out+" · "+title;$("endingBody").textContent=body;$("final").textContent=out==="A"?"최종 진단 · 재급식증후군(Refeeding syndrome). 장기간 섭취 부족 뒤 열량 공급이 재개되면 인슐린 및 대사 변화로 인산염·칼륨·마그네슘의 세포 내 이동과 이용이 증가하고 티아민 요구량이 증가합니다. 심한 결핍은 호흡근 약화, 의식 변화, 부정맥과 장기 기능 장애를 일으킬 수 있습니다. 이 가상 환자에서는 영양 이력과 현저한 전해질 이상 및 장기 증상이 주요 판단 근거이며, 재급식 전 채혈값은 없어 감소율을 직접 계산할 수 없습니다. 심한 전해질 결핍을 교정하고 티아민과 단계적 영양 공급, 추적 감시가 필요합니다. 환자를 발견하고 구조한 복지담당자는 치료의 출발점을 만들었습니다.\n\n미확진 · SEASON II / CASE 012":"";$("final").classList.toggle("hidden",out!=="A");}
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
 $("statecode").textContent=p[0];$("statetitle").style.color=(g.gcs<10||g.spo2<90)?"#ff9a9a":"";$("statetitle").textContent=p[1];$("speech").textContent=p[2];$("statehint").textContent=p[8];
 window.UGSFX?.observe(g.turn,p[5],g.ended);$("vitals").innerHTML=[["체온",p[3]+"°C"],["혈압",p[4]+" mmHg"],["심박수",p[5]+" bpm"],["호흡수",p[6]+"/min"],["SpO₂",p[7]+"%"],["GCS",g.gcs+" / 15"],["현장 혈당",g.glucose+" mg/dL"]].map(v=>'<div><small>'+esc(v[0])+'</small><b>'+esc(v[1])+'</b></div>').join("");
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
