/* Interactive rules and presentation for CASE 003. */
const gameplay = UGGame.openCase("case-003", { apPerTurn: 6 });
const scenes = createLegacySceneView("case003SceneImages", {
  clues: { "H-03": 9 },
  endings: { both: 10, bothIncomplete: 11, human: 12, dog: 13, none: 14 }
});

const BOOK=Object.fromEntries(Object.entries(window.caseReference).map(([label, entry])=>[label, entry.title+"\n\n"+entry.body]));

let g,tab="history",book="활력징후";
const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function log(title,body){window.UGSFX?.log(title,body);g.logs.unshift({turn:g.turn,title,body});}
function reset(){UGUI.prepareCase();$("memo").value="";g=gameplay.reset({h:new Set(),x:new Set(),d:new Set(),t:new Set(),logs:[],reportList:[],pending:[],results:{},ended:false,guess:false,support:false,humanResponse:null,dogResponse:null,firstTurns:{h:{},x:{},d:{},t:{}}});tab="history";book="활력징후";$("intro").classList.remove("hidden");$("intro").scrollTop=0;$("ending").classList.add("hidden");$("final").classList.add("hidden");$("final").textContent="";$("diagnosisForm").classList.remove("hidden");$("endingTitle").textContent="두 개의 기록, 두 개의 질문";$("endingIntro").textContent="결말은 앞선 행동으로 결정되며 정답과 후일담은 제출 후 공개됩니다.";$("submit").disabled=false;$("humanGuess").value="";$("linkGuess").value="";log("구급대 인계","신원 미상의 성인 남성이 의식저하로 이송되었습니다. 초기 기도·호흡·순환 확인과 현장 혈당 측정은 응급 안정화의 일부로 즉시 시행합니다. 혈당 104 mg/dL.");render();}
function human(){if(g.turn===1)return ["S1 · 초진","대답 없는 환자","환자는 신음소리만 내며 눈을 오래 뜨지 못합니다. 구급대가 반응 저하와 발열을 보고합니다.\n\n긴급 기도·호흡·순환 평가와 혈당 측정이 먼저 시행되었습니다.", "39.0°C","94/60","118","23","96%"];
if(g.turn===2)return ["S2 · 진행","흐려지는 의식",(g.firstTurns.t[1]&&g.firstTurns.t[1]<g.turn)?"수액 및 집중관찰 후 혈압은 다소 안정적이지만 환자는 여전히 혼돈 상태입니다. 반복해서 잠들고 질문에 답하지 못합니다.":"환자는 질문에 반응하지 못하고 눈을 감고 있습니다. 혈압 저하가 지속되어 집중관찰이 필요합니다.","39.2°C",(g.firstTurns.t[1]&&g.firstTurns.t[1]<g.turn)?"105/66":"90/54","122","24","95%"];
if(g.turn===3)return ["S3 · 경과","설명되지 않은 발열",(g.firstTurns.t[1]&&g.firstTurns.t[1]<g.turn)?"수액과 집중관찰 후 혈압은 일부 회복되었으나 발열과 의식 변화는 아직 남아 있습니다.":"의식이 더 저하되고 혈역학적 불안정이 지속됩니다. 즉각적인 안정화가 필요한 상태입니다.","38.9°C",(g.firstTurns.t[1]&&g.firstTurns.t[1]<g.turn)?"108/68":"88/52","114","22","96%"];
return ["S4 · 재평가","최종 판단의 시간",(g.firstTurns.t[1]&&g.firstTurns.t[1]<g.turn)?"보존적 치료와 관찰이 계속됩니다. 의식이 조금씩 변동하지만, 정확한 원인과 경과에 대한 판단이 필요합니다.":"의식저하와 전신 상태 악화가 지속됩니다. 늦지 않게 집중 치료를 이어가야 합니다.","38.4°C",(g.firstTurns.t[1]&&g.firstTurns.t[1]<g.turn)?"110/70":"92/58","108","21","97%"];}
function dogState(){if(g.turn===1)return ["강아지 · 초기 보고","수의사가 첫 진찰을 진행 중입니다. 구토와 탈수가 관찰되었습니다.\n\n병원 직원: '강아지 역시 상태가 좋지 않습니다.'"];
if(g.results.doglepto)return ["강아지 · 전문 검사 도착","동물병원에서 감염병 검사 결과가 전달되었습니다. 자세한 내용은 사건 기록을 확인하십시오."+((g.firstTurns.d[6]&&g.firstTurns.d[6]<g.turn)?"\n\n치료 경과: 수의사는 신기능과 소변량을 계속 관찰하고 있습니다. 구토는 다소 줄었으나 아직 회복을 단정할 수 없습니다.":"")];
if(g.firstTurns.d[6]&&g.firstTurns.d[6]<g.turn)return ["강아지 · 치료 경과","동물병원에서 수액·항생제 치료와 신기능 감시가 이어지고 있습니다. 구토는 다소 줄었지만 여전히 기력이 없고 예후를 지켜봐야 합니다."];
return ["강아지 · 진료 중","강아지는 동물병원에서 수액과 진찰을 받고 있습니다. 검사 결과를 요청하면 새로운 자료를 받을 수 있습니다."];}
function can(cost,test){return gameplay.can(cost,test?1:0);}
function recordDog(text){g.dogResponse={turn:g.turn,description:(g.dogResponse&&g.dogResponse.turn===g.turn?g.dogResponse.description+"\n\n":"")+text};}
function act(kind,i){const cost=kind==="h"?1:kind==="d"?1:2;if(!can(cost,kind==="x"))return;const set=kind==="h"?g.h:kind==="x"?g.x:kind==="d"?g.d:g.t;if(set.has(i))return;
if(kind==="h"&&i===3&&!g.h.has(2))return;if(kind==="h"&&(i===4||i===5)&&!g.h.has(3))return;
const item=kind==="h"?H[i]:kind==="x"?X[i]:kind==="d"?D[i]:T[i];const code=kind==="h"?"H":kind==="x"?"LAB":kind==="d"?"DOG":"TX";
gameplay.spend(cost,kind==="x"?1:0,{id:code+"-"+(i+1),label:item[0]});set.add(i);g.firstTurns[kind][i]=g.turn;
if(kind==="x"&&item[2]){g.pending.push({type:item[2],due:g.turn+1});}
if(kind==="d"&&item[2]){g.pending.push({type:item[2],due:g.turn+1});}
if(kind==="t"&&(i===0||i===1||i===3))g.support=true;
if(kind==="t"){
const observations=[
"기도와 호흡·순환 상태를 다시 확인하고 있습니다. 진료팀이 환자의 변화를 계속 관찰합니다.",
"수액 투여 후 순환 상태를 재평가합니다. 혈압은 조금 상승했으나 의식저하와 발열은 지속됩니다.",
"항생제 투여를 시작했습니다. 직후에 발열이나 의식 변화가 사라지지는 않았습니다.",
"감염내과·중환자팀 회신: 원인 미상 발열과 의식 변화를 평가 중이며 감염관리, 순환·의식 감시를 유지합니다. 원인 검사를 확인한 뒤 치료 방침을 재평가합니다.",
"신경과 회신: 의식저하와 국소 신경 증상을 재평가하고 확보된 영상 자료를 검토합니다. 영상 또는 추가 평가 없이 원인을 확정하지 않습니다.",
"동물병원에 연락해 강아지의 입원 및 치료 상황을 확인했습니다. 수의사가 경과를 계속 평가합니다."
];
if(i===5){recordDog(observations[i]);}
else{g.humanResponse={turn:g.turn,description:(g.humanResponse&&g.humanResponse.turn===g.turn?g.humanResponse.description+"\n\n":"")+observations[i],treatment:i,treatments:[...(g.humanResponse&&g.humanResponse.turn===g.turn?(g.humanResponse.treatments||[g.humanResponse.treatment]):[]),i]};}
}
if(kind==="d"&&i===6){recordDog("동물병원 회신: 입원 및 수액·항생제 치료를 시작했습니다. 구토와 소변량, 신장기능을 추적합니다. 지금 당장 신장 기능이 정상화되지는 않습니다.");}
if(kind==="d"&&i===3){recordDog("동물병원 담당자는 수액·항생제 치료가 진행 중이라고 전합니다. 구토와 소변량을 반복 확인해야 합니다.");}
log(code+"-"+String(i+1).padStart(2,"0")+" · "+item[0],g.turn===4&&item[2]?item[1].replace(/다음 턴에?/g,"최종 보고 전 검사 결과 확인 단계에서"):item[1]);
 const report=(kind==="x"||(kind==="d"&&[1,2].includes(i)))?{title:item[0],patient:kind==="d"?"CASE 003 · 강아지":"CASE 003 · 사람",sample:kind==="d"?"동물병원 회신":"검사 기록",taken:g.turn,text:g.logs[0].body,status:item[2]?"pending":"done",key:item[2]||null}:null;if(report)g.reportList.push(report);
 if(kind==="t")log("처치·협진 회신",i===5?g.dogResponse.description:g.humanResponse.description);
 if(kind==="d"&&(i===3||i===6))log("동물병원 처치 회신",g.dogResponse.description);
 if(kind==="d"&&i===5)log("동물병원 감별 회신","매개체 노출 여부와 감염 가능성을 검토 중입니다. 해당 감별검사의 확정 결과는 이 행동만으로 제공되지 않습니다.");
render();if(report)UGReports.open(report);}
function deliverPending(final=false){const {due:arriving,pending}=UGCore.takeDue(g.pending,g.turn,{force:final});g.pending=pending;
for(const p of arriving){g.results[p.type]=true;
if(p.type==="sfts")log("전문검사 · 사람 검체","SFTS 바이러스 RT-PCR: 양성. 발열, 혈구감소 및 임상 경과와 함께 해석합니다.");
if(p.type==="lepto")log("전문검사 · 사람 검체","렙토스피라 PCR 및 현재 혈청학적 평가에서 감염을 뒷받침하는 소견이 확인되지 않았습니다. 검체 시점과 임상 경과를 함께 고려합니다.");
if(p.type==="doglepto")log("동물병원 전문검사 결과","동물병원: 렙토스피라 PCR 양성. 신손상과 구토 등 임상 소견을 종합하여 수의사가 치료를 이어갑니다.");
if(p.type==="culture")log("배양 중간 보고","현재까지 혈액배양에서 원인균이 확인되지 않았습니다. 최종 결과는 아직 확정되지 않았습니다.");
const report=g.reportList.find(r=>r.key===p.type);if(report){report.text=g.logs[0].body;report.status=p.type==="culture"?"preliminary":"done";}
}
return arriving.length;}
function next(){if(g.ended)return;if(g.turn===4){if(deliverPending(true)){render();$("journal").scrollIntoView({behavior:"smooth",block:"start"});return;}
const survival=survivalScores();
if(survival.hAlive&&(!survival.dAlive||!fullCaseEvidence())&&gameplay.gateDiagnosis("next",next))return;
gameplay.endActions();$("ending").classList.remove("hidden");
if(!survival.hAlive||!survival.dAlive||!fullCaseEvidence()){
const key=survival.hAlive&&survival.dAlive?"bothIncomplete":survival.hAlive?"human":survival.dAlive?"dog":"none";
gameplay.complete(key);
const epilogue=EPILOGUES[key];window.UGSFX?.ending("B");
$("endingTitle").textContent="마지막 기록";
$("endingIntro").textContent="진료가 끝났습니다. 이번 사건은 후일담만 공개됩니다.";
$("diagnosisForm").classList.add("hidden");
$("final").textContent=epilogue.title+"\n\n"+epilogue.body;
scenes.renderEnding($("final"), key);
$("final").classList.remove("hidden");
$("submit").disabled=true;g.guess=true;
}
render();$("ending").scrollIntoView({behavior:"smooth",block:"start"});return;}
gameplay.advance();deliverPending();
log("경과 관찰","새로운 상태 카드가 공개됩니다.");render();}
function fullCaseEvidence(){const assessment=survivalScores();return assessment.hScore===3&&assessment.dScore===3&&g.h.has(3);}
function survivalScores(){
const t=g.firstTurns.t,x=g.firstTurns.x,d=g.firstTurns.d;
const human=[
{ok:t[1]!==undefined&&t[1]<=2,label:"초기 수액 및 지지요법"},
{ok:t[3]!==undefined&&t[3]<=3,label:"적시에 감염내과·중환자 진료 협진"},
{ok:x[7]!==undefined&&x[7]<=3,label:"감염병 전문검사 조기 의뢰"}];
const dog=[
{ok:d[6]!==undefined&&d[6]<=2,label:"동물병원 입원·치료 조기 연계"},
{ok:d[1]!==undefined&&d[1]<=3,label:"강아지의 신장·간 상태 확인"},
{ok:d[2]!==undefined&&d[2]<=3,label:"강아지 감염병 전문검사 의뢰"}];
const hScore=human.filter(o=>o.ok).length,dScore=dog.filter(o=>o.ok).length;
return {human,dog,hScore,dScore,hAlive:hScore>=2&&human[0].ok,dAlive:dScore>=2&&dog[0].ok};
}

