/* Interactive rules and presentation for CASE 002. */
"use strict";

const gameplay = UGGame.openCase("case-002");

const BOOK=Object.fromEntries(Object.entries(window.caseReference).map(([label, entry])=>[label, entry.title+"\n\n"+entry.body]));
let g,tab="history",book="활력징후";
function e(id){return document.getElementById(id)}
function esc(s){return String(s).replace(/[&<>"']/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]})}
function log(title,body){window.UGSFX?.log(title,body);g.logs.unshift({turn:g.turn,title:title,body:body})}
function reset(){UGUI.prepareCase();g=gameplay.reset({response:null,h:new Set(),x:new Set(),t:new Set(),logs:[],reportList:[],steroid:0,ivig:0,ritux:0,surg:0,psych:0,antipsych:0,diazepam:0,antiviral:0,support:0,tumor:false,antibody:0,antibodyResult:false,ended:false});tab="history";book="활력징후";e("intro").classList.remove("hidden");e("intro").scrollTop=0;e("ending").classList.add("hidden");e("ending").querySelector(".case002-scene")?.remove();e("memo").value="";log("접수","보호자 동행으로 내원했습니다. 정신과적 질환이 의심되어 평가 중입니다.");render()}
function state(){if(g.turn===1)return ["S1 · 초기 평가","달라진 일상","“저 괜찮아요. 그런데 누가 자꾸 저를 지켜보고 있는 것 같아요….”\n\n환자가 말을 잇지 못하고 불안하게 주변을 살핍니다.","36.7°C","118/74","98","18","98%"];
if(g.turn===2)return ["S2 · 돌발 행동","갑작스러운 격앙","환자가 대화 도중 갑자기 자리에서 일어납니다.\n\n“건드리지 마세요! 저한테 왜 이래요!”\n\n환자는 탁자 위 물건을 바닥으로 밀어 떨어뜨리고, 가까이 있던 물건을 집어 던지려 합니다. 의료진이 주변의 위험한 물건을 치우고 거리를 확보합니다. 잠시 뒤 환자는 멍한 표정으로 주위를 둘러봅니다.\n\n보호자: “조금 전까지 조용했는데… 갑자기 왜 저러는 거죠?”","37.0°C","114/72","112","22","97%"];
if(g.turn===3)return (g.steroid&&g.steroid<g.turn)?["S3-B · 치료 후 관찰","달라지는 반응","환자는 잠시 안정을 보이지만 질문에 대한 반응은 느립니다. 입술과 손을 반복적으로 움직입니다.\n\n보호자: “어제 갑자기 물건을 던지려 했던 것도 기억을 못 하는 것 같아요.”","37.1°C","110/70","105","22","97%"]:["S3-A · 상태 악화","흐려지는 대답","환자가 어머니를 바라보다 이름을 묻습니다. 질문에 대답하지 못하는 순간이 늘고, 입술과 손의 반복적인 움직임이 관찰됩니다.\n\n보호자: “갑자기 물건을 집어 던지려 하더니, 조금 뒤에는 무슨 일이 있었는지 묻더라고요.”","37.2°C","108/68","116","24","96%"];
return (g.steroid&&g.steroid<g.turn)&&(g.ivig&&g.ivig<g.turn)&&(g.surg&&g.surg<g.turn)?["S4-C · 회복의 시작","다시 부르는 이름","환자가 어머니에게 고개를 돌립니다.\n\n“엄마… 나 얼마나 오래 아팠어?”\n\n아직 회복과 재활이 필요합니다.","36.8°C","116/72","92","18","98%"]:(g.steroid&&g.steroid<g.turn)?["S4-B · 경과 관찰","아직 끝나지 않은 치료","환자는 여전히 기억과 행동의 변동을 보입니다. 가족은 회복에 시간이 필요하다는 설명을 듣습니다.","37.0°C","112/72","106","21","97%"]:["S4-A · 중증 변화","깊어지는 혼돈","환자는 문장으로 대답하지 못합니다. 반복적인 움직임과 불규칙한 호흡이 관찰되어 집중 관찰이 진행됩니다.","37.1°C","102/64","128","26","94%"]}
function can(cost,test){return gameplay.can(cost,test?1:0);}
function hist(i){if(!can(1,false)||g.h.has(i))return;gameplay.spend(1, 0, { id: "H-"+(i+1), label: H[i][0] });g.h.add(i);log("H-"+String(i+1).padStart(2,"0")+" · "+H[i][0],"의료진: "+H[i][1]+"\n\n"+H[i][2]);render()}
function test(i){if(!can(2,true)||g.x.has(i)&&i===7)return;gameplay.spend(2,1, { id: "LAB-"+(i+1), label: X[i][0] });g.x.add(i);let val=X[i][1];if(i===7){g.antibody=g.turn}if(i===8||i===9||i===11)g.tumor=true;log("검사 · "+X[i][0],val);const report={title:X[i][0],patient:"CASE 002",sample:X[i][0].includes("뇌척수액")?"뇌척수액":"검사 기록",taken:g.turn,text:val,status:i===7?"pending":"done",index:i};g.reportList.push(report);render();UGReports.open(report)}
function tx(i){if(!can(2,false))return;if(i===6&&!g.tumor)return;if(i===4&&!g.steroid)return;if(i===6&&g.surg)return;gameplay.spend(2, 0, { id: "TX-"+(i+1), label: T[i] });g.t.add(i);let text="";
switch(i){
case 0:g.psych=g.turn;text="의료진이 주변 위험 물품을 치우고 자극을 줄인 환경을 마련합니다. 환자와 주변 사람의 안전을 확보한 뒤 상태 변화를 관찰합니다.";break;
case 1:g.antiviral=g.turn;text="항바이러스 치료가 시작되었습니다. 상태 변화는 이후 경과에서 확인합니다.";break;
case 2:if(!g.steroid)g.steroid=g.turn;text="면역조절 치료가 시작되었습니다. 현재로서는 호전 여부를 단정하기 어렵습니다.";break;
case 3:if(!g.ivig)g.ivig=g.turn;text="정맥 면역글로불린 투여가 시작되었습니다. 지속적인 경과 관찰이 필요합니다.";break;
case 4:g.ritux=g.turn;text="추가 면역치료가 시행되었습니다. 반응과 이상 소견을 계속 모니터링합니다.";break;
case 5:g.support=g.turn;text="호흡, 혈압, 의식 및 이상운동에 대한 지속적인 모니터링을 시작합니다.";break;
case 6:g.surg=g.turn;text="부인과 회신: 영상에서 확인된 난소 병변을 수술했습니다. 병리 결과는 별도 확인이 필요하며 수술 직후 신경학적 증상은 남아 있어 치료 및 감시를 이어갑니다.";break;
case 7:g.antipsych=g.turn;text="정신과적 증상을 줄이기 위한 약물이 투여되었습니다. 환자는 잠시 덜 흥분하는 듯하지만 질문에 대한 답변은 여전히 불안정합니다. 새로운 움직임이나 의식 변화가 있는지 지켜봐야 합니다.";break;
case 8:g.diazepam=g.turn;text="디아제팜 투여 후 환자는 잠시 조용해지고 졸린 듯 눈을 감습니다. 그러나 깨어났을 때의 혼돈과 기억 문제는 남아 있습니다. 호흡과 의식 상태를 지속 관찰합니다.";break;
}
const observations=[
"의료진이 자극을 줄이고 위험한 물품을 치웁니다. 환자는 아직 불안하지만 안전하게 관찰받고 있습니다.",
"항바이러스제가 투여됩니다. 현재의 혼돈이나 불안이 즉시 사라지지는 않았으며 이상 반응을 관찰합니다.",
"면역치료를 시작했지만 직후 신경학적 증상의 뚜렷한 호전은 아직 보이지 않습니다. 효과는 시간을 두고 평가해야 합니다.",
"면역글로불린 투여가 시작되었습니다. 이상운동과 기억장애는 여전히 관찰되며 투여 중 상태를 확인합니다.",
"추가 면역치료 직후입니다. 즉각적인 회복으로 판단하지 않고 의식·감염 위험 등을 감시합니다.",
"심박수, 호흡, 혈압 및 의식에 대한 감시가 강화되었습니다. 현재 수치의 의미 있는 변화는 확인되지 않았습니다.",
"수술 이후 회복실에서 관찰 중입니다. 신경학적 증상이 즉시 소실되는 것은 아니며 지속적인 진료가 필요합니다.",
"환자는 잠시 덜 흥분하는 듯하지만 질문에 대한 반응은 불안정합니다. 약물 관련 이상운동이나 부작용을 주의 깊게 확인합니다.",
"환자는 졸린 듯 눈을 감고 잠시 조용해졌습니다. 혼돈은 남아 있으며 호흡과 의식 상태를 지속 확인합니다."
];
g.response={turn:g.turn,description:(g.response&&g.response.turn===g.turn?g.response.description+"\n\n":"")+observations[i],medicine:i,medicines:[...(g.response&&g.response.turn===g.turn?(g.response.medicines||[g.response.medicine]):[]),i]};
log("진행 · "+T[i],text+"\n\n[처치 후 관찰]\n"+observations[i]);render()}
function deliverAntibody(){if(!g.antibody||g.antibodyResult)return false;g.antibodyResult=true;log("외부 전문검사 결과 도착","뇌척수액 항NMDA수용체 IgG 항체 양성.\n임상 증상과 다른 검사 결과를 함께 해석해야 합니다.");const report=g.reportList.find(r=>r.index===7);if(report){report.text=g.logs[0].body;report.status="done";}return true}
function next(){if(g.ended)return;if(g.turn===4){if(deliverAntibody()){render();e("journal").scrollIntoView({behavior:"smooth",block:"start"});return}finish();return}gameplay.advance();if(g.antibody&&g.turn>g.antibody&&!g.antibodyResult)deliverAntibody();log("상태 변화","환자의 다음 상태가 공개되었습니다.");render()}
function respiratoryRisk(){return !g.support&&!g.steroid&&!g.ivig;}
function finish(){const fatal=respiratoryRisk();if(!fatal&&gameplay.gateDiagnosis("next",finish))return;gameplay.endActions();let title,body;
if(fatal){title="ENDING D · 짧아지는 숨";body="환자는 질문에 대답하지 못하는 시간이 길어졌고 호흡이 불규칙해졌습니다. 호흡과 의식의 변화를 지속해서 평가하지 못한 사이 상태가 악화되었습니다.\n\n응급팀이 뒤늦게 호흡과 순환을 보조했으나 중증 뇌염에 동반된 호흡부전과 순환 불안정이 지속되어 환자는 사망했습니다.\n\n어머니는 병실 문 앞에서 한동안 딸의 이름을 부르지 못했습니다.";}else if(g.steroid&&g.surg&&(g.ivig||g.ritux)&&(g.x.has(7)||(g.x.has(4)&&g.x.has(6)))&&(g.h.has(3)||g.h.has(5))){title="ENDING A — 다시 부르는 이름";body="집중 치료와 수술 이후 환자는 서서히 기억과 언어를 회복하기 시작합니다.\n\n어머니가 이름을 부르자, 환자는 고개를 돌립니다.\n\n“엄마… 나 좀 오래 아팠지?”\n\n회복과 재활은 이어지지만 가족은 다시 일상으로 돌아갈 희망을 갖습니다."}else if(g.steroid||g.ivig){title="ENDING B — 긴 회복의 시작";body="치료가 시작되었지만 환자의 기억력 저하와 이상운동은 쉽게 사라지지 않습니다. 추가 평가와 치료가 이어집니다.\n\n“선생님… 제가 언제부터 이랬던 거예요?”"}else if(g.psych||g.antipsych||g.diazepam){title="ENDING C — 설명되지 않은 변화";body="불안과 과격한 행동이 잠시 줄었더라도, 기억력 저하와 이상운동은 계속됩니다.\n\n보호자가 묻습니다.\n\n“정말 마음의 문제만 있는 걸까요?”"}else{title="ENDING D — 놓쳐버린 시간";body="환자의 신경학적 상태는 악화되어 집중 치료가 필요해졌습니다. 원인에 대한 재평가가 뒤늦게 이루어집니다.\n\n“처음부터 다른 가능성을 생각했더라면….”"}
const endingId=fatal?"D-respiratory-failure":title[7];
gameplay.complete(endingId);
const rescued=title.startsWith("ENDING A");window.UGSFX?.ending(rescued?"A":"B");
const explanation="최종 진단: 항NMDA수용체 뇌염. 이 가상 환자에게서는 난소 성숙 기형종이 발견되었습니다. 초기 정신과적 증상에 이어 기억력 저하, 이상운동과 의식 변동이 나타났습니다. 발열이 없고 일반 뇌척수액검사·MRI에 특이 소견이 없어도 뇌염 가능성을 배제할 수 없습니다. 감염성 원인 평가와 적절한 면역치료 및 종양 평가가 중요합니다.";
let section=e("ending");section.classList.remove("hidden");section.innerHTML="<small>CASE 002 · 후일담</small><h2>"+esc(title)+"</h2><p>"+esc(body)+"</p>"+(rescued?"<hr><b>최종 사건 해설</b><p>"+esc(explanation)+"</p>":"")+"<button onclick='reset()'>다시 플레이</button>";case002Scenes.renderEnding(section, endingId);render();section.scrollIntoView({behavior:"smooth"})}
function button(name,cost,detail,disabled,fn){let b=document.createElement("button");b.className="action";b.disabled=disabled;b.innerHTML="<span><b>"+esc(name)+"</b><small>"+esc(detail)+"</small></span><b>"+cost+" AP</b>";b.onclick=fn;return b}
function actions(){let tabs=e("tabs"),a=e("actions");tabs.innerHTML="";a.innerHTML="";[["history","문진"],["test","검사"],["therapy","치료"]].forEach(function(item){let b=document.createElement("button");b.textContent=item[1];b.className=tab===item[0]?"selected":"";b.onclick=function(){tab=item[0];actions()};tabs.appendChild(b)});if(g.ended)return;
if(tab==="history")H.forEach(function(item,i){a.appendChild(button("H-"+String(i+1).padStart(2,"0")+" · "+item[0],1,item[1],!can(1,false)||g.h.has(i),function(){hist(i)}))});
if(tab==="test")X.forEach(function(item,i){a.appendChild(button("검사 · "+item[0],2,"결과 확인 / 이번 턴 최대 2회",!can(2,true)||(i===7&&g.x.has(i)),function(){test(i)}))});
if(tab==="therapy")T.forEach(function(item,i){if(i===6&&!g.tumor||i===4&&!g.steroid)return;a.appendChild(button(item,2,"처치 후 반응 확인",!can(2,false)||(i===6&&!!g.surg),function(){tx(i)}))})}
function renderBook(){e("books").innerHTML="";Object.keys(BOOK).forEach(function(k){let b=document.createElement("button");b.className=k===book?"selected":"";b.textContent=k;b.onclick=function(){book=k;renderBook()};e("books").appendChild(b)});e("book").textContent=BOOK[book]}
function renderJournal() {
  const journal = e("journal");
  const entries = g.logs.slice(0, 15);
  journal.innerHTML = entries.map(l => "<div class='entry'><small>"+l.turn+"턴 · 진행 결과</small><b>"+esc(l.title)+"</b>"+esc(l.body)+"</div>").join("");
  case002Scenes.renderJournal(journal, entries);
}
function render(){UGReports.list(g.reportList);let s=state();window.UGSFX?.observe(g.turn,s[5],g.ended);
if(g.response&&g.response.turn===g.turn){
s[0]+="-R";
s[1]="처치 직후 관찰";
s[2]+="\n\n[처치 후 재평가]\n"+g.response.description;
if(g.response.medicines.includes(8)){s[6]=String(Math.max(16,Number(s[6])-2));}
}
if(g.turn>1&&g.antipsych===g.turn-1){s[2]+="\n\n간호 기록: 전날 투약 이후에도 입 주변의 반복 움직임이 관찰됩니다. 약물 반응인지 다른 변화인지 현재로서는 구분되지 않습니다.";}if(g.turn>1&&g.diazepam===g.turn-1){s[2]+="\n\n간호 기록: 전날 진정제 투여 뒤 한동안 졸려 했지만, 깨어난 뒤에도 질문에 대한 반응이 일정하지 않습니다.";}e("turn").textContent=g.turn+" / 4";e("ap").textContent=g.ap+" AP";e("count").textContent=g.count+" / 2";e("turnTrack").innerHTML=Array.from({length:4},(_,i)=>'<span class="dot '+(i<g.turn?'on':'')+'"></span>').join("");e("apTrack").innerHTML=Array.from({length:4},(_,i)=>'<span class="dot '+(i<g.ap?'on':'')+'"></span>').join("");e("turnTrack").setAttribute("aria-valuenow",String(g.turn));e("apTrack").setAttribute("aria-valuenow",String(g.ap));e("stateDesc").textContent=g.ended?"진료 종료 · 결과 확인":"문진 · 검사 · 치료";e("status").textContent=g.ended?"진료 종료":s[1];e("statecode").textContent=s[0];e("statetitle").textContent=s[1];e("speech").textContent=s[2];case002Scenes.renderPatient(g.ended ? null : s[0].split(" ", 1)[0]);let v=[["체온",s[3]],["혈압",s[4]],["심박수",s[5]+" bpm"],["호흡수",s[6]+"/min"],["SpO₂",s[7]]];e("vitals").innerHTML=v.map(function(x){return "<div><small>"+esc(x[0])+"</small><b>"+esc(x[1])+"</b></div>"}).join("");e("statehint").textContent=!g.ended&&g.turn>=3&&respiratoryRisk()
 ? "의식 변화가 이어집니다. 호흡과 순환을 지속해서 감시하고, 악화 시 응급팀에 인계할 수 있도록 대비해야 합니다."
 : "환자 진술과 현재 활력징후만 공개됩니다. 검사 결과는 선택한 경우에만 확인할 수 있습니다.";let tags=[];g.t.forEach(function(i){tags.push(T[i])});e("flags").innerHTML=(tags.length?tags:["기록된 치료 없음"]).map(function(x){return "<span class='tag'>"+esc(x)+"</span>"}).join("");let info=[];g.h.forEach(function(i){info.push("H-"+String(i+1).padStart(2,"0"))});g.x.forEach(function(i){info.push(X[i][0])});if(g.antibodyResult)info.push("항체검사 결과");e("evidence").innerHTML=(info.length?info:["아직 획득한 단서 없음"]).map(function(x){return "<span class='tag'>"+esc(x)+"</span>"}).join("");renderJournal();e("next").textContent=g.turn===4?(g.antibody&&!g.antibodyResult?"검사 결과 확인 →":"진료 종료 · 후일담 →"):"턴 종료 →";e("next").disabled=g.ended;actions();renderBook()}
e("start").onclick=function(){window.UGSFX?.begin();e("intro").classList.add("hidden");window.scrollTo(0,0)};e("reset").onclick=reset;e("next").onclick=next;reset();

gameplay.connect({
  useState: state => { g = state; },
  render,
  renderBook,
  getView: () => ({ tab, book }),
  setView: view => { tab = view.tab; book = view.book; }
});
