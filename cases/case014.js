/* Interactive rules and presentation for CASE 014. */
"use strict";

const gameplay = UGGame.openCase("case-014");

const BOOK=Object.fromEntries(Object.entries(window.caseReference).map(([label,e])=>[label,e.title+"\n\n"+e.body]));

const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
let g,tab="history",bookTab="활력징후";
function reset(){UGUI.prepareCase();g=gameplay.reset({h:new Set(),r:new Set(),x:new Set(),t:new Set(),labs:[],logs:[],tx:{},ended:false,submitted:false,spo2:98,sbp:108,dbp:70,hr:106,rr:20,gcs:15,glucose:102,k:5.4,cr:1.8,ck:38500,urine:25,ph:7.35,fluid:0,shift:0,dialysis:0,crash:false,rescued:false,follow:false,latestDialogue:"",response:"",outcome:null});tab="history";bookTab="활력징후";for(const id of ["ending","final","diagnosisForm","labmodal"])$(id).classList.add("hidden");$("intro").classList.remove("hidden");document.body.classList.add("case-intro-open");$("intro").scrollTop=0;for(const id of ["guess","plan","memo"])$(id).value="";$("submit").disabled=false;log("응급실 인계","활력징후와 심전도 감시 시작. 우측 둔부 및 허벅지 통증과 보행 곤란이 확인됩니다. 경구 섭취·순환 상태를 평가합니다.");render();}
function log(title,body,tone){window.UGSFX?.log(title,body,tone);g.logs.unshift({turn:g.turn,title,body,tone:tone||""});}
function canAct(ap,test){return gameplay.can(ap,test?1:0);}
function historyVisible(i){return !!H[i];}
function history(i){if(!historyVisible(i)||!canAct(1,false)||g.h.has(i))return;gameplay.spend(1, 0, { id: "H-"+(i+1), label: H[i][0] });g.h.add(i);const h=H[i];const who=g.crash&&!g.rescued&&h[2]==="환자"?"친구(내원 전 환자 진술 전달)":h[2];g.latestDialogue="의료진: "+h[1]+"\n\n"+who+": “"+h[3]+"”";log("문진 · "+h[0],g.latestDialogue);render();if(window.matchMedia&&window.matchMedia("(max-width:820px)").matches)$("latestDialogue").scrollIntoView({block:"nearest",behavior:"smooth"});}
function record(i){const r=R[i];if(!r||!canAct(1,false)||g.r.has(i))return;gameplay.spend(1, 0, { id: "R-"+(i+1), label: r.title });g.r.add(i);g.labs.push({title:r.title,sample:"의무·인계 기록",taken:g.turn,time:TIMES[g.turn-1],status:"done",type:"record",rows:r.rows.map(x=>x.slice()),note:r.note});log("기록 열람 · "+r.title,"보관함에서 기록을 다시 확인할 수 있습니다.");render();openReport(g.labs.length-1);}
function encounterState(){
let title=["근육통 및 보행 곤란","근육통 지속","두근거림 및 쇠약","순환 상태 악화"][g.turn-1],speech=["“어제 술을 많이 마셔서 그런가 봐요.” 오른쪽 엉덩이와 허벅지를 만지면 통증을 호소합니다.","통증은 계속되고 소변량이 감소하는 양상입니다. 환자는 기운이 없다고 합니다.","“가슴이 좀 두근거리고 힘이 빠져요.” 의료진이 심장 리듬과 순환을 다시 평가합니다.","심장 리듬 이상과 혈압 저하가 나타나 응급 대응이 필요합니다."][g.turn-1];
if(g.fluid&&g.turn<3){title="수액 치료 · 경과 관찰";speech="순환 상태가 개선되었으나 국소 근육통이 지속됩니다. 신장 기능과 전해질을 추적합니다.";}
if(g.k>=6&&g.turn>=3&&!g.crash){title="심장 리듬 이상";speech="심계항진과 근력 저하가 발생하고 모니터에서 뾰족한 T파가 관찰됩니다. 응급 대응을 지연하지 마세요.";}
if(g.shift&&g.k<6){title="응급 처치 후 재평가";speech="심전도와 순환은 안정화되었지만 칼륨 재상승과 신손상 위험은 남아 있습니다.";}
if(g.dialysis){title="신대체치료 연계 · 집중 감시";speech="전문팀의 응급 치료를 통해 전해질과 체액 상태를 조절하고 신장 회복 여부를 평가합니다.";}
if(g.crash&&!g.rescued){title="응급 경고 · 순환부전";speech="불안정한 심실성 부정맥과 의식 저하가 발생했습니다. 응급팀이 즉시 대응합니다.";}
if(g.rescued){title="소생 후 집중치료";speech="응급 소생 이후 순환을 유지하며 신장 및 장기 손상을 추적합니다.";}
return ["S"+g.turn+" · 응급실 · "+TIMES[g.turn-1],title,speech+(g.response?"\n\n"+g.response:""),"36.8",g.sbp+"/"+g.dbp,String(g.hr),String(g.rr),String(g.spo2),"근육통의 원인과 순환·신장 기능 및 전해질 변화를 함께 평가하세요."];
}
function reportData(type){
const h=g.k>=6,critical=g.k>=6.5,ca=g.turn===1?8.1:g.fluid?8.0:7.7,p=g.turn===1?5.2:g.fluid?5.5:6.4;
const chem={rows:[["Na","138 mmol/L","135–145"],["K",g.k.toFixed(1)+" mmol/L","3.5–5.0",g.k>5?"HIGH":""],["Cl","105 mmol/L","98–107"],["BUN",(22+Math.round((g.cr-1.8)*12))+" mg/dL","7–20","HIGH"],["Creatinine",g.cr.toFixed(1)+" mg/dL","0.7–1.3","HIGH"],["Ca",ca+" mg/dL","8.6–10.2","LOW"],["Phosphate",p+" mg/dL","2.5–4.5","HIGH"],["Glucose",g.glucose+" mg/dL","임상과 종합"],["검체 용혈","없음","칼륨 검체 적합"]],note:"채취 시점의 수치입니다. 신장 기능과 전해질 변화 및 치료 반응을 추적합니다."};
return ({
cbc:{rows:[["WBC","10,800 /µL","4,000–11,000"],["호중구","73%","40–70%","HIGH"],["림프구","20%","20–40%"],["단핵구","5%","2–8%"],["호산구","2%","1–4%"],["Hb","15.6 g/dL","13–17"],["PLT","252,000 /µL","150,000–450,000"]],note:"뚜렷한 빈혈이나 혈소판 감소는 없습니다."},
liver:{rows:[["AST",(386+(g.turn-1)*72)+" U/L","0–40","HIGH"],["ALT",(112+(g.turn-1)*19)+" U/L","0–40","HIGH"],["AST/ALT",((386+(g.turn-1)*72)/(112+(g.turn-1)*19)).toFixed(2),"—"],["γ-GTP","38 U/L","11–63"],["총 빌리루빈","0.8 mg/dL","0.2–1.2"],["ALP","84 U/L","40–130"],["Albumin","4.1 g/dL","3.5–5.2"]],note:"아미노전이효소 상승이 확인됩니다. 병력 및 다른 검사 소견과 종합하십시오."},
chem,repeat:chem,
ck:{rows:[["CK",g.ck.toLocaleString("en-US")+" U/L","40–200","HIGH"],["LDH","1,140 U/L","140–280","HIGH"]],note:"근육 효소가 현저히 상승했습니다. CK 추세 및 신장 기능과 함께 평가합니다."},
urine:{sample:"소변",rows:[["색상",g.fluid?"갈색":"짙은 갈색","황색"],["요잠혈","3+","Negative","HIGH"],["요침사 RBC","0–2 /HPF","0–2"],["요빌리루빈","Negative","Negative"],["요단백","1+","Negative"],["비중",g.fluid?"1.021":"1.030","1.005–1.030"]],note:"요시험지 잠혈 반응과 요침사 적혈구 수를 함께 확인하십시오."},
ecg:{sample:"12유도 심전도",rows:[["리듬",g.crash&&!g.rescued?"불안정 심실성 부정맥":g.hr>100?"동성 빈맥":"동율동","현재 리듬"],["T파",h?"높고 뾰족한 T파":"뚜렷한 변화 없음","전해질과 종합"],["QRS",critical?"연장":"정상 범위","전도 상태"],["심박수",g.hr+" bpm","60–100"]],note:"검사 당시 심전도 소견입니다. 정상 심전도도 전해질 이상을 완전히 배제하지 않습니다."},
exam:{sample:"신체진찰",rows:[["우측 둔부·허벅지","압통 및 경도 부종","좌우 비교"],["수동 운동","통증은 있으나 급격한 악화 없음","연속 평가"],["말초 맥박","양측 촉지","맥박만으로 구획증후군 배제 불가"],["감각·운동","감각 보존, 통증으로 움직임 제한","신경학적 재평가 필요"],["황달","관찰되지 않음","공막 확인"]],note:"긴장성 부종이나 진행성 신경학적 이상을 추적합니다. 구획증후군이 의심되면 즉시 외과 평가가 필요합니다."},
doppler:{sample:"하지 정맥 초음파",rows:[["심부정맥","압박 시 정상 허탈","관찰 범위 혈전 없음"],["혈류","관찰 범위 유지","임상과 종합"]],note:"우측 하지 심부정맥 혈전 소견은 확인되지 않습니다."},
myoglobin:{sample:"혈청",rows:[["Myoglobin",g.turn===1?"8,600 ng/mL":Math.max(1800,8600-(g.turn-1)*1400)+" ng/mL","검사실 기준 0–72","HIGH"]],note:"검체 채취 시점의 결과입니다. 미오글로빈은 CK보다 빠르게 감소할 수 있습니다."},
gas:{sample:"혈액가스",rows:[["pH",g.ph.toFixed(2),"7.35–7.45",g.ph<7.35?"LOW":""],["HCO₃⁻",(g.ph<7.3?16:21)+" mmol/L","22–26","LOW"],["Lactate",g.crash&&!g.rescued?"4.2 mmol/L":"1.8 mmol/L","0.5–2.0",g.crash&&!g.rescued?"HIGH":""]],note:"산염기 및 순환 상태를 종합합니다."}
})[type];}
function testVisible(x){if(x.type==="repeat")return g.x.has(2);if(x.type==="doppler")return !g.crash||g.rescued;return true;}
function testLocked(x,i){return !testVisible(x)||(["repeat","ecg","gas"].includes(x.type)?g.labs.some(r=>r.type===x.type&&r.taken===g.turn&&r.phase===g.shift):g.x.has(i));}
function study(i){const x=X[i];if(!x||!canAct(x.cost||2,true)||testLocked(x,i))return;gameplay.spend(x.cost||2,1, { id: "LAB-"+(i+1), label: x.title });g.x.add(i);const d=reportData(x.type);const r={...d,title:x.title,type:x.type,sample:d.sample||"정맥혈",taken:g.turn,time:TIMES[g.turn-1],phase:g.shift,status:x.delay?"pending":"done"};if(x.delay){r.ready=g.turn+1;r.pendingData={rows:r.rows,note:r.note};r.rows=[];r.note="검사실 접수 완료. 결과 보고를 기다리고 있습니다.";}g.labs.push(r);if(["chem","repeat"].includes(x.type)&&g.shift&&g.turn>g.shift&&g.k<6)g.follow=true;log(x.delay?"검사 의뢰 · "+x.title:"검사 결과 · "+x.title,x.delay?"검사 진행 중입니다.":"보관함에서 결과를 확인할 수 있습니다.");render();openReport(g.labs.length-1);}
function release(force=false){return UGCore.releaseReports(g.labs,g.turn,{force,answerKey:"pendingData",onRelease:r=>log("검사 결과 회신 · "+r.title,"검사 보관함에 결과가 등록되었습니다.")});}
function treatmentVisible(t){if(t.key==="kshift")return (g.turn>=3||g.labs.some(r=>["chem","repeat"].includes(r.type)&&Number.parseFloat(r.rows[1][1])>=6))&&(!g.crash||g.rescued);if(t.key==="dialysis")return g.turn>=3&&((g.k>=6.5&&g.shift>0)||g.crash&&g.rescued&&g.urine<15)&&(!g.crash||g.rescued);if(t.key==="rescue")return g.crash&&!g.rescued;return true;}
function treatmentLocked(t,i){return !treatmentVisible(t)||(t.key==="kshift"?g.shift===g.turn||g.k<6:g.t.has(i));}
function treat(i){const t=T[i];if(!t||!canAct(t.cost||2,false)||treatmentLocked(t,i))return;gameplay.spend(t.cost||2, 0, { id: "TX-"+(i+1), label: t.title });g.t.add(i);g.tx[t.key]=g.turn;let response="";
if(t.key==="fluid"){g.fluid=g.turn;g.sbp=118;g.dbp=76;g.hr=96;g.urine=g.turn<=2?Math.max(g.urine,35):g.urine;response="0.9% 염화나트륨 정맥 수액을 시작했습니다. 순환·소변량 및 과부하 위험에 맞춰 속도를 조정합니다. 수액만으로 전해질 위험이 즉시 해소되는 것은 아닙니다.";}
if(t.key==="kshift"){g.shift=g.turn;g.follow=false;g.k=Math.max(4.7,Math.round((g.k-1.2)*10)/10);g.hr=92;g.sbp=114;g.dbp=72;response="응급팀이 심전도를 확인하고 변화가 있는 경우 글루콘산칼슘 정맥 투여로 심근을 보호했습니다. 속효성 인슐린과 포도당 정맥 투여로 칼륨의 세포 내 이동을 유도하고 혈당과 칼륨을 반복 감시합니다. 칼슘은 칼륨을 낮추지 않으며 재상승에 대비합니다.";}
if(t.key==="consult")response="신장내과 회신: 신손상과 소변량, 체액 및 전해질 변화 추적이 필요합니다. CK만으로 투석을 결정하지 않고 불응성 고칼륨혈증·산증·과부하 등의 적응증을 평가합니다.";
if(t.key==="dialysis"){g.dialysis=g.turn;g.k=4.8;g.ph=7.35;g.hr=94;g.sbp=112;g.dbp=72;response="신장내과·중환자의학과가 불응성 또는 재발성 전해질 이상과 심한 핍뇨를 평가해 응급 신대체치료를 시행합니다. 칼륨과 산염기 상태를 조절하며 신장 회복 여부를 추적합니다.";}
if(t.key==="pain")response="신장 기능을 고려해 진통·항구토 처치를 조정했습니다. 신독성 약물은 피합니다. 원인에 대한 평가와 치료가 계속 필요합니다.";
if(t.key==="monitor")response="소변량과 체액 균형 감시를 강화했습니다. 수액 반응과 과부하 위험을 반복 평가합니다.";
if(t.key==="liver")response="간 관련 검사와 음주 병력을 재검토했습니다. 아미노전이효소 상승만으로 간질환을 확정하지 않습니다. 현재 처치는 근육 손상이나 전해질 이상을 해결하지 않습니다.";
if(t.key==="diuretic")response="핍뇨를 해결하기 위한 일률적 이뇨제 투여는 보류했습니다. 과부하 등 별도 적응증을 평가합니다.";
if(t.key==="bicarb")response="신손상 예방을 위한 일률적 중탄산염 투여는 보류합니다. 중증 산증 등 별도의 적응증이 있는지 전문팀과 평가합니다.";
if(t.key==="observe")response="활력징후를 확인했습니다. 관찰만으로 근육 손상이나 전해질 이상이 해소되지는 않습니다.";
if(t.key==="rescue"){g.rescued=true;g.shift=g.turn;g.k=6.6;g.gcs=13;g.spo2=96;g.hr=108;g.sbp=98;g.dbp=62;response="응급 소생팀이 불안정 부정맥과 고칼륨혈증에 대응하고 순환을 회복시켰습니다. 심근 보호, 칼륨 이동 치료 후에도 중증 전해질 이상 및 핍뇨가 남아 있어 응급 신대체치료를 평가합니다.";}
g.response+=(g.response?"\n\n":"")+response;log(t.title,response);render();}
function openReport(i){const r=g.labs[i];if(r){const {pendingData,...visible}=r;UGReports.open({...visible,patient:"CASE 014 · 31세 남성"});}}
function next(){if(g.ended)return;UGReports.close();if(g.turn===4){release(true);finish();return;}gameplay.advance();g.response="";g.latestDialogue="";
const t=g.turn,early=g.fluid>0&&g.fluid<=2;
g.ck=[38500,47200,53800,56200][t-1];g.cr=(early?[1.8,1.9,2.0,2.0]:[1.8,2.3,2.9,3.6])[t-1];g.urine=(early?[25,40,45,50]:[25,18,12,8])[t-1];
g.k=(early?[5.4,5.7,6.2,6.5]:[5.4,5.9,6.5,7.2])[t-1];if(g.shift&&early)g.k=t===4?5.3:5.0;else if(g.shift)g.k=t===4?6.6:5.3;if(g.dialysis)g.k=4.8;
g.ph=g.k>=6.5?7.24:g.k>=6?7.30:7.35;g.hr=g.k>=6.5?118:g.k>=6?110:early?94:108;g.sbp=g.dialysis?112:early?118:100;g.dbp=g.dialysis?72:early?76:64;
if(t===4&&g.k>=7&&!g.dialysis){g.crash=true;g.gcs=9;g.spo2=91;g.hr=146;g.sbp=72;g.dbp=46;log("응급 이벤트 · 불안정 부정맥","심장 모니터에서 불안정 심실성 부정맥과 순환부전이 발생했습니다. 응급 소생을 지연하지 마세요.","alert");}
else log("진료 경과 · "+TIMES[t-1],g.k>=6?"심계항진과 모니터 변화가 관찰됩니다. 전해질 및 응급 처치를 평가합니다.":"순환과 근육통을 재평가합니다. 신장 기능과 전해질 추적이 필요합니다.",g.k>=6?"alert":"");
release();render();}
function finish(){if(g.ended)return;release(true);gameplay.endActions();$("ending").classList.remove("hidden");$("diagnosisForm").classList.remove("hidden");$("endingTitle").textContent="최종 소견";$("endingBody").textContent="환자의 병력, 검사와 처치 경과를 종합해 진단 및 이후 치료 방침을 선택하세요.";render();$("ending").scrollIntoView({behavior:"smooth",block:"start"});}
function submitFinal(){if(!g.ended||g.submitted)return;const guess=$("guess").value,plan=$("plan").value;if(!guess||!plan){alert("진단과 이후 치료 방침을 선택해 주세요.");return;}g.submitted=true;$("submit").disabled=true;let out,title,body;
const ready=guess==="rhabdo"&&plan==="follow"&&g.fluid>0&&g.fluid<=2&&g.shift>0&&g.shift<=3&&g.k<6&&!g.crash&&g.h.has(2)&&g.x.has(3)&&(g.h.has(4)||g.x.has(4))&&g.tx.consult&&g.follow&&g.labs.some(r=>["chem","repeat"].includes(r.type)&&r.phase===0&&r.taken<=g.shift);
if(ready){out="A";title="다음에는 트윈 베드";body="적절한 수액 치료와 전해질 관리 덕분에 환자의 신장 기능은 점차 회복되었습니다. 며칠 후, 퇴원을 앞둔 환자에게 함께 술을 마셨던 친구가 찾아왔습니다.\n\n친구: “병신아, 침대를 놔두고 거기서 왜 자냐?”\n\n환자: “그러니까 내가 트윈 베드 잡자고 했잖아.”\n\n친구: “뭔 소리야. 내가 트윈 베드 잡자니까 네가 돈 아깝다며.”\n\n환자: “……내가 그랬냐?”\n\n친구: “어. 병원비는 안 아깝고?”\n\n두 사람은 한참 동안 웃었습니다. 다행히 이번에는 침대값보다 조금 비싼 교훈으로 끝났습니다.";}
else if(g.dialysis&&!g.crash){out="B";title="신장에 시간을 주다";body="신장 기능과 전해질 악화로 전문팀이 일시적인 신대체치료를 시행했습니다. 집중적인 치료와 추적 관찰 후 신장 기능이 서서히 회복되었습니다. 친구는 병실에서 미안한 표정으로 기다렸습니다.";}
else if(!g.crash&&g.fluid&&g.fluid<=2&&g.k<6){out="B";title="아직 끝난 것은 아니다";body="순환과 전해질은 안정되었으나 원인 평가 또는 재평가와 치료 시점이 충분하지 않았습니다. 신장 기능을 확인하기 위해 입원 치료를 이어갑니다. 이후 신대체치료 여부는 실제 적응증에 따라 결정합니다.";}
else if(g.dialysis||g.shift&&g.k<6){out="C";title="길어진 회복";body="응급 처치로 생명을 유지했지만 신장 손상이 진행되어 장기 추적과 추가 치료가 필요합니다. 이 가상 환자는 이후에도 신기능 저하가 남았습니다.";}
else{out="D";title="돌이킬 수 없는 밤";body="충분히 조절되지 않은 전해질 이상이 심해지면서 치명적인 부정맥과 순환부전이 발생했습니다. 응급팀의 노력에도 환자는 회복하지 못했습니다. 가상의 치명적 경과입니다.\n\n친구는 그날 밤 조금 더 일찍 그를 깨웠더라면 하고 생각했습니다.";}
g.outcome=out;gameplay.complete(({"신장에 시간을 주다":"B-dialysis"})[title]||out);window.UGSFX?.ending(out);$("endingTitle").textContent="ENDING "+out+" · "+title;$("endingBody").textContent=body;$("final").textContent=out==="A"?"최종 진단 · 횡문근융해증(Rhabdomyolysis). 과음 이후 장시간 부동 상태와 근육 압박으로 근육세포가 손상되었습니다. CK 상승, 갈색 소변, 요잠혈과 요침사 결과의 차이, 신장 기능 및 전해질 변화가 단서였습니다. AST와 ALT는 근육 손상으로도 상승할 수 있습니다. 조기 등장성 수액과 소변량·체액 감시, 고칼륨혈증의 신속한 처치 및 재평가가 중요합니다. 투석은 CK 단독 수치가 아니라 표준 적응증에 따라 판단합니다. 실제 회복 및 치료 시점은 환자마다 다릅니다.\n\n미확진 · SEASON II / CASE 014":"";$("final").classList.toggle("hidden",out!=="A");$("diagnosisForm").classList.add("hidden");}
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
 $("statecode").textContent=p[0];$("statetitle").style.color=(g.crash&&!g.rescued||g.k>=6.5)?"#ff9a9a":"";$("statetitle").textContent=p[1];$("speech").textContent=p[2];$("statehint").textContent=p[8];
 window.UGSFX?.observe(g.turn,p[5],g.ended);$("vitals").innerHTML=[["체온",p[3]+"°C"],["혈압",p[4]+" mmHg"],["심박수",p[5]+" bpm"],["호흡수",p[6]+"/min"],["SpO₂",p[7]+"%"],["GCS",g.gcs+" / 15"],["현장 혈당",g.glucose+" mg/dL"]].map(v=>'<div><small>'+esc(v[0])+'</small><b>'+esc(v[1])+'</b></div>').join("");
 const treated=[...g.t].map(i=>T[i].title);$("flags").innerHTML=(treated.length?treated:["기록된 처치 없음"]).map(t=>"<span>"+esc(t)+"</span>").join("");
 $("journal").innerHTML=g.logs.map(item=>'<div class="entry '+(item.tone==="alert"?"alert":"")+'"><small>'+item.turn+'턴 · '+TIMES[item.turn-1]+'</small><strong>'+esc(item.title)+'</strong><p>'+esc(item.body)+'</p></div>').join("");
 const evid=[...g.h].map(i=>"H-"+String(i+1).padStart(2,"0")).concat([...g.r].map(i=>"R-"+String(i+1).padStart(2,"0")),[...g.x].filter(i=>!X[i].delay||g.labs.some(r=>r.type===X[i].type&&r.status==="done")).map(i=>"LAB-"+String(i+1).padStart(2,"0")),[...g.t].map(i=>"TX-"+String(i+1).padStart(2,"0")));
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