function showEnd(){
if(!g.ended||g.guess)return;
const h=$("humanGuess").value,l=$("linkGuess").value;
if(!h||!l){alert("두 항목을 모두 선택해 주세요.");return;}
const sc=survivalScores();if(!sc.hAlive||!sc.dAlive||!fullCaseEvidence())return;
g.guess=true;
const rightH=h==="sfts",rightL=l==="distinct";
const key=rightH&&rightL?"both":"bothIncomplete";
gameplay.complete(key,{clear:key==="both"});
const ep=EPILOGUES[key];window.UGSFX?.ending(rightH&&rightL?"A":"B");
const scoreLine=(items)=>items.map(o=>(o.ok?"✓ ":"· ")+o.label).join("\n");
const text="생존 경과 평가 · 총 "+(sc.hScore+sc.dScore)+" / 6점\n"+
"환자 대응 "+sc.hScore+" / 3점 · 강아지 대응 "+sc.dScore+" / 3점\n"+
"※ 각 영역 2점 이상이며 필수 초기 대응(사람: 수액·지지요법, 강아지: 치료 연계)을 선택해야 생존하는 가상 게임 규칙입니다. 실제 의료 예후를 계산하는 점수가 아닙니다.\n\n"+
"환자 대응 기록\n"+scoreLine(sc.human)+"\n\n강아지 대응 기록\n"+scoreLine(sc.dog)+"\n\n"+
"최종 추리 · 사람 진단 "+(rightH?"정답":"오답")+" / 질환 관계 "+(rightL?"정답":"오답")+"\n\n"+
ep.title+"\n\n"+ep.body+((rightH&&rightL)?"\n\n"+
"사건의 진실\n"+
"사람의 최종 진단: 중증열성혈소판감소증후군(SFTS).\n강아지의 최종 진단: 렙토스피라증.\n\n"+
"두 환자는 같은 산책 환경에 노출되었지만, 서로 다른 병원체로 인한 질환을 겪었습니다. 강아지의 병이 사람에게 그대로 전파됐다는 증거는 없습니다.\n\n"+
"사람의 발열·백혈구 및 혈소판 감소·의식변화와 전문검사 결과가 한 진단을 지지합니다. 강아지에게서는 구토·급성 신손상과 수의학적 검사가 핵심 단서였습니다.\n\n"+
"이 결과는 게임 안에서 설정한 가상의 네 갈래 결말입니다. 실제 환자나 동물의 생존은 이런 행동 점수로 예측할 수 없습니다.":"");
$("final").textContent=text;scenes.renderEnding($("final"), key);$("final").classList.remove("hidden");
$("submit").disabled=true;$("final").scrollIntoView({behavior:"smooth",block:"start"});
}
function button(label,cost,desc,disabled,fn){let b=document.createElement("button");b.className="choice";b.disabled=disabled;b.innerHTML="<div><strong>"+esc(label)+"</strong><small>"+esc(desc)+"</small></div><span class='cost'>"+cost+" AP</span>";b.onclick=fn;return b;}
function actions(){let tabs=$("tabs"),a=$("actions");tabs.innerHTML="";a.innerHTML="";const names=[["history","환자·가족"],["test","환자 검사"],["dog","강아지 조사"],["therapy","처치·협진"]];for(const [id,name] of names){let b=document.createElement("button");b.className=tab===id?"active":"";b.textContent=name;b.onclick=()=>{tab=id;actions();};tabs.appendChild(b);}
if(g.ended)return;
if(tab==="history")H.forEach((o,i)=>{if((i===3&&!g.h.has(2))||((i===4||i===5)&&!g.h.has(3)))return;a.appendChild(button("H-"+String(i+1).padStart(2,"0")+" · "+o[0],1,"환자 진술이 불가능하면 구급대·가족·기록을 확인",!can(1,false)||g.h.has(i),()=>act("h",i)));});
if(tab==="test")X.forEach((o,i)=>a.appendChild(button("검사 · "+o[0],2,g.turn===4?"이번 턴 최대 2회 · 의뢰 결과는 최종 보고 전 확인":"이번 턴 최대 2회 · 일부 전문검사는 다음 턴 도착",!can(2,true)||g.x.has(i),()=>act("x",i))));
if(tab==="dog")D.forEach((o,i)=>a.appendChild(button("DOG-"+String(i+1).padStart(2,"0")+" · "+o[0],1,"동물병원 기록 요청 · 1 AP",!can(1,false)||g.d.has(i),()=>act("d",i))));
if(tab==="therapy")T.forEach((o,i)=>a.appendChild(button(o[0],2,"환자 또는 동물병원 관련 처치·협진",!can(2,false)||g.t.has(i),()=>act("t",i))));}
function renderBook(){let nav=$("books");nav.innerHTML="";Object.keys(BOOK).forEach(k=>{let b=document.createElement("button");b.textContent=k;b.className=k===book?"on":"";b.onclick=()=>{book=k;renderBook();};nav.appendChild(b)});$("book").textContent=BOOK[book];}
function renderScenes() {
  const fluidTurn = g.firstTurns.t[1];
  const humanScene = g.turn === 1 ? 4 : fluidTurn && fluidTurn < g.turn ? 5 : 6;
  const dogScene = g.firstTurns.d[6] ? 8 : 7;
  scenes.show($("case003HumanScene"), g.ended ? undefined : humanScene);
  scenes.show($("case003DogScene"), g.ended ? undefined : dogScene);
}
function render(){UGReports.list(g.reportList);let p=human(),d=dogState();window.UGSFX?.observe(g.turn,p[5],g.ended);
if(g.humanResponse&&g.humanResponse.turn===g.turn){
p[0]+="-R";p[1]="처치 직후 재평가";p[2]+="\n\n[처치 직후 관찰]\n"+g.humanResponse.description;
if(g.humanResponse.treatments.includes(1)){
const bp=String(p[4]).split("/").map(Number);p[4]=(bp[0]+8)+"/"+(bp[1]+4);
p[5]=String(Math.max(85,Number(p[5])-5));
}
}
if(g.dogResponse&&g.dogResponse.turn===g.turn){
d[0]+=" · 관찰 중";d[1]+="\n\n[수의학적 경과]\n"+g.dogResponse.description;
}
$("turn").textContent=g.turn+" / 4";$("ap").textContent=g.ap+" AP";$("count").textContent=g.count+" / 2";$("turnTrack").innerHTML=Array.from({length:4},(_,i)=>'<span class="dot '+(i<g.turn?'on':'')+'"></span>').join("");$("apTrack").innerHTML=Array.from({length:6},(_,i)=>'<span class="dot '+(i<g.ap?'on':'')+'"></span>').join("");$("turnTrack").setAttribute("aria-valuenow",String(g.turn));$("apTrack").setAttribute("aria-valuenow",String(g.ap));$("stateDesc").textContent=g.ended?"진료 종료 · 결과 확인":"문진 · 검사 · 동물병원";$("status").textContent=g.ended?"추리 보고":p[1];$("statecode").textContent=p[0];$("statetitle").textContent=p[1];$("speech").textContent=p[2];$("dogtitle").textContent=d[0];$("dogtext").textContent=d[1];$("vitals").innerHTML=[["체온",p[3]],["혈압",p[4]],["맥박",p[5]+" bpm"],["호흡수",p[6]+"/min"],["SpO₂",p[7]]].map(k=>"<div><small>"+esc(k[0])+"</small><b>"+esc(k[1])+"</b></div>").join("");
let tags=[...g.h].map(i=>"H-"+String(i+1).padStart(2,"0")).concat([...g.x].map(i=>"검사: "+X[i][0]),[...g.d].map(i=>"DOG-"+String(i+1).padStart(2,"0")),Object.keys(g.results).map(k=>"결과: "+k));$("evidence").innerHTML=tags.length?tags.map(t=>"<span class='tag'>"+esc(t)+"</span>").join(""):"아직 추가 단서가 없습니다.";
const entries=g.logs.slice(0,22);
$("journal").innerHTML=entries.map(x=>"<div class='entry'><small>"+esc(x.turn)+"턴 · 사건 기록</small><strong>"+esc(x.title)+"</strong><p>"+esc(x.body)+"</p></div>").join("");
scenes.renderJournal($("journal"), entries);
renderScenes();
$("next").disabled=g.ended;$("next").textContent=g.turn===4?(g.pending.length?"검사 결과 확인 →":"진료 종료 · 추리 보고 →"):"턴 종료 →";actions();renderBook();}
$("start").onclick=()=>{window.UGSFX?.begin();$("intro").classList.add("hidden");window.scrollTo(0,0);};
$("reset").onclick=reset;$("next").onclick=next;$("submit").onclick=showEnd;reset();

gameplay.connect({
  useState: state => { g = state; },
  render,
  renderBook,
  getView: () => ({ tab, book }),
  setView: view => { tab = view.tab; book = view.book; }
});
