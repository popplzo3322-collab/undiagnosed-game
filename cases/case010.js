/* Interactive rules and presentation for CASE 010. */
"use strict";

const gameplay = UGGame.openCase("case-010");
const scenes = createLegacySceneView("case010SceneImages", { endings: { A: 6, B: 5, "B-rescue": 7, "B-no-dialysis": 8, C: 4, D: 9, "D-electrolyte-crisis": 10 } });

const BOOK=Object.fromEntries(Object.entries(window.caseReference).map(([label,e])=>[label,e.title+"\n\n"+e.body]));

const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
let g,tab="history",bookTab="활력징후";
function reset(){UGUI.prepareCase();scenes.showEnding($("endingScene"));g=gameplay.reset({h:new Set(),x:new Set(),t:new Set(),labs:[],logs:[],tx:{},ended:false,submitted:false,k:5.3,p:4.9,ua:8.1,ca:8.4,cr:1.3,ldh:1450,glucose:108,crisis:false,rescue:false,verified:false,dialysis:false,response:"",latestDialogue:"",outcome:null});tab="history";bookTab="활력징후";for(const id of ["ending","final","diagnosisForm","labmodal"])$(id).classList.add("hidden");$("intro").classList.remove("hidden");document.body.classList.add("case-intro-open");$("intro").scrollTop=0;for(const id of ["guess","plan","memo"])$(id).value="";$("submit").disabled=false;log("병동 호출","첫 항암치료 후 손끝 저림, 구역감, 두근거림과 배뇨 감소가 나타났습니다.");render();}
function log(title,body,tone){window.UGSFX?.log(title,body,tone);g.logs.unshift({turn:g.turn,title,body,tone:tone||""});}
function canAct(ap,test){return gameplay.can(ap,test?1:0);}
function historyVisible(i){return i!==10||g.turn>=2&&g.t.size>0;}
function history(i){if(!H[i]||!historyVisible(i)||!canAct(1,false)||g.h.has(i))return;gameplay.spend(1, 0, { id: "H-"+(i+1), label: H[i][0] });g.h.add(i);const h=H[i];let speaker=h[2],answer=h[3];if(i===10){if(g.crisis&&!g.rescue){speaker="어머니";answer="갑자기 대답을 잘 못하고 가슴이 이상하다고 했어요.";}else if(g.dialysis){answer="가슴 두근거림은 줄었어요. 아직 힘은 없지만 아까보다는 나아요.";}else if(g.rescue||(g.tx.potassium&&g.k<6)){answer="아까보다는 가슴이 덜 두근거려요. 그런데 소변은 여전히 잘 안 나와요.";}
else{answer="아직도 가슴이 두근거려요. 소변도 잘 안 나오고요.";}}
if(i!==10&&g.crisis&&!g.rescue&&speaker==="한지훈"){
 speaker="병동 간호사";
 answer="지금은 반응이 느려 환자에게 직접 확인하기 어렵습니다. 관찰 기록과 병력을 먼저 확인하겠습니다.";
}
g.latestDialogue="의료진: "+h[1]+"\n\n"+speaker+": “"+answer+"”";log("문진 · "+h[0],g.latestDialogue);render();if(window.matchMedia&&window.matchMedia("(max-width:820px)").matches)$("latestDialogue").scrollIntoView({block:"nearest",behavior:"smooth"});}
function encounterState(){const bad=g.crisis&&!g.rescue,stable=g.dialysis&&g.k<5.5;const title=bad?"모니터 경고 · 순환 악화":g.rescue?"응급 대응 후 집중 관찰":stable?"집중치료 후 재평가":g.turn>=3?"배뇨 감소와 전신 증상":"항암치료 후 상태 변화";const speech=bad?"모니터에서 넓고 불규칙한 박동이 반복됩니다. 환자가 어지럼증을 호소하며 반응이 느려집니다.":g.rescue?"응급 안정화와 전문팀 평가가 진행 중입니다. 원인 치료와 추적 관찰이 필요합니다.":stable?"환자는 가슴 두근거림이 줄었다고 말합니다. 배설량과 대사 지표를 지속 추적하고 있습니다.":g.turn>=3?"환자는 손끝 저림과 무기력을 호소합니다. 소변량 감소가 이어집니다.":"환자는 손을 쥐었다 펴며 가슴이 두근거린다고 말합니다.";return ["S"+g.turn+" · 병동 진료",title,speech+(g.response?"\n\n"+g.response:""),"36.8",bad?"82/48":stable?"112/72":g.rescue?"104/66":"108/68",bad?"142":stable?"92":g.k>=6?"118":"108",bad?"30":stable?"20":"22","97","환자의 증상, 치료 전후 기록 및 실제 확보한 검사 결과를 종합하세요.",bad?4:g.rescue||stable?5:g.turn>=3?3:2];}
function ecgFigure(k,bad){
 const severe=bad||k>=6.5,peaked=k>=6&&!severe,rate=severe?142:k>=6?118:g.dialysis?92:108;
 const pts=[],put=(t,mv)=>{if(t<=6)pts.push((65+t*125).toFixed(2)+","+(145-mv*50).toFixed(2));};
 const beat=severe?[[0,0],[.045,0],[.09,-.12],[.12,0],[.16,.75],[.20,.30],[.25,-.42],[.28,0],[.32,.60],[.36,0]]:peaked?[[0,0],[.045,.07],[.09,0],[.12,0],[.14,-.08],[.165,.92],[.19,-.23],[.21,0],[.26,0],[.31,.94],[.36,0],[.40,0]]:[[0,0],[.045,.12],[.09,0],[.12,0],[.14,-.08],[.165,.92],[.19,-.23],[.21,0],[.27,0],[.35,.26],[.42,0]];
 let t=.1,j=0;const intervals=[.40,.46,.38,.43,.45,.42];put(0,0);while(t<6){for(const [dt,mv] of beat)put(t+dt,mv);t+=severe?intervals[j++%intervals.length]:60/rate;}put(6,0);
 return '<figure style="margin:0;background:#fff"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 850 245" role="img" aria-label="교육용 심전도 6초 모식도"><defs><pattern id="minor10" width="5" height="5" patternUnits="userSpaceOnUse"><path d="M5 0H0V5" fill="none" stroke="#f5d7d7" stroke-width=".6"/></pattern><pattern id="major10" width="25" height="25" patternUnits="userSpaceOnUse"><rect width="25" height="25" fill="url(#minor10)"/><path d="M25 0H0V25" fill="none" stroke="#e5a9ac" stroke-width="1"/></pattern></defs><rect x="20" y="35" width="815" height="170" fill="url(#major10)"/><path d="M20 145H25V95H50V145H55" fill="none" stroke="#294356" stroke-width="1.5"/><polyline points="'+pts.join(" ")+'" fill="none" stroke="#17202c" stroke-width="1.7" stroke-linejoin="round"/><text x="20" y="22" fill="#263848" font-size="14">유도 II · 6초 · 25 mm/s · 10 mm/mV · 약 '+rate+'회/분</text><text x="20" y="230" fill="#526675" font-size="12">교육용 가상 파형 · 실제 환자 심전도 아님</text></svg></figure>';
}
function reportData(type){const k=g.k,p=g.p,u=g.ua,ca=g.ca,cr=g.cr,bad=g.crisis&&!g.rescue;const common=[["칼륨 (K)",k.toFixed(1)+" mmol/L","3.5–5.0",k>5?"HIGH":""],["칼슘 (총 Ca)",ca.toFixed(1)+" mg/dL","8.6–10.2",ca<8.6?"LOW":""],["크레아티닌",cr.toFixed(1)+" mg/dL","0.7–1.3",cr>1.3?"HIGH":""],["혈당",g.glucose+" mg/dL","임상 상황에 따라 해석"]];const extra=[["요산",u.toFixed(1)+" mg/dL","3.5–7.2",u>7.2?"HIGH":""],["인 (P)",p.toFixed(1)+" mg/dL","2.5–4.5",p>4.5?"HIGH":""],["LDH",g.ldh+" U/L","120–250","HIGH"],["이온화 칼슘",(ca<7.5?.89:ca<8.6?1.04:1.17).toFixed(2)+" mmol/L","1.12–1.32",ca<8.6?"LOW":""]];return {
cbc:{sample:"EDTA 전혈",rows:[["WBC","8,400 /µL","4,000–11,000"],["호중구","70%","40–70%"],["림프구","20%","20–40%"],["단핵구","8%","2–8%"],["호산구","2%","1–4%"],["호염기구","0%","0–1%"],["Hb","11.2 g/dL","13–17","LOW"],["RBC","3.80 ×10⁶/µL","4.5–5.9","LOW"],["Hct","34%","40–52","LOW"],["MCV","89.5 fL","80–100"],["혈소판","185,000 /µL","150,000–450,000"]],note:"경미한 정구성 빈혈. 혈액검사만으로 종양 반응 또는 감염을 확정하지 않습니다."},
chem:{sample:"정맥혈 · 용혈 없음",rows:common.concat([["Na","138 mmol/L","135–145"],["BUN",(18+Math.round(cr*8))+" mg/dL","7–20","HIGH"]]),note:"채혈 시점의 수치입니다. 전해질과 신기능 변화를 종합합니다."},
ecg:{sample:"심전도 · 유도 II 모식도 및 판독",figure:ecgFigure(k,bad),figureLabel:"심전도 파형",rows:[["리듬",bad?"넓은 QRS를 동반한 불안정 리듬":"동성 빈맥 또는 동율동","현재 리듬"],["T파",k>=6?"높고 뾰족한 T파":"뚜렷한 첨예화 없음","비특이적일 수 있음"],["QRS",bad||k>=6.5?"연장":"뚜렷한 연장 없음","이전 기록 비교"]],note:"심전도는 전해질 이상에 따른 위험 평가에 활용됩니다. 정상 심전도도 이상을 배제하지 못합니다."},
metabolic:{sample:"정맥혈",rows:extra,note:"대사 지표 및 조직 손상 지표입니다. 요산은 관련 약제 투여 시 검체를 검사실 지침에 따라 취급합니다."},
infection:{sample:"정맥혈 · 배양 검체",rows:[["CRP","8.4 mg/L","<5","HIGH"],["혈액배양","배양 진행 중","최종 결과 추후 보고"]],note:"염증 지표만으로 감염 여부를 확정할 수 없습니다."},
ck:{sample:"정맥혈",rows:[["CK","118 U/L","40–200"]],note:"뚜렷한 CK 상승은 없습니다."},
us:{sample:"신장·방광 초음파",rows:[["수신증","없음","양측 신장"],["방광 잔뇨","소량","요로 폐쇄 소견 없음"]],note:"뚜렷한 폐쇄성 원인은 보이지 않습니다."},
repeat:{sample:"정맥혈 · 용혈 없음",rows:common.concat(extra),note:"현재 시점의 재검 결과입니다. 단회 호전으로 치료 종료를 판단하지 않습니다. 라스부리카제 투여 후 요산 검체는 적정 취급을 가정합니다."},
xray:{sample:"흉부 단순 방사선",rows:[["폐야","뚜렷한 침윤 없음","폐울혈·폐렴 여부 임상 종합"],["종격동","기존 병변 관련 변화","이전 영상과 비교"]],note:"단순 영상만으로 치료 반응을 확정할 수 없습니다."},
gas:{sample:"정맥혈",rows:[["pH",g.cr>=2.5?"7.30":"7.36","7.31–7.41",g.cr>=2.5?"LOW":""],["HCO₃⁻",g.cr>=2.5?"18 mmol/L":"22 mmol/L","22–28",g.cr>=2.5?"LOW":""],["젖산",bad?"4.1 mmol/L":"1.8 mmol/L","0.5–2.0",bad?"HIGH":""]],note:"순환과 산염기 상태를 평가합니다."},
image:{sample:"기존 종양 영상 비교 기록",rows:[["종괴","급격한 증가 소견 없음","조기 치료 반응의 정식 평가는 추후 필요"]],note:"현재 증상을 종양 진행만으로 설명하기 어렵습니다."}}[type];}
function testVisible(x){return x.type!=="repeat"||!!(g.tx.potassium||g.tx.urate||g.tx.renal);}
function testLocked(x,i){return !testVisible(x)||(["repeat","ecg","chem"].includes(x.type)?g.labs.some(r=>r.type===x.type&&r.taken===g.turn):g.x.has(i));}
function study(i){const x=X[i];if(!x||!canAct(x.cost||2,true)||testLocked(x,i))return;gameplay.spend(x.cost||2,1, { id: "LAB-"+(i+1), label: x.title });g.x.add(i);const index=g.labs.length;g.labs.push({...reportData(x.type),title:x.title,type:x.type,taken:g.turn,status:x.type==="infection"?"preliminary":"done"});if(x.type==="repeat")g.verified=!!(g.tx.renal&&g.tx.urate&&g.tx.potassium&&g.k<5.5&&g.ua<7.2);log("검사 · "+x.title,"검사 결과 보관함에서 상세 결과를 확인할 수 있습니다.");render();openReport(index);}
function treatmentVisible(t){if(t.key==="potassium")return g.x.has(1)||g.x.has(2)||g.x.has(7)||g.crisis;if(t.key==="urate")return g.x.has(3)||g.x.has(7);if(t.key==="renal")return g.x.has(1)||g.x.has(3)||g.x.has(7)||g.crisis;if(t.key==="rescue")return g.crisis;return true;}
function treatmentLocked(t,i){return !treatmentVisible(t)||(t.key==="potassium"?g.tx.potassium===g.turn:t.key==="renal"?g.dialysis||g.tx.renal===g.turn:g.t.has(i));}
function treat(i){const t=T[i];if(!t||!canAct(t.cost||2,false)||treatmentLocked(t,i))return;gameplay.spend(t.cost||2, 0, { id: "TX-"+(i+1), label: t.title });g.t.add(i);g.tx[t.key]=g.turn;let response="";
if(t.key==="fluid")response="체액 상태와 배설량을 확인하고 수액을 조절합니다. 소변량이 감소하므로 과도한 수액을 피하며 재평가합니다.";
if(t.key==="potassium"){if(g.k>=6||g.crisis||g.k>=5.5&&g.x.has(2))g.k=Math.min(g.k,5.2);g.verified=false;response="전문팀이 심전도와 칼륨 수치를 평가했습니다. 필요한 경우 심근막 안정화 처치를 시행하고 칼륨을 낮추는 응급 치료와 혈당·리듬 감시를 시작합니다. 효과는 일시적일 수 있습니다.";}
if(t.key==="urate"){g.ua=2.4;g.verified=false;response="혈액종양내과가 요산 상승 및 G6PD 안전성을 확인해 라스부리카제 치료를 시작했습니다. 요산이 낮아져도 다른 전해질과 신기능은 별도로 관리해야 합니다.";}
if(t.key==="renal"){if(g.cr>=2.5||g.k>=6.0||g.p>=7.0){g.dialysis=true;g.k=4.9;g.p=4.8;g.ca=8.1;g.cr=Math.max(1.8,g.cr-.7);g.ua=Math.min(g.ua,5.9);g.verified=false;response="지속되는 소변량 감소와 대사 이상을 전문팀이 검토해 신장대체요법을 진행했습니다. 이 턴에는 응급 치료와 치료 직후 재평가까지 압축해 표현합니다.";}else{response="신장내과가 현재 상태를 평가하고 신장대체요법 가능성을 준비합니다. 현 시점에는 즉시 시작할 기준이 충분하지 않아 집중 추적합니다.";}}
if(t.key==="allo")response="새로운 요산 생성 억제를 위한 약제를 검토합니다. 이미 증가한 요산을 신속히 제거하는 치료와는 다르므로 현재 대사 이상을 재평가해야 합니다.";
if(t.key==="anti")response="구역감이 줄어들지만 두근거림과 배뇨 감소는 지속됩니다.";
if(t.key==="calcium"){response="전문팀은 인 상승 가능성과 칼슘-인 침착 위험을 고려해 무증상 수치만을 이유로 일률적으로 보충하지 않습니다. 증상 및 심전도에 따라 필요 여부를 결정합니다.";}
if(t.key==="rescue"){g.rescue=true;g.k=Math.min(g.k,5.4);g.verified=false;response="응급 소생 및 순환 안정화가 시작됩니다. 중환자팀이 심장 리듬과 전해질 상태를 평가하며 원인 치료와 신장대체요법을 검토합니다.";}
if(t.key==="chemo")response="전문팀은 새로운 장기 기능 이상을 먼저 평가해야 한다고 판단하여 추가 항암 투여를 보류했습니다.";
g.response+=(g.response?"\n\n":"")+response;log(t.title,response);render();}
function openReport(i){const r=g.labs[i];if(r)UGReports.open({...r,patient:"CASE 010 · 24세 남성"});}
const rhythmAlert="응급 이벤트 · 심장 리듬 변화";
function next(){if(g.ended)return;UGReports.close();if(g.turn===4){finish();return;}
if(!g.dialysis){g.k=g.tx.potassium===g.turn?5.4:Math.min(6.8,g.k+(g.turn===1?.8:.8));g.p=Math.min(8.2,g.p+1.2);g.ca=Math.max(6.7,g.ca-.6);g.cr=Math.min(3.5,g.cr+[.5,.8,.9][g.turn-1]);g.ua=g.tx.urate?Math.min(4.0,g.ua+.4):Math.min(15.1,g.ua+[2.4,2.7,1.9][g.turn-1]);g.ldh=Math.min(2300,g.ldh+220);}else{g.k=Math.min(5.3,g.k+.1);g.p=Math.min(5.1,g.p+.1);g.ua=Math.min(6.1,g.ua+.1);}
gameplay.advance();g.response="";g.latestDialogue="";
for(const r of g.labs)if(r.type==="infection"&&!r.cultureInterim&&g.turn>r.taken){r.status="preliminary";r.cultureInterim=true;r.rows[1]=["혈액배양","현재까지 균 미검출","최종 결과 대기"];log("배양 중간 보고","검사 결과 보관함에서 확인하세요.");}
if(g.k>=6.5&&!g.crisis){g.crisis=true;log(rhythmAlert,"모니터에 넓은 QRS와 불규칙한 박동이 나타납니다. 환자는 어지러움을 호소하고 혈압이 떨어집니다. 즉각적인 응급 대응이 필요합니다.","alert");}
else log("진료 경과",g.dialysis?"집중치료가 진행 중이며 대사 수치와 배설량을 재평가합니다.":"소변량 감소와 손끝 저림이 이어집니다. 새롭게 확보한 결과를 확인하세요.");render();}
function finish(){if(g.ended)return;for(const r of g.labs)if(r.type==="infection"&&!r.cultureInterim){r.status="preliminary";r.cultureInterim=true;r.rows[1]=["혈액배양","현재까지 균 미검출","최종 결과 대기"];log("배양 중간 보고","최종 소견 전 현재까지의 결과를 확인할 수 있습니다.");render();return;}gameplay.endActions();$("ending").classList.remove("hidden");$("diagnosisForm").classList.remove("hidden");$("endingTitle").textContent="최종 소견";$("endingBody").textContent="검사와 처치 기록을 바탕으로 최종 진단 및 이후 치료 방침을 제출하세요.";render();$("ending").scrollIntoView({behavior:"smooth",block:"start"});}
function submitFinal(){if(!g.ended||g.submitted)return;const guess=$("guess").value,plan=$("plan").value;if(!guess||!plan){alert("진단과 처치를 선택해 주세요.");return;}g.submitted=true;$("submit").disabled=true;let title,body,out;
const ready=guess==="tls"&&plan==="follow"&&g.h.has(0)&&g.x.has(1)&&g.x.has(2)&&g.x.has(3)&&g.tx.fluid&&g.tx.potassium&&g.tx.urate&&g.dialysis&&g.verified&&!g.crisis;
// The alert is already in pre-update checkpoints. Its turn marks the first chance to intervene.
if(g.crisis&&!g.rescue&&!g.dialysis&&g.k>=6.5&&g.logs.some(entry=>entry.title===rhythmAlert&&entry.turn<g.turn)){
 out="D-electrolyte-crisis";title="달력에 남은 날짜";
 body="넓고 불규칙한 박동이 나타난 뒤에도 위험한 전해질 이상이 지속됐습니다. 의료진이 뒤늦게 소생과 전해질 교정을 시작했지만 지훈 씨는 치명적인 부정맥에서 회복하지 못하고 사망했습니다.\n\n어머니는 달력에서 동그라미가 그려진 쪽을 조용히 접었습니다.";
}else if(g.crisis&&!g.rescue){out="C";title="흔들리는 박동";body="모니터의 경고음이 병실을 채웠습니다. 지훈 씨의 의식과 순환이 급격히 악화됐고 의료진은 응급 소생을 시작했습니다. 대응이 지연되어 위중한 상태로 집중치료실에 옮겨졌습니다.\n\n어머니는 달력에 그려진 동그라미를 바라보았습니다. 어제의 희망이 오늘의 안전을 보장하지는 못했습니다.";}
else if(ready){out="A";title="다시 그리는 동그라미";body="응급 전해질 치료와 요산 관리, 신장대체요법이 이어졌습니다. 재검에서 위험한 대사 이상이 완화되었고 전문팀은 신장 기능과 항암 일정을 계속 조정했습니다.\n\n며칠 뒤 지훈 씨가 어머니에게 달력을 달라고 했습니다.\n\n“엄마, 다음 치료 날짜는 아직 모르지?”\n\n어머니는 고개를 끄덕였습니다. “천천히 정하자. 우선 오늘은 네가 괜찮잖아.”\n\n지훈 씨는 오늘 날짜에 동그라미를 그렸습니다.\n\n암을 없애는 일과 사람을 살리는 일. 둘 다 끝까지 이어져야 하는 치료였습니다.";}
else if(g.crisis&&g.rescue){out="B";title="다시 이어진 시간";body="응급 대응으로 위기를 넘기기 위한 치료가 시작되었습니다. 지훈 씨는 집중치료실에서 대사 이상과 장기 기능을 재평가받습니다.\n\n어머니는 달력을 접어 가방에 넣었습니다. 다음 치료 날짜보다 오늘을 무사히 보내는 것이 먼저였습니다.";}
else if(!g.tx.potassium||!g.tx.urate){out="D";title="치료의 그림자";body="종양 치료는 시작되었지만 새롭게 나타난 대사 이상을 충분히 치료하지 못했습니다. 환자는 장기 기능 악화로 전문팀의 추가 응급 평가를 받습니다.\n\n“암이 좋아지고 있다는데, 왜 이렇게 아픈 거죠?”\n\n그 질문에 답하기까지 시간이 더 필요했습니다.";}
else if(!g.dialysis){out="B";title="아직 남아 있는 숫자";body="요산과 칼륨에 대한 치료가 시작되었습니다. 그러나 배설량과 신장 기능 이상이 남아 전문팀은 집중 치료 계획을 다시 검토합니다.\n\n어머니는 물컵을 내려놓으며 지훈 씨의 손을 잡았습니다. 이번에는 서두르지 않고 끝까지 확인하기로 했습니다.";}
else{out="B";title="다음 근무자에게";body="응급 치료가 진행되어 일부 수치가 안정되었습니다. 다만 치료 전후 비교, 재평가 또는 이후 치료 계획이 충분하지 않아 다음 근무자가 집중 감시를 이어갑니다.\n\n달력의 다음 날짜는 아직 비어 있습니다.";}
g.outcome=out;const endingId=({"다시 이어진 시간":"B-rescue","아직 남아 있는 숫자":"B-no-dialysis"})[title]||out;gameplay.complete(endingId);scenes.showEnding($("endingScene"), endingId);const grade=out==="D-electrolyte-crisis"?"D":out;window.UGSFX?.ending(grade);$("endingTitle").textContent="ENDING "+grade+" · "+title;$("endingBody").textContent=body;$("final").textContent=out==="A"?"최종 진단 · 종양용해증후군(TLS). 효과적인 항암치료 후 대량의 종양세포가 파괴되면서 칼륨·인·핵산 분해산물이 증가하고 칼슘이 감소할 수 있습니다. 급성 신손상과 부정맥은 중요한 합병증입니다. 요산 저하, 전해질 응급 치료, 체액·배설량 관리와 필요 시 신장대체요법은 서로 다른 역할을 합니다. 라스부리카제는 G6PD 결핍 등 안전성 확인이 필요하고, 무증상 저칼슘혈증은 일률적으로 교정하지 않습니다. 수치·시간·치료 반응은 가상이며 실제 진료는 전문팀의 판단을 따릅니다.\n\n미확진 · SEASON 01 / CASE 010":"";$("final").classList.toggle("hidden",!(out==="A"));}
const actionButton = UGUI.actionButton;
function renderActions(){
 const nav=$("tabs"),a=$("actions");nav.innerHTML="";a.innerHTML="";
 const meter=document.createElement("span");meter.className="case-action-meter";meter.textContent=g.turn+"턴 · "+g.ap+" AP · 검사 "+g.count+"/2";nav.appendChild(meter);
 [["history","문진"],["test","검사"],["therapy","처치"]].forEach(pair=>{
  const btn=document.createElement("button");btn.textContent=pair[1];btn.className=tab===pair[0]?"active":"";btn.setAttribute("aria-pressed",String(tab===pair[0]));
  btn.onclick=()=>{tab=pair[0];renderActions()};nav.appendChild(btn);
 });
 const dialogue=$("latestDialogue");dialogue.textContent=g.latestDialogue||"";dialogue.classList.toggle("hidden",!g.latestDialogue||tab!=="history"||g.ended);
 if(g.ended)return;
 if(tab==="history")H.forEach((h,i)=>{if(!historyVisible(i))return;a.appendChild(actionButton("H-"+String(i+1).padStart(2,"0")+" · "+h[0],h[1],1,!canAct(1,false)||g.h.has(i),()=>history(i)));});
 if(tab==="test")X.forEach((x,i)=>{if(!testVisible(x))return;a.appendChild(actionButton("LAB-"+String(i+1).padStart(2,"0")+" · "+x.title,x.desc,x.cost||2,!canAct(x.cost||2,true)||testLocked(x,i),()=>study(i)));});
 if(tab==="therapy")T.forEach((t,i)=>{
  if(!treatmentVisible(t))return;
  a.appendChild(actionButton("TX-"+String(i+1).padStart(2,"0")+" · "+t.title,t.desc,t.cost||2,!canAct(t.cost||2,false)||treatmentLocked(t,i),()=>treat(i)));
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
 $("statecode").textContent=p[0];$("statetitle").style.color=(g.crisis&&!g.rescue)?"#ff9a9a":"";$("statetitle").textContent=p[1];$("speech").textContent=p[2];$("statehint").textContent=p[8];
 window.UGSFX?.observe(g.turn,p[5],g.ended);$("vitals").innerHTML=[["체온",p[3]+"°C"],["혈압",p[4]+" mmHg"],["심박수",p[5]+" bpm"],["호흡수",p[6]+"/min"],["SpO₂",p[7]+"%"]].map(v=>'<div><small>'+esc(v[0])+'</small><b>'+esc(v[1])+'</b></div>').join("");
 const treated=[...g.t].map(i=>T[i].title);$("flags").innerHTML=(treated.length?treated:["기록된 처치 없음"]).map(t=>"<span>"+esc(t)+"</span>").join("");
 $("journal").innerHTML=g.logs.map(item=>'<div class="entry '+(item.tone==="alert"?"alert":"")+'"><small>'+item.turn+'턴 · 진료 기록</small><strong>'+esc(item.title)+'</strong><p>'+esc(item.body)+'</p></div>').join("");
 const evid=[...g.h].map(i=>"H-"+String(i+1).padStart(2,"0")).concat([...g.x].map(i=>"LAB-"+String(i+1).padStart(2,"0")),[...g.t].map(i=>"TX-"+String(i+1).padStart(2,"0")));
 $("evidence").innerHTML=(evid.length?evid:["아직 획득한 정보가 없습니다."]).map(t=>"<span>"+esc(t)+"</span>").join("");
 const box=$("reports");box.innerHTML="";
 g.labs.forEach((r,i)=>{const btn=document.createElement("button");btn.textContent=(r.status==="pending"?"검사 대기 · ":r.status==="preliminary"?"중간 보고 · ":"")+r.title+" · "+r.taken+"턴";btn.onclick=()=>openReport(i);box.appendChild(btn);});
 if(!g.labs.length)box.innerHTML='<span class="ug-hint">아직 검사한 항목이 없습니다.</span>';
 $("next").textContent=g.turn===4?"진료 종료 · 최종 소견 →":"다음 턴 →";$("next").disabled=g.ended;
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
