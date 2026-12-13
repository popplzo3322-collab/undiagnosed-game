/* Interactive rules and presentation for CASE 015. */
"use strict";

const gameplay = UGGame.openCase("case-015", { apPerTurn: 6 });

const BOOK=Object.fromEntries(Object.entries(window.caseReference).map(([label,e])=>[label,e.title+"\n\n"+e.body]));

const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
let g,tab="history",selected="A",bookTab="활력징후";
function reset(){UGUI.prepareCase();g=gameplay.reset({h:new Set(),r:new Set(),x:new Set(),t:new Set(),labs:[],logs:[],tx:{},ended:false,submitted:false,outcome:null,latestDialogue:"",dialogueP:"",A:{temp:39.4,bp:"86/52",hr:132,rr:28,spo:96,gcs:14,cr:2.1,lactate:5.8,wbc:3200,plt:48000,stage:0,necrosis:false,crash:false},B:{temp:37.8,bp:"112/74",hr:104,rr:20,spo:99,gcs:15,cr:1.1,lactate:1.6,wbc:12800,plt:228000,na:137,k:3.7,stage:0},followA:false,followB:false});tab="history";selected="A";bookTab="활력징후";for(const id of ["ending","final","diagnosisForm","labmodal"])$(id).classList.add("hidden");$("intro").classList.remove("hidden");document.body.classList.add("case-intro-open");$("intro").scrollTop=0;for(const id of ["guess","guessB","plan","memo"])$(id).value="";$("submit").disabled=false;log("both","응급실 인계","두 환자의 기도·호흡·순환 감시 및 감염관리 시작. 아버지는 저혈압과 의식 변화로 즉시 응급 평가가 필요합니다.","alert");render();}
function log(p,title,body,tone=""){window.UGSFX?.log(title,body,tone);g.logs.unshift({p,turn:g.turn,title,body,tone});}
function canAct(cost,test){return gameplay.can(cost,test?1:0);}
function historyVisible(i){const h=H[i];return !!h&&(h.need===undefined||g.h.has(h.need));}
function history(i){const h=H[i];if(!historyVisible(i)||!canAct(1,false)||g.h.has(i))return;gameplay.spend(1, 0, { id: "H-"+(i+1), label: h.title });g.h.add(i);const who=h.p==="A"&&g.A.gcs<13?"아들(내원 전 아버지 진술 전달)":P[h.p];g.latestDialogue="의료진: "+h.q+"\n\n"+who+": “"+h.a+"”";g.dialogueP=h.p;log(h.p,"문진 · "+h.title,g.latestDialogue);render();if(window.matchMedia&&window.matchMedia("(max-width:820px)").matches)$("latestDialogue").scrollIntoView({block:"nearest",behavior:"smooth"});}
function record(i){const r=R[i];if(!r||!canAct(1,false)||g.r.has(i))return;gameplay.spend(1, 0, { id: "R-"+(i+1), label: r.title });g.r.add(i);g.labs.push({p:r.p,key:"record",title:r.title,sample:"의무기록",taken:g.turn,time:TIMES[g.turn-1],status:"done",rows:r.rows.map(x=>x.slice()),note:"이전 기록이며 현재 상태와 구분합니다."});log(r.p,"기록 열람 · "+r.title,"보관함에서 다시 확인할 수 있습니다.");render();openReport(g.labs.length-1);}
function reportData(p,key){const a=g[p],isA=p==="A";const row=(k,v,ref,flag="")=>[k,String(v),ref,flag];
const basic=[row("WBC",a.wbc.toLocaleString("en-US")+" /µL","4,000–11,000",a.wbc<4000?"LOW":a.wbc>11000?"HIGH":""),row("PLT",a.plt.toLocaleString("en-US")+" /µL","150,000–450,000",isA?"LOW":""),row("CRP",(isA?18.6:3.2)+" mg/dL","<0.5","HIGH"),row("Creatinine",a.cr.toFixed(1)+" mg/dL","0.7–1.3",a.cr>1.3?"HIGH":""),row("AST",(isA?92:28)+" U/L","0–40",isA?"HIGH":""),row("ALT",(isA?48:25)+" U/L","0–40",isA?"HIGH":""),row("Total bilirubin",(isA?5.8:0.8)+" mg/dL","0.2–1.2",isA?"HIGH":""),row("Albumin",(isA?2.3:4.2)+" g/dL","3.5–5.2",isA?"LOW":""),row("INR",isA?"2.4":"1.0","0.8–1.2",isA?"HIGH":""),row("Na",(isA?130:a.na)+" mmol/L","135–145",isA||a.na<135?"LOW":""),row("K",(isA?4.7:a.k).toFixed(1)+" mmol/L","3.5–5.0",!isA&&a.k<3.5?"LOW":"")];
if(key==="basic")return {rows:basic,note:"검사 시점의 결과입니다. 혈구 수치와 장기 기능을 함께 평가합니다."};
if(key==="blood")return {sample:"혈액배양 세트",rows:[row("배양",isA?"Positive":"No growth","최종 배양"),row("동정",isA?"Vibrio vulnificus":"검출 균 없음",isA?"그람음성 만곡 간균":"최종 음성")],note:isA?"균 동정 및 감수성 평가 후 항균제 조정을 검토합니다.":"최종 음성 보고까지의 배양 시간을 게임에서 압축했습니다."};
if(key==="stool"||key==="lesion")return {sample:key==="stool"?"대변":"피부 병변 검체",rows:[row("배양","Positive","균 성장"),row("동정","Vibrio vulnificus","균종 확인")],note:"특수 배양 및 균 동정 결과입니다. 게임에서는 결과 보고 시간을 압축했습니다."};
if(key==="noro")return {sample:"대변 · RT-PCR",rows:[row("Norovirus GI/GII","Negative","검출되지 않음")],note:"검체에서 노로바이러스 RNA가 검출되지 않았습니다."};
if(key==="iron")return {rows:[row("Serum iron",(isA?165:95)+" µg/dL","60–170"),row("TIBC",(isA?205:320)+" µg/dL","250–450",isA?"LOW":""),row("Transferrin saturation",isA?"80.5%":"29.7%","20–50%",isA?"HIGH":""),row("Ferritin",(isA?860:150)+" ng/mL","30–400",isA?"HIGH":"")],note:"철포화도는 혈청 철/TIBC로 계산합니다. 급성 염증과 간 합성 기능의 영향을 함께 고려합니다."};
if(key==="skin")return {sample:"신체진찰",rows:[row("우측 하지",a.stage>=3?"암적색 피부 및 괴사":a.stage>=2?"출혈성 수포 및 부종":"국소 발적·압통","연속 평가"),row("통증",a.stage>=2?"심함":"뚜렷한 압통","진행 여부"),row("말초 혈류","맥박 촉지","심부 감염 배제 불가")],note:"급격한 통증 및 피부 변화는 응급 외과 평가가 필요할 수 있습니다."};
if(key==="ascites")return {sample:"복수",rows:[row("PMN","110 /µL","250 /µL 이상이면 SBP 의심"),row("그람염색","균 관찰되지 않음","배양 별도 의뢰")],note:"초기 복수 세포수 결과이며 배양 및 임상 소견을 종합합니다. 항균 치료를 지연하지 않습니다."};
if(key==="lactate")return {rows:[row("Lactate",a.lactate.toFixed(1)+" mmol/L","0.5–2.0",a.lactate>2?"HIGH":""),row("혈압",a.bp+" mmHg","관류 상태와 종합"),row("의식",a.gcs+"/15","GCS")],note:"젖산은 간 기능 및 순환 상태 등의 영향을 받습니다."};
if(key==="repeat")return {rows:[row("Lactate",a.lactate.toFixed(1)+" mmol/L","0.5–2.0",a.lactate>2?"HIGH":""),row("Creatinine",a.cr.toFixed(1)+" mg/dL","0.7–1.3",a.cr>1.3?"HIGH":""),row("혈압",a.bp+" mmHg","관류 평가"),row("Na",(isA?130:a.na)+" mmol/L","135–145",isA||a.na<135?"LOW":""),row("K",(isA?4.7:a.k).toFixed(1)+" mmol/L","3.5–5.0",!isA&&a.k<3.5?"LOW":""),row("소변량",isA?(a.crash?"감소":"회복 여부 감시"):(g.tx.fluid?"회복 추세":"감소"),"시간당 추적"),...(isA?[row("피부 경과",a.necrosis?"괴사 범위 평가":"병변 확산 여부 추적","외과 평가")]:[])],note:"치료 후 경과를 재평가합니다."};
throw Error("unknown report "+key);}
function hasReport(p,key){return g.labs.some(r=>r.p===p&&r.key===key);}
function done(p,key){return g.labs.some(r=>r.p===p&&r.key===key&&r.status==="done");}
function testVisible(x){if(x.key==="lesion")return g.A.stage>=2;if(x.key==="ascites")return !!g.tx.shock;if(x.key==="repeat")return x.p==="A"?!!g.tx.shock:!!g.tx.fluid;return true;}
function testLocked(x,i){return !testVisible(x)||(x.key==="repeat"||x.key==="lactate"?g.labs.some(r=>r.p===x.p&&r.key===x.key&&r.taken===g.turn):hasReport(x.p,x.key));}
function addReport(x){const d=reportData(x.p,x.key);const r={...d,p:x.p,key:x.key,title:x.title,sample:d.sample||"정맥혈",taken:g.turn,time:TIMES[g.turn-1],status:x.delay?"pending":"done"};if(x.delay){r.ready=g.turn+x.delay;r.pendingData={rows:r.rows,note:r.note};r.rows=[];r.note=x.key==="noro"?"검사실 접수 완료. RT-PCR 결과를 기다리고 있습니다.":"검사실 접수 완료. 배양 및 동정 결과를 기다리고 있습니다.";}g.labs.push(r);return r;}
function study(i){const x=X[i];if(!x||!canAct(x.cost||2,true)||testLocked(x,i))return;gameplay.spend(x.cost||2,1, { id: "LAB-"+(i+1), label: x.title });g.x.add(i);addReport(x);if(x.key==="repeat"&&x.p==="A"&&g.turn>Math.max(g.tx.shock||0,g.tx.target||0,g.tx.surgery||0))g.followA=true;if(x.key==="repeat"&&x.p==="B"&&g.turn>(g.tx.fluid||0))g.followB=true;log(x.p,x.delay?"검사 의뢰 · "+x.title:"검사 결과 · "+x.title,x.delay?"검사 진행 중입니다.":"검사 보관함에서 확인할 수 있습니다.");render();openReport(g.labs.length-1);}
function release(force=false){return UGCore.releaseReports(g.labs,g.turn,{force,answerKey:"pendingData",onRelease:r=>log(r.p,"검사 결과 회신 · "+r.title,"검사 보관함에 결과가 등록되었습니다.")});}
function treatmentVisible(t){if(t.key==="surgery")return g.A.stage>=1||g.h.has(9)||done("A","skin");if(t.key==="rescue")return g.A.crash;return true;}
function treatmentLocked(t,i){return !treatmentVisible(t)||g.t.has(i);}
function treat(i){const t=T[i];if(!t||!canAct(t.cost,false)||treatmentLocked(t,i))return;gameplay.spend(t.cost, 0, { id: "TX-"+(i+1), label: t.title });g.t.add(i);g.tx[t.key]=g.turn;let response="";
if(t.key==="shock"){g.A.bp="102/64";g.A.hr=115;response="응급팀이 균형 결정질 수액을 투여하고 관류·체액 과부하를 반복 평가합니다. 지속 저혈압에는 노르에피네프린을 시작해 혈압과 장기 관류를 지지합니다. 간경변 및 복수 상태를 고려합니다. 응급팀은 초기 장기 기능 검사와 젖산, 가능한 시점의 진단적 복수 천자도 병행하도록 준비합니다. 항균 치료는 지연하지 않습니다.";}
if(t.key==="target"||t.key==="broad"){if(!hasReport("A","blood")){const x=X.find(x=>x.p==="A"&&x.key==="blood");addReport(x);log("A","치료 전 혈액배양","항균 치료를 지연하지 않는 범위에서 검체를 확보했습니다. 응급 치료에 포함된 채취입니다.");}
response=t.key==="target"?"중증 해양성 세균 감염 가능성과 다른 패혈증 원인을 함께 고려해 세프타지딤과 독시사이클린 정맥 투여를 시작합니다. 신장 기능에 따른 용량 조정과 배양 결과에 따른 치료 재평가를 전문팀과 진행합니다.":"광범위 경험적 항균 치료를 시작합니다(피페라실린/타조박탐 기반, 필요시 추가 항균제). 특정 노출력·연조직 감염에 대한 추가 평가 및 항균 범위 재검토가 필요합니다. 이 게임에서는 원인 특화 병용 치료보다 반응이 불충분한 경과로 설정합니다.";}
if(t.key==="surgery"){response=g.A.necrosis?"외과가 진행된 괴사 범위를 평가하고 응급 감염원 조절을 시행합니다. 광범위 조직 손상으로 사지 보존은 불확실합니다.":"외과·감염내과가 급격한 하지 병변을 평가하고 필요한 탐색 및 감염원 조절을 시행합니다. 생존 가능한 조직을 보존하며 반복 평가합니다.";}
if(t.key==="fluid"){g.B.bp="116/74";g.B.hr=94;response="섭취 가능 여부와 탈수 정도를 확인해 경구 수분·전해질 보충을 시작하고 필요한 경우 등장성 정맥 수액을 보충합니다. 소변량·전해질 및 신장 기능을 추적합니다.";}
if(t.key==="symptom")response="항구토제와 소량씩 수분 섭취를 지원합니다. 발열·혈변 등 침습성 장염 소견이 있으면 지사제를 일률적으로 사용하지 않습니다.";
if(t.key==="antibiotic")response="현재 혈역학적으로 안정적이며 침습성 감염 징후가 뚜렷하지 않아 항균제는 일률적으로 투여하지 않습니다. 상태 악화 시 재평가합니다.";
if(t.key==="transplant")response="이식팀 회신: 예정된 생체 간이식은 연기합니다. 두 환자의 감염과 장기 기능 회복을 확인하고 기증자 적합성, 자발적 동의, 수혜자의 이식 필요성을 독립적으로 재평가합니다. 대체 기증 및 이식 가능성도 전문팀이 검토합니다.";
if(t.key==="he")response="의식 변화는 감염과 저관류 등 여러 원인을 고려합니다. 간성뇌증이 동반될 경우 락툴로오스 등 적응증을 평가하되 쇼크 치료를 지연하지 않습니다.";
if(t.key==="albumin")response="복수·신장 기능 및 혈역학을 평가했습니다. 알부민은 상황별 적응증에 따라 고려하되 응급 항균·순환 치료를 대신하지 않습니다.";
if(t.key==="infection")response="감염관리팀과 접촉주의, 대변 및 공통 음식 노출력 확인, 관할 보건당국 신고·역학조사 필요성을 협의했습니다.";
if(t.key==="rescue"){g.A.bp="92/58";g.A.hr=124;g.A.gcs=11;response="중환자팀이 순환과 장기 기능을 지지합니다. 이미 진행된 감염과 조직 손상 때문에 예후가 불확실합니다.";}
log(t.p,t.title,response);render();}
function openReport(i){const r=g.labs[i];if(r){const {pendingData,...visible}=r;UGReports.open({...visible,patient:"CASE 015 · "+P[r.p]});}}
function advance(){const a=g.A,b=g.B,t=g.turn;const early=g.tx.shock===1&&g.tx.target===1,covered=!!(g.tx.target||g.tx.broad),shock=!!g.tx.shock,surgery=!!g.tx.surgery;
if(early){a.stage=t===2?1:(surgery?1:2);a.bp=t===2?"104/66":surgery?"112/70":"100/62";a.hr=t===2?112:surgery?98:116;a.rr=22;a.gcs=15;a.lactate=t===2?3.9:surgery?(t===3?2.8:1.9):4.2;a.cr=t===2?2.2:surgery?2.0:2.5;a.temp=t===2?38.8:38.1;a.wbc=4200;a.plt=50000;}
else{a.stage=Math.min(3,t-1+(t>=3&&!g.tx.target?1:0));if(t>=3&&(!g.tx.target||g.tx.target>=2)&&!surgery)a.necrosis=true;
a.bp=shock&&covered?"96/60":shock?"88/54":"74/42";a.hr=shock&&covered?122:142;a.rr=30;a.gcs=shock&&covered?13:10;a.lactate=shock&&covered?4.8:8.4;a.cr=t===2?2.6:3.3;a.temp=39.5;a.wbc=2900;a.plt=36000;
if(t>=3&&g.tx.target&&surgery&&shock){a.bp="102/64";a.hr=110;a.gcs=14;a.lactate=3.8;}
if(t===4&&(!shock||!covered||!g.tx.target)){a.crash=true;a.necrosis=true;a.stage=3;a.bp="66/38";a.hr=148;a.gcs=9;a.lactate=10.2;a.cr=4.1;}}
if(t===4&&!surgery&&a.stage>=2)a.necrosis=true;
if(g.tx.fluid){b.stage=0;b.bp="116/76";b.hr=90;b.temp=37.4;b.cr=g.tx.fluid<=2?1.0:1.5;b.na=137;b.k=3.7;b.lactate=1.3;b.wbc=10100;}
else{b.stage=t-1;b.bp=["112/74","104/66","96/60","88/56"][t-1];b.hr=[104,112,120,128][t-1];b.cr=[1.1,1.3,1.6,2.0][t-1];b.na=[137,135,133,131][t-1];b.k=[3.7,3.5,3.3,3.1][t-1];b.lactate=[1.6,1.8,2.2,2.8][t-1];b.gcs=t===4?14:15;}
log("A","환자 경과",a.crash?"저관류와 장기부전이 급격히 악화됩니다.":a.stage>=2?"하지 수포 및 부종이 진행합니다.":"순환과 하지 병변을 반복 평가합니다.",a.crash||a.stage>=2?"alert":"");log("B","환자 경과",g.tx.fluid?"수분 보충 후 섭취·배설 및 전해질을 추적합니다.":"설사가 지속되며 탈수 증상이 심해집니다.",g.tx.fluid?"":"alert");}
function next(){if(g.ended)return;UGReports.close();if(g.turn===4){release(true);finish();return;}gameplay.advance();g.latestDialogue="";advance();release();render();}
function finish(){if(g.ended)return;release(true);gameplay.endActions();$("ending").classList.remove("hidden");$("diagnosisForm").classList.remove("hidden");$("endingTitle").textContent="최종 소견 · 두 환자";$("endingBody").textContent="각 환자의 진단과 예정된 이식 수술에 대한 결정을 제출하세요. 검사 결과는 보관함에서 확인할 수 있습니다.";render();$("ending").scrollIntoView({behavior:"smooth",block:"start"});}
function submitFinal(){if(!g.ended||g.submitted)return;const ga=$("guess").value,gb=$("guessB").value,plan=$("plan").value;if(!ga||!gb||!plan){alert("두 진단과 이식 방침을 모두 선택해 주세요.");return;}g.submitted=true;$("submit").disabled=true;
const aGood=g.tx.shock===1&&g.tx.target===1&&g.tx.surgery&&g.tx.surgery<=2&&!g.A.necrosis;
const aAlive=!!(g.tx.shock&&g.tx.target&&g.tx.target<=3&&g.tx.surgery)||!!(g.tx.rescue&&g.tx.target&&g.tx.surgery);
const bGood=!!g.tx.fluid&&g.tx.fluid<=2;
const ready=aGood&&bGood&&ga==="vibrio"&&gb==="vibrio"&&plan==="review"&&g.tx.transplant&&g.h.has(1)&&done("A","blood")&&done("B","stool")&&done("A","basic")&&done("B","basic")&&g.followA&&g.followB;
let out,title,body;
if(ready){out="A";title="다시, 통영에서";body="아버지는 신속한 집중치료와 감염원 조절을 받아 고비를 넘겼고, 아들도 수분과 전해질을 회복했습니다. 이식은 연기되었습니다. 감염이 완전히 회복된 뒤 이식팀은 두 사람의 적합성과 안전을 다시 평가하기로 했습니다.\n\n몇 주 뒤, 아버지가 아들에게 말했습니다.\n\n“이번에는 네가 먼저 건강해야 한다. 아버지는 조금 더 기다릴 수 있다.”\n\n아들은 고개를 끄덕였습니다.\n\n“그럼 다음에 통영에 가면 제가 또 밥 사드릴게요. 이번엔 다 익힌 걸로요.”\n\n두 사람은 다시 여행할 날을 약속했습니다. 이후 가상의 역학조사에서 보관된 어리굴젓 검체와 두 환자의 분리균이 일치하는 결과가 확인되어 공통 감염원으로 판단되었습니다. 실제 이식 시행 여부와 시점은 전문팀의 재평가에 따릅니다.";}
else if(aGood&&bGood){out="B";title="아직 남은 결정";body="두 환자의 초기 상태는 안정되었지만 원인 확인, 치료 후 평가 또는 이식 계획에 미흡한 점이 남았습니다. 이식팀은 두 사람의 안전을 위해 수술을 보류하고 추가 평가를 시행합니다. 아들은 아직 아버지에게 약속한 일을 마치지 못했습니다.";}
else if(aAlive&&bGood){out="C";title="돌아갈 수 있는 길";body="아버지는 집중치료를 통해 생존했으나 치료 지연으로 추가 수술과 재활이 필요합니다. "+(g.A.necrosis?"이 가상 경과에서는 진행된 조직 괴사로 사지 일부를 절제해야 했습니다. ":"사지 보존 여부는 반복적인 외과 평가에 따릅니다. ")+"아들은 회복해 병실을 찾아왔습니다.\n\n“아버지, 이번엔 제가 옆에 있을게요.”";}
else if(aAlive||aGood){out="D";title="두 사람의 병실";body="아버지는 중환자 치료를 이어가지만 아들의 탈수와 신장 기능 악화도 심해져 별도의 입원 치료가 필요합니다. 두 사람의 회복 및 이식 가능성은 다시 평가해야 합니다.";}
else if(bGood){out="E";title="드리지 못한 약속";body="아버지는 급격한 순환부전과 장기 손상으로 응급팀의 노력에도 회복하지 못했습니다. 아들은 감염과 탈수에서 회복했지만 지키지 못한 약속만 남았습니다.\n\n“아버지, 이번엔 제가 드리려고 했는데요.”";}
else{out="F";title="돌아오지 못한 여행";body="아버지는 중증 쇼크로 끝내 회복하지 못했고 아들 또한 심한 탈수와 신손상으로 집중적인 입원 치료를 받았습니다. 이 가상 경과에서 두 사람의 이식 계획은 중단되었습니다.";}
g.outcome=out;gameplay.complete(out);window.UGSFX?.ending(out==="F"?"D":out);$("endingTitle").textContent="ENDING "+out+" · "+title;$("endingBody").textContent=body;$("final").textContent=out==="A"?"최종 진단\n환자 A: 비브리오 불니피쿠스 패혈증(Vibrio vulnificus sepsis).\n환자 B: 비브리오 불니피쿠스 위장관염.\n\n두 사람은 같은 음식에 노출되었지만 간경변에 동반된 면역 기능 저하, 세균 제거 및 철 대사 이상 등으로 감염 경과가 달랐습니다. 철포화도는 보조적인 기저 상태 지표이지 확진 검사나 필수 응급검사가 아닙니다. 아들의 혈액배양 음성은 이 가상 증례에서 장관에 국한된 감염을 반영합니다. 중증 감염은 배양 결과를 기다리지 않고 항균제·순환 안정화와 외과 평가를 진행합니다. 경증 장염은 수분 관리가 중심이며 항균제는 상태에 따라 결정합니다. 활동성 감염이 있는 생체 기증자는 이식을 연기하고 적합성을 재평가합니다. 배양 시간 및 모든 임상 경과는 교육용으로 압축한 가상 설정입니다.\n\n미확진 · SEASON II / CASE 015":"";$("final").classList.toggle("hidden",out!=="A");$("diagnosisForm").classList.add("hidden");}
const actionButton = UGUI.actionButton;
function renderActions(){const nav=$("tabs"),a=$("actions"),pn=$("patientTabs");nav.innerHTML="";a.innerHTML="";pn.innerHTML="";
for(const p of ["A","B","both"]){const b=document.createElement("button");b.type="button";b.textContent=p==="both"?"공통 협진":P[p];b.className=selected===p?"active":"";b.setAttribute("aria-pressed",String(selected===p));b.onclick=()=>{selected=p;if(p==="both")tab="therapy";render();};pn.appendChild(b);}
const meter=document.createElement("span");meter.className="case-action-meter";meter.textContent=g.turn+"턴 · 공유 "+g.ap+" AP · 검사 "+g.count+"/2";nav.appendChild(meter);
for(const [key,label] of [["history","문진"],["records","의무기록"],["test","검사"],["therapy","처치"]]){if(selected==="both"&&key!=="therapy")continue;const b=document.createElement("button");b.textContent=label;b.className=tab===key?"active":"";b.setAttribute("aria-pressed",String(tab===key));b.onclick=()=>{tab=key;renderActions()};nav.appendChild(b);}
const dialogue=$("latestDialogue");dialogue.textContent=g.latestDialogue;dialogue.classList.toggle("hidden",!g.latestDialogue||g.dialogueP!==selected||tab!=="history"||g.ended);
if(g.ended)return;
if(tab==="history")H.forEach((h,i)=>{if(h.p===selected&&historyVisible(i))a.appendChild(actionButton(h.title,h.q,1,!canAct(1,false)||g.h.has(i),()=>history(i)));});
if(tab==="records")R.forEach((r,i)=>{if(r.p===selected)a.appendChild(actionButton(r.title,r.desc,1,!canAct(1,false)||g.r.has(i),()=>record(i)));});
if(tab==="test")X.forEach((x,i)=>{if(x.p===selected&&testVisible(x))a.appendChild(actionButton(x.title,x.desc,x.cost||2,!canAct(x.cost||2,true)||testLocked(x,i),()=>study(i)));});
if(tab==="therapy")T.forEach((t,i)=>{if(t.p===selected&&treatmentVisible(t))a.appendChild(actionButton(t.title,t.desc,t.cost,!canAct(t.cost,false)||treatmentLocked(t,i),()=>treat(i)));});}
function renderBook(){UGUI.referenceBook($("books"), $("book"), BOOK, bookTab, key => {bookTab=key;renderBook();});}
function renderPatient(p){const a=g[p],el=$("patient"+p);el.classList.toggle("selected",selected===p);let desc=p==="A"?(g.turn===1?"고열과 복통, 설사. 저혈압 및 의식 변화가 있습니다.":a.crash?"응급 경고: 저관류와 장기부전이 악화됩니다.":a.stage>=3?"하지 조직 손상이 진행합니다.":a.stage>=2?"하지에 출혈성 수포 및 부종이 관찰됩니다.":"하지 통증과 발적이 확인되며 순환 상태를 추적합니다."):(g.tx.fluid?"수분 보충을 진행하며 섭취·배설을 관찰합니다.":g.turn===1?"구토·설사, 의식 명료.":"설사가 지속되며 탈수와 쇠약이 진행합니다.");
if(p==="A"&&g.tx.shock&&g.turn===1)desc+=" 응급 순환 안정화를 시행 중입니다.";
const tx=[...g.t].filter(i=>T[i].p===p).map(i=>T[i].title);el.innerHTML='<small>'+esc(p==="A"?"PATIENT A · 수혜 예정자":"PATIENT B · 기증 예정자")+'</small><h3>'+esc(P[p])+'</h3><p>'+esc(desc)+'</p><div class="vitals">'+[["체온",a.temp+"°C"],["혈압",a.bp+" mmHg"],["심박수",a.hr+" bpm"],["호흡수",a.rr+"/min"],["SpO₂",a.spo+"%"],["GCS",a.gcs+"/15"]].map(([k,v])=>'<div><small>'+esc(k)+'</small><b>'+esc(v)+'</b></div>').join("")+'</div><p>'+esc(tx.length?"처치: "+tx.join(" · "):"기록된 처치 없음")+'</p>';}
function compareData(){const data=[];for(const key of ["basic","blood","stool","noro","iron","lactate","repeat"]){const aa=g.labs.filter(r=>r.p==="A"&&r.key===key&&r.status==="done").at(-1),bb=g.labs.filter(r=>r.p==="B"&&r.key===key&&r.status==="done").at(-1);if(!aa&&!bb)continue;const keys=[...new Set([...(aa?.rows||[]),...(bb?.rows||[])].map(r=>r[0]))];data.push({title:(aa||bb).title,aTurn:aa?.taken,bTurn:bb?.taken,rows:keys.map(k=>[k,aa?.rows.find(r=>r[0]===k)?.[1]||"미확인",bb?.rows.find(r=>r[0]===k)?.[1]||"미확인"])});}return data;}
function render(){ $("turn").textContent=g.turn+" / 4 · "+TIMES[g.turn-1];$("ap").textContent=g.ap+" AP";$("count").textContent=g.count+" / 2";$("turnTrack").innerHTML=Array.from({length:4},(_,i)=>'<span class="dot '+(i<g.turn?"on":"")+'"></span>').join("");$("apTrack").innerHTML=Array.from({length:6},(_,i)=>'<span class="dot '+(i<g.ap?"on":"")+'"></span>').join("");$("status").textContent=g.ended?"진료 종료":g.A.crash?"응급 경고":"두 환자 평가";$("stateDesc").textContent="공유 AP · 환자별 진료";$("statecode").textContent="S"+g.turn+" · 응급실 · "+TIMES[g.turn-1];renderPatient("A");renderPatient("B");window.UGSFX?.observe(g.turn,g.A.hr,g.ended);
$("journal").innerHTML=g.logs.map(x=>'<div class="entry '+(x.tone==="alert"?"alert":"")+'"><small>'+esc(x.p==="both"?"공통":P[x.p])+' · '+x.turn+'턴 · '+TIMES[x.turn-1]+'</small><strong>'+esc(x.title)+'</strong><p>'+esc(x.body)+'</p></div>').join("");
const ev=[...g.h].map(i=>P[H[i].p]+" · "+H[i].title).concat([...g.r].map(i=>P[R[i].p]+" · "+R[i].title),g.labs.filter(r=>r.status==="done"&&r.key!=="record").map(r=>P[r.p]+" · "+r.title));$("evidence").innerHTML=(ev.length?ev:["아직 획득한 정보가 없습니다."]).map(x=>"<span>"+esc(x)+"</span>").join("");
const box=$("reports");box.innerHTML="";g.labs.forEach((r,i)=>{const b=document.createElement("button");b.textContent=P[r.p]+" · "+(r.status==="pending"?"검사 대기 · ":"")+r.title+" · "+r.taken+"턴";b.onclick=()=>openReport(i);box.appendChild(b);});if(!g.labs.length)box.textContent="아직 검사하거나 열람한 기록이 없습니다.";
const cmp=compareData();$("compare").innerHTML=cmp.length?cmp.map(c=>'<table><caption>'+esc(c.title)+'</caption><thead><tr><th>항목</th><th>아버지 '+(c.aTurn?c.aTurn+"턴":"")+'</th><th>아들 '+(c.bTurn?c.bTurn+"턴":"")+'</th></tr></thead><tbody>'+c.rows.map(r=>'<tr>'+r.map(v=>'<td>'+esc(v)+'</td>').join("")+'</tr>').join("")+'</tbody></table>').join(""):"완료된 비교 대상 검사만 표시합니다.";
$("next").textContent=g.turn===4?"진료 종료 · 최종 소견 →":"다음 턴 · "+TIMES[g.turn]+" →";$("next").disabled=g.ended;renderActions();renderBook();}
$("start").onclick=()=>{window.UGSFX?.begin();$("intro").classList.add("hidden");document.body.classList.remove("case-intro-open");window.scrollTo(0,0)};
$("reset").onclick=reset;$("replay").onclick=reset;$("next").onclick=next;$("submit").onclick=submitFinal;
reset();

gameplay.connect({
  openReasoningReport: openReport,
  useState: state => { g = state; },
  render,
  renderBook,
  getView: () => ({ tab, bookTab, selected }),
  setView: view => { tab = view.tab; bookTab = view.bookTab; selected = view.selected; }
});
