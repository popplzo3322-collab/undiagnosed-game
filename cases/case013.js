/* Interactive rules and presentation for CASE 013. */
"use strict";

const gameplay = UGGame.openCase("case-013");

const BOOK=Object.fromEntries(Object.entries(window.caseReference).map(([label,e])=>[label,e.title+"\n\n"+e.body]));

const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
let g,tab="history",bookTab="활력징후";
function reset(){UGUI.prepareCase();g=gameplay.reset({h:new Set(),r:new Set(),x:new Set(),t:new Set(),labs:[],logs:[],tx:{},ended:false,submitted:false,spo2:98,sbp:128,dbp:76,hr:94,rr:20,gcs:15,glucose:106,fvc:2.4,nif:-28,co2:42,airway:0,crash:false,rescued:false,latestDialogue:"",response:"",outcome:null,follow:false});tab="history";bookTab="활력징후";for(const id of ["ending","final","diagnosisForm","labmodal"])$(id).classList.add("hidden");$("intro").classList.remove("hidden");document.body.classList.add("case-intro-open");$("intro").scrollTop=0;for(const id of ["guess","plan","memo"])$(id).value="";$("submit").disabled=false;log("응급실 인계","심전도·산소포화도 감시 시작. 연하장애로 경구 섭취를 보류하고 기도 및 호흡 상태를 지속 평가합니다.");render();}
function log(title,body,tone){window.UGSFX?.log(title,body,tone);g.logs.unshift({turn:g.turn,title,body,tone:tone||""});}
function canAct(ap,test){return gameplay.can(ap,test?1:0);}
function historyVisible(i){return !!H[i];}
function history(i){if(!historyVisible(i)||!canAct(1,false)||g.h.has(i))return;gameplay.spend(1, 0, { id: "H-"+(i+1), label: H[i][0] });g.h.add(i);const h=H[i];g.latestDialogue="의료진: "+h[1]+"\n\n"+h[2]+": “"+h[3]+"”";log("문진 · "+h[0],g.latestDialogue);render();if(window.matchMedia&&window.matchMedia("(max-width:820px)").matches)$("latestDialogue").scrollIntoView({block:"nearest",behavior:"smooth"});}
function record(i){const r=R[i];if(!r||!canAct(1,false)||g.r.has(i))return;gameplay.spend(1, 0, { id: "R-"+(i+1), label: r.title });g.r.add(i);g.labs.push({title:r.title,sample:"의무·인계 기록",taken:g.turn,time:TIMES[g.turn-1],status:"done",type:"record",rows:r.rows.map(x=>x.slice()),note:r.note});log("기록 열람 · "+r.title,"보관함에서 기록을 다시 확인할 수 있습니다.");render();openReport(g.labs.length-1);}
function encounterState(){
const messages=["“제가 복어를 잘못 손질한 모양입니다.” 눈꺼풀이 처지고 말끝이 흐려집니다.","“이제 좀 괜찮아져야 하는 거 아닙니까?” 목소리가 약해지고 기침하는 힘이 감소합니다.","짧은 단어로만 대답합니다. 목을 가누기 어렵고 침을 삼키지 못하며 호흡이 빠르고 얕아집니다.","호흡이 불규칙하고 자발호흡이 불충분합니다. 의식이 저하되며 응급팀이 즉각 대응합니다."];
const titles=["연하곤란 및 근력 저하","구음장애 및 기침 약화","호흡근 기능 악화","응급 경고 · 호흡부전"];
let title=g.airway?"기도 확보 · 집중치료 중":titles[g.turn-1],speech=g.airway?"기관삽관과 기계환기로 환기를 유지 중입니다. 자발 근력 회복 여부는 별도로 평가해야 합니다. 환자는 말할 수 없어 보호자 진술과 의료진 기록을 활용합니다.":messages[g.turn-1];
if(g.crash&&g.airway)speech="응급 소생 이후 기계환기를 지속합니다. 저산소성 손상 여부를 추적합니다.";
return ["S"+g.turn+" · "+(g.airway?"집중치료":"응급실")+" · "+TIMES[g.turn-1],title,speech+(g.response?"\n\n"+g.response:""),"36.7",g.sbp+"/"+g.dbp,String(g.hr),g.airway?String(g.rr)+" (보조)":String(g.rr),String(g.spo2),"의식, 분비물 처리와 호흡 양상을 함께 평가하세요."];
}
function reportData(type){
const abg=g.airway?[7.39,40,102,24]:[[7.37,42,99,24],[7.33,49,92,25],[7.26,61,80,26],[7.15,78,49,26]][g.turn-1];
return ({
cbc:{rows:[["WBC","7,900 /µL","4,000–11,000"],["호중구","64%","40–70%"],["림프구","27%","20–40%"],["단핵구","6%","2–8%"],["호산구","3%","1–4%"],["Hb","14.6 g/dL","13–17"],["PLT","236,000 /µL","150,000–450,000"]],note:"뚜렷한 혈구 이상은 관찰되지 않습니다."},
chem:{rows:[["Na","139 mmol/L","135–145"],["K","4.2 mmol/L","3.5–5.0"],["Ca","9.2 mg/dL","8.6–10.2"],["Mg","1.9 mg/dL","1.7–2.4"],["Glucose","106 mg/dL","임상과 종합"],["Cr","0.9 mg/dL","0.7–1.3"],["CK","95 U/L","40–200"]],note:"검사한 항목에서 뚜렷한 이상 없음."},
ttx:{sample:"혈청 · ELISA",rows:[["양성대조군","PASS","적합"],["음성대조군","PASS","적합"],["내부 품질관리","적합","PASS"],["Tetrodotoxin","Negative (음성)","검출되지 않음"]],note:"제출된 혈청 검체에서 테트로도톡신이 검출되지 않았습니다."},
neuro:{sample:"신경학적 진찰 기록",rows:[["안구","양측 안검하수 · 복시","지속 상방 주시 시 악화"],["근력","반복 동작에서 근력 감소","휴식 후 부분 회복"],["감각","통각·촉각 보존","뚜렷한 감각 이상 없음"],["심부건반사","양측 보존","2+"],["동공","양측 동등, 대광반사 정상","국소 소견 없음"]],note:g.airway?"기도 확보 전 진찰 기록과 안정화 뒤 가능한 범위의 신경학적 재평가를 전문팀이 대조했습니다.":"반복 동작 및 휴식 전후 변화를 함께 관찰했습니다."},
resp:{sample:"침상 호흡근 평가",rows:[["체중","72 kg","측정"],["FVC",g.fvc.toFixed(1)+" L","약 "+Math.round(g.fvc*1000/72)+" mL/kg"],["NIF",g.nif+" cmH₂O","흡기 근력 감소 정도와 추세 평가"],["분비물·기침",g.turn===1?"기침 약화":"분비물 처리 및 기침 약화 심화","기도 보호 능력 평가"]],note:"측정은 환자가 협조 가능한 상태에서 시행했습니다. 단일 수치만으로 기도 관리 여부를 결정하지 않습니다."},
gas:{sample:"동맥혈"+(g.airway?" · 기계환기 중":g.tx.oxygen?" · 산소 공급 중":" · 실내 공기"),rows:[["pH",String(abg[0]),"7.35–7.45",abg[0]<7.35?"LOW":""],["PaCO₂",abg[1]+" mmHg","35–45",abg[1]>45?"HIGH":""],["PaO₂",(g.tx.oxygen&&!g.airway?Math.max(abg[2],92):abg[2])+" mmHg","산소 공급 조건 고려"],["HCO₃⁻",abg[3]+" mmol/L","22–26"]],note:"환기 상태와 산소화는 구분하여 평가합니다."},
ecg:{sample:"심전도 판독",rows:[["리듬",g.hr>100?"동성 빈맥":"정상 동율동","현재 리듬"],["심박수",g.hr+" bpm","60–100"],["ST 변화","급성 허혈 소견 없음","임상과 종합"]],note:"검사 시점의 리듬입니다."},
brain:{sample:"뇌 영상 판독",rows:[["비조영 CT","급성 출혈 없음","초기 허혈 배제 불가"],["확산강조 MRI","급성 뇌경색 소견 없음","신경학적 진찰과 종합"]],note:"안정화 후 전문팀이 필요한 영상검사를 진행했습니다."},
rns:{sample:"신경생리 검사",rows:[["저빈도 반복신경자극","3 Hz","척골신경·안면신경 평가"],["복합근육활동전위","첫 반응 대비 네 번째 반응 17% 감소","비정상 감소 반응"],["판독","신경근 전달 장애를 시사","임상 소견과 함께 해석"]],note:"신경과 전문팀이 검사 적합성과 영향을 주는 약물을 확인했습니다."},
achr:{sample:"혈청 · 자가항체",rows:[["AChR 결합항체","Positive (양성)","검사실 기준 양성"],["판독","자가항체 검출","임상과 종합"]],note:"교육용으로 검사 회신 시간을 압축했습니다. 실제 항체 검사 소요시간은 기관별로 다릅니다."},
follow:{sample:"집중치료 추적 기록",rows:[["기도","기관삽관 유지","분비물 관리"],["환기","기계환기 보조 중","가스교환 및 호흡 노력 추적"],["근력","급성기 근력 저하 지속","면역치료 반응은 수일에 걸쳐 평가"],["연하","경구 섭취 보류","회복 후 재평가"]],note:"면역치료 즉시 근력이 회복되었다고 판정하지 않습니다. 전문팀이 치료 반응 및 안전한 환기 이탈을 추적합니다."}
})[type];}
function testVisible(x){if(x.type==="resp")return !g.airway&&g.turn<=3;if(x.type==="brain")return !!g.airway;if(x.type==="rns")return !!(g.airway&&g.tx.consult);if(x.type==="achr")return !!g.tx.consult;if(x.type==="follow")return !!g.airway;return true;}
function testLocked(x,i){return !testVisible(x)||(x.type==="resp"||x.type==="gas"?g.labs.some(r=>r.type===x.type&&r.taken===g.turn):g.x.has(i));}
function study(i){const x=X[i];if(!x||!canAct(x.cost||2,true)||testLocked(x,i))return;gameplay.spend(x.cost||2,1, { id: "LAB-"+(i+1), label: x.title });g.x.add(i);const d=reportData(x.type);const r={...d,title:x.title,type:x.type,sample:d.sample||"정맥혈",taken:g.turn,time:TIMES[g.turn-1],status:x.delay?"pending":"done"};if(x.delay){r.ready=g.turn+1;r.pendingData={rows:r.rows,note:r.note};r.rows=[];r.note="검사실 접수 완료. 결과 보고를 기다리고 있습니다.";}g.labs.push(r);if(x.type==="follow")g.follow=true;log(x.delay?"검사 의뢰 · "+x.title:"검사 결과 · "+x.title,x.delay?"검사 진행 중입니다.":"보관함에서 결과를 확인할 수 있습니다.");render();openReport(g.labs.length-1);}
function release(force=false){return UGCore.releaseReports(g.labs,g.turn,{force,answerKey:"pendingData",onRelease:r=>log("검사 결과 회신 · "+r.title,"검사 보관함에 결과가 등록되었습니다.")});}
function evidence(){return g.x.has(3)||g.labs.some(r=>["rns","achr"].includes(r.type)&&r.status==="done")||(g.h.has(2)&&g.h.has(3));}
function treatmentVisible(t){if(["ivig","plex"].includes(t.key))return !!(g.tx.consult&&evidence());if(t.key==="rescue")return g.crash&&!g.rescued&&!g.airway;return true;}
function treatmentLocked(t,i){return !treatmentVisible(t)||g.t.has(i)||(t.key==="airway"&&!!g.airway)||(["ivig","plex"].includes(t.key)&&!!(g.tx.ivig||g.tx.plex));}
function protect(){g.airway=g.turn;g.rescued=g.crash;g.spo2=98;g.rr=16;g.hr=96;g.sbp=120;g.dbp=74;g.co2=40;}
function treat(i){const t=T[i];if(!t||!canAct(t.cost||2,false)||treatmentLocked(t,i))return;gameplay.spend(t.cost||2, 0, { id: "TX-"+(i+1), label: t.title });g.t.add(i);g.tx[t.key]=g.turn;let response="";
if(t.key==="airway"||t.key==="rescue"){protect();response=g.crash?"응급 소생팀이 기도와 환기를 확보했습니다. 저산소 상태의 영향을 추적하며 집중치료를 지속합니다.":"응급·중환자 전문팀이 진행성 구음·연하 및 호흡근 약화를 평가하여 기관삽관과 기계환기를 시작했습니다. 산소화와 환기는 안정되지만 원인 치료는 별도로 필요합니다.";}
if(t.key==="consult")response="신경과·중환자의학과 회신: 신경근 전달 장애 및 독성·구조적 원인을 함께 평가합니다. 호흡 관리에 검사 결과를 기다리지 않습니다. 임상 근거가 확보되면 급성 면역치료를 검토합니다.";
if(t.key==="ivig")response="전문팀이 신기능·혈전 위험 등을 확인하고 정맥 면역글로불린(IVIG) 치료를 시작했습니다. 적정 용량과 투여 일정은 전문팀이 결정합니다. 수일에 걸친 근력 반응을 추적하며 기계환기는 유지합니다.";
if(t.key==="plex")response="전문팀이 치료 적응증과 순환 상태를 평가해 혈장교환술을 시작하도록 연계했습니다. 치료 반응은 수일 동안 평가하며 환기 지원을 유지합니다.";
if(t.key==="oxygen"){g.spo2=Math.min(99,g.spo2+2);response="산소화와 활력징후 감시를 강화했습니다. 산소 공급만으로 저환기나 기도 보호 장애가 해결되지는 않습니다.";}
if(t.key==="fluid")response="정맥로 및 체액 상태를 재평가했습니다. 필요한 유지 수액을 조정하되 근력 자체의 호전은 없습니다.";
if(t.key==="toxic")response="중독 전문팀 회신: 노출력과 신경학적 소견을 함께 평가합니다. 특정 해독제는 없으므로 필요한 호흡 지원과 감시를 유지합니다.";
if(t.key==="oral")response="연하장애 및 기도 분비물 위험 때문에 경구 피리도스티그민 등 증상조절제의 시작은 전문팀이 보류했습니다. 안정화 후 적절한 시점을 재평가합니다.";
if(t.key==="observe")response="활력징후와 자발호흡을 확인했습니다. 관찰은 원인 치료나 기도 보호를 대신하지 않습니다.";
g.response+=(g.response?"\n\n":"")+response;log(t.title,response);render();}
function openReport(i){const r=g.labs[i];if(r){const {pendingData,...visible}=r;UGReports.open({...visible,patient:"CASE 013 · 58세 남성"});}}
function next(){if(g.ended)return;UGReports.close();if(g.turn===4){release(true);finish();return;}gameplay.advance();g.response="";g.latestDialogue="";
if(!g.airway){const v=[[98,94,20,15,2.4,-28,42],[97,104,24,15,1.6,-20,49],[95,118,32,15,.9,-12,61],[85,132,8,8,.4,-7,78]][g.turn-1];[g.spo2,g.hr,g.rr,g.gcs,g.fvc,g.nif,g.co2]=v;if(g.tx.oxygen&&g.turn<4)g.spo2=Math.min(99,g.spo2+1);if(g.turn===4){g.crash=true;g.sbp=86;g.dbp=52;log("응급 이벤트 · 호흡부전","자발호흡이 불충분하고 의식이 저하됩니다. 응급팀이 즉시 평가하며 응급 소생 및 기계환기가 필요합니다.","alert");}else log("진료 경과 · "+TIMES[g.turn-1],g.turn===2?"발음과 기침하는 힘이 더 약해졌습니다.":"분비물 처리와 자발호흡이 악화됩니다.","alert");}
else{g.spo2=98;g.hr=Math.max(88,g.hr-2);g.rr=16;g.co2=40;log("진료 경과 · "+TIMES[g.turn-1],"기계환기로 가스교환을 유지합니다. 신경근육 기능 자체의 회복은 아직 확인되지 않았습니다.");}
release();render();}
function finish(){if(g.ended)return;release(true);gameplay.endActions();$("ending").classList.remove("hidden");$("diagnosisForm").classList.remove("hidden");$("endingTitle").textContent="최종 소견";$("endingBody").textContent="환자의 병력, 검사와 처치 경과를 종합해 진단 및 이후 치료 방침을 선택하세요.";render();$("ending").scrollIntoView({behavior:"smooth",block:"start"});}
function submitFinal(){if(!g.ended||g.submitted)return;const guess=$("guess").value,plan=$("plan").value;if(!guess||!plan){alert("진단과 이후 치료 방침을 선택해 주세요.");return;}g.submitted=true;$("submit").disabled=true;let out,title,body;
const objective=g.x.has(3)||g.labs.some(r=>["rns","achr"].includes(r.type)&&r.status==="done");
const ready=guess==="mg"&&plan==="immune"&&g.airway>0&&g.airway<=2&&!g.crash&&g.h.has(2)&&g.h.has(3)&&objective&&g.tx.consult&&(g.tx.ivig||g.tx.plex)&&g.follow;
if(ready){out="A";title="이번에는 다른 실수였습니다";body="집중치료실에서 며칠에 걸친 치료와 호흡 재활을 이어갔습니다. 종수 씨는 전문팀의 평가를 거쳐 기계환기를 벗어나고, 천천히 식사를 다시 시작했습니다.\n\n“그래도 선생님, 이번에는 제가 복어를 잘못 손질한 건 아니잖습니까?”\n\n아내가 그의 어깨를 가볍게 두드렸습니다.\n\n“앞으로 복어 먹을 생각은 하지도 마.”\n\n종수 씨는 웃으려다 아내의 표정을 보고 조용히 고개를 끄덕였습니다.\n\n스무 해의 경험만으로 모든 것을 알 수는 없었습니다. 환자도, 의사도."; }
else if(g.airway&&g.airway<=2&&!g.crash){out="B";title="그래도 숨은 쉬고 있습니다";body="선제적인 기도 확보 덕분에 호흡부전은 관리할 수 있었습니다. 하지만 원인 평가나 후속 치료 계획은 충분하지 않았습니다. 종수 씨는 집중치료실에서 전문팀의 추가 진단과 치료를 기다립니다.\n\n아내는 그의 손을 잡았습니다. “일단 살아서 다행이지.”";}
else if(g.airway===3&&!g.crash){out="C";title="늦어진 결정";body="호흡과 분비물 처리가 심하게 악화된 뒤에야 응급 기도 관리가 시행되었습니다. 환자는 안정화되었지만 집중치료가 장기화됩니다.\n\n의료진은 조금 더 일찍 호흡 상태를 평가하고 대응할 수 있었는지 돌아봅니다.";}
else if(g.crash&&g.airway){out="D";title="기다림의 대가";body="호흡부전이 발생한 뒤 응급 소생으로 순환과 환기를 확보했습니다. 저산소성 손상 여부를 추적해야 하고 예후는 불확실합니다.\n\n아내는 집중치료실 밖에서 소식을 기다립니다.";}
else{out="E";title="돌아오지 못한 바다";body="호흡부전 이후 응급팀의 소생 노력에도 환자는 회복하지 못했습니다. 가상의 치명적 경과입니다.\n\n환자의 원인에 대한 판단이 무엇이었든, 호흡을 보호할 기회를 놓쳤습니다. 바다로 돌아가겠다는 약속은 지켜지지 못했습니다.";}
g.outcome=out;gameplay.complete(out);window.UGSFX?.ending(out);$("endingTitle").textContent="ENDING "+out+" · "+title;$("endingBody").textContent=body;$("final").textContent=out==="A"?"최종 진단 · 중증근무력증 위기(Myasthenic crisis). 신경근접합부의 자가면역 이상은 반복 사용에 따른 근력 저하, 안검하수, 복시, 연하장애와 호흡근 약화를 유발할 수 있습니다. 식사 전부터 지속된 변동성 증상과 신경학적 진찰이 중요한 단서였습니다. 테트로도톡신 중독 또한 급성 호흡마비를 일으킬 수 있으며 특이 해독제는 없습니다. 응급 상황에서 산소포화도나 특정 검사 결과만 기다려서는 안 됩니다. 기도 보호 및 환기 지원을 우선하고, 임상적으로 의심되는 위기에는 신경과와 급성 면역치료를 진행합니다. 실제 치료 시점과 예후는 환자별로 다릅니다. 과거에 사고가 없었다고 복어가 안전한 것은 아닙니다. 자격 없는 손질·섭취를 피해야 합니다.\n\n미확진 · SEASON II / CASE 013":"";$("final").classList.toggle("hidden",out!=="A");$("diagnosisForm").classList.add("hidden");}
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
 window.UGSFX?.observe(g.turn,p[5],g.ended);$("vitals").innerHTML=[["체온",p[3]+"°C"],["혈압",p[4]+" mmHg"],["심박수",p[5]+" bpm"],["호흡수",p[6]+"/min"],["SpO₂",p[7]+"%"],["GCS",g.airway?"삽관 · 평가 제한":g.gcs+" / 15"],["현장 혈당",g.glucose+" mg/dL"]].map(v=>'<div><small>'+esc(v[0])+'</small><b>'+esc(v[1])+'</b></div>').join("");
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
