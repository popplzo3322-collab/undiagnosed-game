/* Interactive rules and presentation for CASE 009. */
"use strict";

const gameplay = UGGame.openCase("case-009");
const scenes = createLegacySceneView("case009SceneImages", { endings: { A: 6, B: 7, "B-rescue": 8, "B-source": 9, C: 4, D: 10, "D-support": 3, "D-circulatory-failure": 11 } });

const BOOK=Object.fromEntries(Object.entries(window.caseReference).map(([label,e])=>[label,e.title+"\n\n"+e.body]));

const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
let g,tab="history",bookTab="활력징후";
function reset(){UGUI.prepareCase();scenes.showEnding($("endingScene"));g=gameplay.reset({h:new Set(),x:new Set(),t:new Set(),labs:[],logs:[],tx:{},ended:false,submitted:false,met:32,crisis:false,rescue:false,verified:false,response:"",latestDialogue:"",outcome:null});tab="history";bookTab="활력징후";for(const id of ["ending","final","diagnosisForm","labmodal"])$(id).classList.add("hidden");$("intro").classList.remove("hidden");document.body.classList.add("case-intro-open");$("intro").scrollTop=0;for(const id of ["guess","plan","memo"])$(id).value="";$("submit").disabled=false;log("응급실 접수","식사 이후 두통과 호흡곤란, 입술과 손끝 색 변화가 발생했습니다.");render();}
function log(title,body,tone){window.UGSFX?.log(title,body,tone);g.logs.unshift({turn:g.turn,title,body,tone:tone||""});}
function canAct(ap,test){return gameplay.can(ap,test?1:0);}
function historyVisible(i){return i!==11||(g.turn>=2&&g.t.size>0);}
function history(i){if(!H[i]||!historyVisible(i)||!canAct(1,false)||g.h.has(i))return;gameplay.spend(1, 0, { id: "H-"+(i+1), label: H[i][0] });g.h.add(i);const h=H[i];let speaker=h[2],answer=h[3];if(i===11){if(g.crisis&&!g.rescue){speaker="친구";answer="아까보다 대답이 느려졌어요. 자꾸 눈을 감으려고 해요.";}else if(g.met<=5){answer="머리가 덜 아프고 숨쉬기가 훨씬 편해졌어요.";}else{answer=g.tx.oxygen?"산소를 받고 있는데도 아직 답답해요. 머리도 계속 아프고요.":"아직 숨이 답답하고 머리도 계속 아파요.";}}
if(i!==11&&g.crisis&&!g.rescue&&speaker==="박민재"){
 speaker="친구";
 if(i===1)answer="민재랑 빵, 샐러드, 민재가 만든 햄을 같이 먹었어요.";
 else if(i===2)answer="민재가 직접 만든 햄이에요. 재료나 양을 어떻게 맞췄는지는 저는 몰라요.";
 else answer="민재가 지금 대답하기 힘들어 보여요. 그 부분은 제가 정확히 몰라요.";
}
g.latestDialogue="의료진: "+h[1]+"\n\n"+speaker+": “"+answer+"”";log("문진 · "+h[0],g.latestDialogue);render();if(window.matchMedia&&window.matchMedia("(max-width:820px)").matches)$("latestDialogue").scrollIntoView({block:"nearest",behavior:"smooth"});}
function encounterState(){const better=g.met<=5, bad=g.crisis&&!g.rescue;const title=bad?"의식 및 순환 변화":better?"호흡곤란 완화":g.tx.mb?"치료 후 집중 관찰":"지속되는 청색증";const speech=bad?"환자가 질문에 느리게 반응하고 눈을 감으려 합니다. 맥박이 빨라지고 혈압이 떨어집니다.":better?"환자가 숨을 고르며 문장을 끝까지 말합니다. 입술의 검푸른 색이 옅어졌습니다.":g.tx.oxygen?"산소를 투여 중입니다. 환자는 조금 덜 답답하다고 하지만 입술의 색과 측정 수치는 크게 변하지 않았습니다.":"환자가 가슴을 쓸어내리며 숨을 빠르게 쉽니다. 입술과 손끝은 검푸르게 보입니다.";return ["S"+g.turn+" · 진료 경과",title,speech+(g.response?"\n\n"+g.response:""),"36.7",bad?"88/54":g.rescue?"108/68":better?"120/76":"118/76",bad?"138":better?"88":String(116+Math.max(0,g.met-32)),bad?"34":better?"18":"26",better?"97":g.tx.oxygen?"86":"85","활력징후와 직접 얻은 검사 결과를 함께 해석하세요.",bad?4:better?5:g.tx.oxygen?3:2];}
function bloodFigure(m,arterial){const color=m>=20?"#573124":m>=8?"#753e31":"#a61e2e";const label=arterial?"동맥혈 채혈 검체":"정맥혈 채혈 검체";return '<figure style="margin:0;background:#e9edf0"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 300" role="img" aria-label="'+label+'의 교육용 색상 모식도"><defs><linearGradient id="glass"><stop stop-color="#a9b6be"/><stop offset=".22" stop-color="#f8fbfc"/><stop offset=".8" stop-color="#e1e6ea"/><stop offset="1" stop-color="#96a5ad"/></linearGradient><linearGradient id="blood"><stop stop-color="#291513"/><stop offset=".25" stop-color="'+color+'"/><stop offset=".72" stop-color="'+color+'"/><stop offset="1" stop-color="#38201e"/></linearGradient></defs><rect width="640" height="300" fill="#e9edf0"/><ellipse cx="320" cy="264" rx="95" ry="12" fill="#bfc7cd"/><rect x="272" y="48" width="96" height="211" rx="24" fill="url(#glass)" stroke="#8a9aa2" stroke-width="2"/><path d="M280 122H360V234Q360 251 340 251H300Q280 251 280 234Z" fill="url(#blood)"/><ellipse cx="320" cy="122" rx="40" ry="6" fill="'+color+'"/><rect x="280" y="36" width="80" height="34" rx="5" fill="#64748b"/><path d="M290 80V230" stroke="white" stroke-width="4" opacity=".5"/><rect x="284" y="164" width="72" height="46" rx="4" fill="#edf1f3" opacity=".93"/><text x="320" y="182" text-anchor="middle" fill="#263848" font-size="12">CASE 009</text><text x="320" y="198" text-anchor="middle" fill="#263848" font-size="11">SPECIMEN</text><text x="20" y="25" fill="#263848" font-size="16">'+label+'</text><text x="20" y="285" fill="#526675" font-size="13">교육용 가상 검체 모식도 · 실제 검체 사진 아님</text></svg></figure>';}
function reportData(type){const m=g.met,oxygen=!!g.tx.oxygen,pa=oxygen?230:92,calc=oxygen?99:97,fo=(100-m-0.8-(oxygen?0.4:2)).toFixed(1);
const fractions=[["O₂Hb (분획) ",fo+"%","측정 분획"],["COHb","0.8%","비흡연자 < 2%"],["MetHb",m.toFixed(1)+"%","< 1.5%",m>1.5?"HIGH":""],["HHb",oxygen?"0.4%":"2.0%","탈산소혈색소 분획"]];
const sampleNote=m>=20?"채혈 검체가 일반적인 혈액 색보다 짙은 갈색을 띱니다. 색만으로 원인을 확정할 수 없습니다.":"채혈 검체의 색과 검사 결과를 임상 경과와 함께 해석합니다.";
return {cbc:{sample:"EDTA 정맥 전혈",figure:bloodFigure(m,false),figureLabel:"채혈 검체",rows:[["WBC","7,800 /µL","4,000–11,000"],["호중구","62%","40–70%"],["림프구","28%","20–40%"],["단핵구","7%","2–8%"],["호산구","2%","1–4%"],["호염기구","1%","0–1%"],["RBC","5.00 ×10⁶/µL","4.5–5.9"],["Hb","15.0 g/dL","13–17"],["Hct","45%","40–52"],["MCV","90 fL","80–100"],["PLT","248,000 /µL","150,000–450,000"]],note:"혈구 수치에 뚜렷한 이상은 없습니다. "+sampleNote},
crp:{sample:"정맥혈",rows:[["CRP","1.2 mg/L","< 5"]],note:"참고 범위 내입니다."},
abg:{sample:"동맥혈",figure:bloodFigure(m,true),figureLabel:"동맥혈 검체",rows:[["산소 투여 상태",oxygen?"고농도 산소":"실내 공기","채혈 시점"],["pH",m>=40?"7.31":"7.42","7.35–7.45",m>=40?"LOW":""],["PaCO₂","35 mmHg","35–45"],["PaO₂",pa+" mmHg",oxygen?"산소 투여 조건에 따라 해석":"80–100"],["계산 SaO₂",calc+"%","PaO₂ 기반 추정치"],["동시 SpO₂",m<=5?"97%":oxygen?"86%":"85%","95–100%",m>5?"LOW":""],["젖산",m>=40?"5.1 mmol/L":m<=5?"1.3 mmol/L":"2.7 mmol/L","0.5–2.0",m>5?"HIGH":""]],note:sampleNote+" 일반 혈액가스의 계산 포화도는 혈색소 분획의 직접 측정값이 아닙니다."},
co:{sample:"동맥혈 · 다파장 CO-oximetry",rows:fractions,note:"분획의 합은 100%입니다. 검사실 참고치와 증상을 종합합니다."},
repeat:{sample:"동맥혈 · 다파장 CO-oximetry",rows:fractions.concat([["젖산",m<=5?"1.3 mmol/L":"2.7 mmol/L","0.5–2.0",m>5?"HIGH":""]]),note:"치료 이후 채혈 시점의 결과입니다. 추가 모니터링 필요성은 임상 상태에 따라 판단합니다."},
xray:{sample:"흉부 단순 방사선",rows:[["폐야","뚜렷한 침윤 없음","기흉 소견 없음"]],note:"단순 영상으로 모든 호흡곤란 원인을 배제하지 못합니다."},
ecg:{sample:"12유도 심전도",rows:[["리듬",m<=5?"정상 동율동":"동성 빈맥","규칙적인 QRS"],["ST 분절","뚜렷한 급성 상승 없음","임상 소견 종합"]],note:"심박수 변화는 비특이적입니다."},
chem:{sample:"정맥혈",rows:[["Na","139 mmol/L","135–145"],["K","4.1 mmol/L","3.5–5.0"],["Cr","1.0 mg/dL","0.7–1.3"],["혈당","108 mg/dL","임상 상황에 따라 해석"]],note:"뚜렷한 급성 전해질 이상은 없습니다."},
trop:{sample:"정맥혈",rows:[["hs-TnI","4 ng/L","검사실 상한 19 ng/L"]],note:"검사 시점의 소견입니다."},
ct:{sample:"폐동맥 CT 혈관조영",rows:[["폐동맥","뚜렷한 급성 폐색 없음","영상 판독"]],note:"확보한 영상에서 급성 폐동맥 혈전은 확인되지 않습니다."}}[type];}
function testVisible(x){return x.type!=="repeat"||!!g.tx.mb&&g.turn>g.tx.mb;}
function testLocked(x,i){return !testVisible(x)||(x.type==="repeat"?g.labs.some(r=>r.type==="repeat"&&r.taken===g.turn):g.x.has(i));}
function study(i){const x=X[i];if(!x||!canAct(x.cost||2,true)||testLocked(x,i))return;gameplay.spend(x.cost||2,1, { id: "LAB-"+(i+1), label: x.title });g.x.add(i);const index=g.labs.length;g.labs.push({...reportData(x.type),title:x.title,type:x.type,taken:g.turn,status:"done"});if(x.type==="repeat")g.verified=g.met<=5;log("검사 · "+x.title,"검사 결과 보관함에서 상세 결과를 확인할 수 있습니다.");render();openReport(index);}
function treatmentVisible(t){if(t.key==="mb")return g.x.has(3);if(t.key==="source")return g.h.has(1)&& (g.h.has(2)||g.h.has(3));if(t.key==="rescue")return g.crisis;return true;}
function treatmentLocked(t,i){return !treatmentVisible(t)||g.t.has(i);}
function treat(i){const t=T[i];if(!t||!canAct(t.cost||2,false)||treatmentLocked(t,i))return;gameplay.spend(t.cost||2, 0, { id: "TX-"+(i+1), label: t.title });g.t.add(i);g.tx[t.key]=g.turn;
const responses={oxygen:"고농도 산소를 공급하고 기도와 호흡을 반복 평가합니다. 환자의 산소포화도 측정값은 크게 변하지 않습니다.",fluid:"혈압과 체액 상태에 따라 순환 지지 및 재평가를 시행합니다.",broncho:"뚜렷한 기도 협착 소견이 없으며 청색증은 지속됩니다.",allergy:"두드러기나 기도 부종이 확인되지 않습니다. 환자의 청색증은 지속됩니다.",mb:"전문팀이 분획 결과와 G6PD 결핍 가능성, 약물 상호작용 및 안전성을 평가했습니다. 가상 환자에서는 투여를 금지할 근거가 확인되지 않아 치료를 시작하며 반응을 재평가합니다.",monitor:"심전도, 의식, 호흡 및 순환의 연속 감시를 시작합니다.",source:"남은 음식의 섭취를 중단하도록 안내하고 동행인을 별도 평가에 연계했습니다. 음식 관련 정보와 검체는 관계 기관에 인계해 원인을 확인하도록 합니다.",rescue:"기도·호흡·순환에 대한 응급 대응과 집중치료를 시작합니다. 원인에 대한 치료와 전문팀 평가도 이어갑니다."};
if(t.key==="rescue")g.rescue=true;g.response+=(g.response?"\n\n":"")+responses[t.key];log(t.title,responses[t.key]);render();}
function openReport(i){const r=g.labs[i];if(r)UGReports.open({...r,patient:"CASE 009 · 29세 남성"});}
function next(){if(g.ended)return;UGReports.close();if(g.turn===4){finish();return;}
if(g.tx.mb){g.met= g.turn===g.tx.mb?4:2;}else{g.met=Math.min(48,g.met+5);}
gameplay.advance();g.response="";g.latestDialogue="";
if(g.met>=42&&!g.crisis){g.crisis=true;log("응급 이벤트 · 급격한 상태 변화","환자의 반응이 느려지고 혈압이 떨어집니다. 즉각적인 응급 평가와 집중치료가 필요합니다.","alert");}
else log("진료 경과",g.met<=5?"입술 색과 호흡곤란이 점차 개선됩니다. 추적 검사를 통해 치료 반응을 확인합니다.":"환자의 두통과 청색증이 계속됩니다.");
render();}
function finish(){if(g.ended)return;gameplay.endActions();$("ending").classList.remove("hidden");$("diagnosisForm").classList.remove("hidden");$("endingTitle").textContent="최종 소견";$("endingBody").textContent="검사와 처치 기록을 바탕으로 최종 진단 및 이후 관리 방침을 제출하세요.";render();$("ending").scrollIntoView({behavior:"smooth",block:"start"});}
function submitFinal(){if(!g.ended||g.submitted)return;const guess=$("guess").value,plan=$("plan").value;if(!guess||!plan){alert("진단과 처치를 선택해 주세요.");return;}g.submitted=true;$("submit").disabled=true;
let title,body,out;
const supportiveOnly=Boolean(g.tx.oxygen&&g.tx.fluid&&!g.tx.mb&&!g.rescue);
const ready=guess==="met"&&plan==="follow"&&g.tx.oxygen===1&&g.x.has(3)&&g.tx.mb&&g.verified&&g.tx.monitor&&g.tx.source&&!g.crisis;
if(g.crisis&&g.met>42&&!g.rescue&&!g.tx.mb&&!g.tx.oxygen&&!g.tx.monitor){
 out="D-circulatory-failure";title="호명에 돌아오지 않은 대답";
 body="청색증과 의식 저하가 이어졌습니다. 산소 공급과 지속 감시가 시작되지 않았고, 혈압이 떨어진 뒤에도 응급 대응이 지연되었습니다. 의료진은 뒤늦게 호흡과 순환을 지지했지만 심한 조직 저산소증과 순환부전에서 회복하지 못해 환자는 사망했습니다. 친구는 병실 밖에서 마지막으로 불렀던 이름을 떠올렸습니다.";
}else if(ready){out="A";title="다시 돌아온 색";body="치료 후 입술의 검푸른 색이 서서히 사라졌습니다. 추적 혈액검사와 집중 관찰을 마친 민재 씨는 한결 편해진 표정으로 친구를 바라봤습니다.\n\n“내가 만든 음식 때문에 너까지 고생했네.”\n\n친구는 고개를 저었습니다. “다음에는 같이 사 먹자. 일단 네가 괜찮아서 다행이야.”\n\n남은 식품은 관계 기관에 인계되었고, 후속 조사에서 식품 제조 중 아질산염 관련 오염 사고가 확인되었습니다. 동행인도 필요한 평가를 받았습니다.\n\n며칠 뒤, 두 사람은 평범한 저녁 식사를 함께했습니다. 그날은 숨을 고를 필요가 없었습니다.";}
else if(supportiveOnly){out="D-support";title="답답한 숨";body="산소 공급과 지지치료에도 청색증이 계속됩니다. 원인 치료가 늦어 환자는 집중적인 재평가가 필요합니다.\n\n“숨은 쉬고 있는데… 왜 이렇게 힘들죠?”\n\n민재 씨가 처음 던진 질문은 아직 답을 얻지 못했습니다.";}
else if(g.crisis&&!g.rescue){out="C";title="닿지 못한 산소";body="민재 씨의 대답이 점점 느려졌습니다. 친구는 그의 이름을 반복해서 불렀습니다.\n\n의식과 순환이 악화되었지만 적절한 응급 대응이 늦었습니다. 의료진은 위중한 상태로 환자를 집중치료실에 인계합니다.\n\n친구는 응급실 복도에서 식어버린 저녁을 떠올렸습니다.";}
else if(g.crisis&&g.tx.mb){out="B";title="늦게 찾아온 안도";body="응급 대응으로 위기를 넘기기 위한 집중치료가 시작되었습니다. 친구는 병실 밖에서 기다립니다.\n\n“이제 괜찮아지는 거죠?”\n\n원인에 대한 치료와 재평가가 아직 필요합니다. 두 사람의 저녁은 조금 더 미뤄졌습니다.";}
else if(g.crisis&&g.rescue&&!g.tx.mb){out="D";title="답답한 숨";body="응급 대응으로 호흡과 순환을 지지하고 있지만 원인 치료가 시작되지 않았습니다. 환자는 집중치료실에서 재평가를 받습니다.\n\n친구는 병실 밖에서 민재 씨의 이름을 조용히 불렀습니다.";}
else if(g.tx.mb&&g.verified&&!g.tx.source){out="B";title="남겨진 식탁";body="민재 씨의 호흡과 입술 색이 호전되었습니다. 그러나 함께 먹은 사람과 남은 음식에 대한 평가가 충분하지 않았습니다.\n\n친구가 물었습니다. “집에 있는 건 어떻게 해야 할까?”\n\n의료진은 추가 노출 가능성을 확인하기 위해 후속 연락과 평가를 이어갑니다.";}
else{out="B";title="아직 끝나지 않은 검사";body="원인에 대한 치료를 시작했습니다. 그러나 치료 반응과 이후 관리가 충분히 확인되지 않았습니다.\n\n민재 씨는 병실 침대에 기대어 말했습니다. “조금은 괜찮아진 것 같아요.”\n\n의료진은 추가 관찰과 검사를 이어갑니다.";}
g.outcome=out;const endingId=({"늦게 찾아온 안도":"B-rescue","남겨진 식탁":"B-source"})[title]||out;gameplay.complete(endingId);scenes.showEnding($("endingScene"), endingId);const grade=out.startsWith("D-")?"D":out;window.UGSFX?.ending(grade);$("endingTitle").textContent="ENDING "+grade+" · "+title;$("endingBody").textContent=body;
$("final").textContent=out==="A"?"최종 진단 · 후천성 메트헤모글로빈혈증. 아질산염 관련 식품 오염이 원인인 가상 사례입니다. 헤모글로빈의 철이 산화되면 산소 운반과 방출이 저해됩니다. CBC의 총 혈색소량이 정상이어도 조직 산소 공급에 문제가 발생할 수 있습니다. 일반 SpO₂와 계산 SaO₂의 차이, 갈색 혈액, CO-oximetry의 MetHb 상승이 주요 단서입니다. 전문팀은 산소 공급, 노출 차단, 메틸렌블루의 적합성 및 치료 반응을 평가합니다. 실제 응급진료에서는 상태에 따라 확인 검사와 치료를 병행해야 하며 G6PD 결핍과 약물 상호작용 등 주의사항이 있습니다.":"";$("final").classList.toggle("hidden",!(out==="A"));}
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
