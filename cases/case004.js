/* Interactive rules and presentation for CASE 004. */
const gameplay = UGGame.openCase("case-004");
const scenes = createLegacySceneView("case004SceneImages", {
  clues: { "H-02": 4, "H-04": 5, "H-07": 6 },
  endings: { A: 12, B: 13, C: 14, "C-followup": 15, D: 16, "D-missed-exposure": 17, "D-hypoxia": 18 }
});

const BOOK=Object.fromEntries(Object.entries(window.caseReference).map(([label, entry])=>[label, entry.title+"\n\n"+entry.body]));

let g,tab="history",book="활력징후";
const $=id=>document.getElementById(id);
function esc(s){return String(s).replace(/[&<>"']/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c];});}
function log(title,body,tone){window.UGSFX?.log(title,body,tone);g.logs.unshift({turn:g.turn,title,body,tone:tone||""});}
function clock(t){const min=9*60+40+(t-1)*60;return String(Math.floor(min/60)).padStart(2,"0")+":"+String(min%60).padStart(2,"0");}
function cohbAt(turn){const hours=turn-1;let exposure=0;
if(g.oxygenTurn){const before=Math.max(0,g.oxygenTurn-1),after=Math.max(0,turn-g.oxygenTurn);exposure=before*60/300+after*60/90;}
else exposure=hours*60/300;
return +(28*Math.pow(2,-exposure)).toFixed(1);
}
function reset(){UGUI.prepareCase();$("memo").value="";g=gameplay.reset({h:new Set(),x:new Set(),t:new Set(),reports:[],logs:[],oxygenTurn:0,hydrateTurn:0,consultTurn:0,strokeTurn:0,response:null,ended:false,submitted:false});tab="history";book="활력징후";
$("intro").classList.remove("hidden");$("intro").scrollTop=0;$("ending").classList.add("hidden");$("final").classList.add("hidden");$("labmodal").classList.add("hidden");$("guess").value="";$("priority").value="";$("submit").disabled=false;$("diagnosisForm").classList.remove("hidden");$("endingTitle").textContent="정상처럼 보이던 수치";$("endingIntro").textContent="최종 진단과 가장 중요한 초기 대응을 선택하세요. 결과 제출 후 사건 해설이 공개됩니다.";$("final").textContent="";
log("초기 인계","27세 남성. 심한 두통·오심, 일시적인 오른손 악력 저하와 발음 변화가 보고됐습니다. 혈당 103 mg/dL, 손가락 SpO₂는 99%입니다. 뇌졸중 가능성을 포함한 긴급 평가가 필요합니다.");render();}
function state(){
let title="두통과 어눌한 말",code="S1 · 초기 평가",speech="“머리가 깨질 것 같아요. 속도 안 좋고… 오른손도 좀 이상해요.”\n\n환자는 지시에 따라 팔을 들지만, 오른손으로 물컵을 잡다가 놓쳤다고 합니다. 발음이 약간 흐리고 집중하기 어렵습니다.",temp="36.8°C",bp="124/78",hr="110",rr="26";
const early=g.oxygenTurn>0&&g.oxygenTurn<=2;
if(g.turn===2){code="S2 · 경과";title=early?"지속되는 두통, 일부 안정":"점점 무거워지는 머리";speech=early?"고농도 산소 투여가 계속됩니다. 두통과 어지러움이 일부 줄었지만, 아침의 발음 이상과 악력 변화 때문에 신경학적 평가도 이어집니다.":"환자는 몸을 일으킬 때 심하게 어지러워하며 질문을 되묻습니다. 말이 다시 느려지고 오른손에 힘이 잘 들어가지 않는다고 호소합니다."; hr=early?"102":"119";rr=early?"21":"26";}
if(g.turn===3){code="S3 · 재평가";title=early?"의식과 활력징후 재평가":"흐려지는 반응";speech=early?"환자는 이전보다 명료하게 답하고 손동작도 자연스러워 보입니다. 그렇더라도 일시적 국소 신경 증상이 있었으므로 추가 평가가 필요합니다.":"환자의 반응이 느려지고 발음이 흐려집니다. 두통과 집중력 저하가 계속되어 동행자가 걱정스러운 표정으로 지켜봅니다.";hr=early?"94":"124";bp=early?"120/76":"114/70";rr=early?"18":"28";}
if(g.turn===4){code="S4 · 진료 경과";title=early?"호전 속 추적 관찰":"의식 변화 지속";speech=early?"의식이 명료해지고 오심이 줄었습니다. 지연성 신경학적 문제에 대한 안내와 추적 관찰이 필요합니다.":"두통과 혼돈이 지속됩니다. 원인을 확인하고 즉각적인 적절한 처치를 시행해야 합니다.";hr=early?"89":"126";bp=early?"122/78":"110/68";rr=early?"18":"28";}
if(g.oxygenTurn&&g.oxygenTurn>2&&g.turn>g.oxygenTurn){code+="-D";title="뒤늦은 치료 후 관찰";speech="고농도 산소치료가 이어지고 있습니다. 두통은 조금 가라앉지만 이전의 의식 변화에 대한 평가가 여전히 필요합니다.";hr="105";bp="118/74";rr="21";}
if(g.response&&g.response.turn===g.turn){code+="-R";title="처치 직후 재평가";speech+="\n\n[처치 후 관찰]\n"+g.response.text;if(g.response.types.includes("oxygen")){hr=String(Math.max(90,Number(hr)-4));}if(g.response.types.includes("hydrate")){hr=String(Math.max(90,Number(hr)-3));}}
return {code,title,speech,temp,bp,hr,rr,spo:"99%"};
}
function actionAllowed(cost,tests){return gameplay.can(cost,tests?1:0);}
function history(i){if(!actionAllowed(1,false)||g.h.has(i))return;if(i===3&&!g.h.has(2))return;if(i===6&&!g.h.has(3))return;if(i===10&&!g.h.has(2))return;gameplay.spend(1, 0, { id: "H-"+(i+1), label: H[i][0] });g.h.add(i);log("H-"+String(i+1).padStart(2,"0")+" · "+H[i][0],H[i][1]);render();}
function makeReport(type){const values={
abga:{name:"동맥혈가스분석 · 기본 ABGA",sample:"동맥혈",rows:[["pH","7.33","7.35–7.45","LOW"],["PaO₂",(g.oxygenTurn?"230 mmHg":"95 mmHg"),(g.oxygenTurn?"고농도 산소 투여 중":"실내 공기 기준 80–100 mmHg"),"NORMAL"],["PaCO₂","36 mmHg","35–45 mmHg","NORMAL"],["HCO₃⁻","19 mmol/L","22–26 mmol/L","LOW"],["Lactate","3.8 mmol/L","0.5–2.0 mmol/L","HIGH"]],note:(g.oxygenTurn?"채혈 시점에는 고농도 산소를 투여 중이어서 PaO₂가 상승한 것으로 설정했습니다. ":"")+"기본 ABGA 장비 결과입니다. PaO₂는 혈장에 녹아 있는 산소의 분압을 나타냅니다. 수치만으로 두통과 신경학적 증상의 원인을 확정할 수 없습니다."},
tox:{name:"일반 독성물질 선별검사 · 약물 및 알코올 패널",sample:"혈액 및 소변",rows:[["혈중 에탄올","< 10 mg/dL","정량한계 미만","NORMAL"],["아세트아미노펜","< 5 µg/mL","검사법 정량한계 미만","NORMAL"],["살리실산염","< 2 mg/dL","검사법 정량한계 미만","NORMAL"],["소변 주요 약물군 면역검사","검사 대상 항목 음성","검사법별 차이 있음","NORMAL"]],note:"이 결과는 열거된 물질에 대한 선별검사 결과입니다. 모든 약물이나 독성 물질에 대한 음성 결과를 뜻하지 않으며, 필요한 경우 별도의 표적 검사를 선택합니다."},
co:{name:"확장 혈액가스분석 · 혈색소 분획 검사",sample:"정맥혈",rows:[["Carboxyhemoglobin (COHb)",cohbAt(g.turn).toFixed(1)+" %","비흡연자 대체로 0–2 %","HIGH"],["측정 방식","혈액 CO-oximetry","다중파장 측정","METHOD"]],note:"검체 채취 시각과 산소치료 전·후 상태를 함께 해석해야 합니다. COHb 수치는 산소투여 및 노출 종료 후 경과 시간에 따라 감소할 수 있으며, 수치만으로 중증도를 결정하지 않습니다."},
cbc:{name:"일반혈액검사 · CBC",sample:"정맥혈",rows:[["WBC","7,900 /µL","4,000–11,000","NORMAL"],["Hemoglobin","14.2 g/dL","13–17","NORMAL"],["Platelets","248,000 /µL","150,000–450,000","NORMAL"]],note:"뚜렷한 혈구 감소는 확인되지 않습니다. 원인 질환은 별도 평가가 필요합니다."},
chem:{name:"일반화학검사",sample:"정맥혈",rows:[["Na","137 mmol/L","135–145","NORMAL"],["K","4.1 mmol/L","3.5–5.0","NORMAL"],["Creatinine","0.9 mg/dL","0.7–1.3","NORMAL"],["Glucose","106 mg/dL","70–140","NORMAL"]],note:"전해질·신기능 검사에서 주요 이상은 관찰되지 않습니다."},
ecg:{name:"심전도 판독",sample:"내원 직후 12유도 심전도 · Lead II 발췌",rows:[["심박수","110 bpm","상황에 따라 해석","HIGH"],["R–R 간격","545 ms","심박 간격","NOTE"],["리듬","동성빈맥","규칙적인 동리듬","NOTE"],["ST 분절","뚜렷한 상승 없음","임상 종합","NORMAL"]],note:"동성빈맥이 관찰됩니다. 심전도가 심근 손상의 모든 가능성을 배제하지는 않습니다."},
trop:{name:"심장효소검사",sample:"정맥혈",rows:[["High-sensitivity Troponin","22 ng/L","예시 참고치 < 14 ng/L","HIGH"]],note:"경도의 트로포닌 상승이 확인됩니다. 검사법별 기준과 반복검사 및 임상 경과를 함께 고려합니다."},
ct:{name:"뇌 CT 판독",sample:"비조영 뇌 CT",rows:[["급성 두개내 출혈","관찰되지 않음","-","NORMAL"],["명확한 초기 허혈성 변화","관찰되지 않음","임상과 함께 해석","NORMAL"],["종괴 효과","관찰되지 않음","-","NORMAL"]],note:"급성 두개내 출혈은 보이지 않습니다. 초기 CT가 정상이어도 급성 허혈성 뇌졸중 또는 일과성 허혈발작을 배제할 수 없습니다. 신경학적 증상이 있다면 신속평가와 혈관 영상 등 후속 판단이 필요합니다."},
crp:{name:"염증 표지자",sample:"정맥혈",rows:[["CRP","3.1 mg/L","< 5 mg/L","NORMAL"]],note:"특이한 염증 수치 상승은 확인되지 않습니다. 단일 결과만으로 질환 전체를 배제하지 않습니다."},
mra:{name:"뇌 MRI(DWI) 및 MRA 판독",sample:"뇌 MRI 확산강조영상 및 뇌혈관 MRA",rows:[["급성 확산 제한 병변","뚜렷하게 확인되지 않음","영상과 증상 종합","NORMAL"],["주요 뇌혈관 폐색","관찰되지 않음","-","NORMAL"],["양측 내경동맥 말단 협착 및 측부혈관","모야모야 양상 확인되지 않음","-","NORMAL"]],note:"이번 영상에서는 급성 뇌경색이나 모야모야병을 시사하는 전형적 혈관 소견이 보이지 않습니다. 다만 영상 음성만으로 일과성 허혈발작 및 모든 초기 허혈성 뇌졸중을 완전히 배제할 수는 없습니다. 신경학적 평가 결과와 함께 판단하십시오."}
};const report=values[type];return {type,turn:g.turn,time:clock(g.turn),name:report.name,sample:report.sample,rows:report.rows,note:report.note,oxygen:g.oxygenTurn>0&&g.oxygenTurn<=g.turn};}
function testLocked(i){
 const type=X[i].type;
 return g.x.has(i)&&(!["abga","co"].includes(type)||g.reports.some(report=>report.type===type&&report.turn===g.turn));
}
function test(i){if(!actionAllowed(2,true)||testLocked(i))return;gameplay.spend(2,1, { id: "LAB-"+(i+1), label: X[i].title });g.x.add(i);const report=makeReport(X[i].type);g.reports.push(report);
const type=X[i].type;
const findings=type==="co"?"혈색소 분획 결과가 도착했습니다. 세부 수치와 검체 채취 시각을 확인하세요.":type==="abga"?"기본 ABGA에서 "+(g.oxygenTurn?"산소 투여 중 PaO₂ 상승":"실내 공기 상태의 정상 PaO₂")+", 젖산 상승과 경한 산증이 확인됩니다. 임상 소견과 함께 원인을 평가하십시오.":type==="tox"?"일반 독성물질 선별검사 결과가 도착했습니다. 검사 대상 항목과 결과를 확인하세요.":"검사실 결과지를 수령했습니다. 세부 수치를 확인하세요.";
log("LAB-"+String(i+1).padStart(2,"0")+" · "+X[i].title,findings,type==="co"?"alert":"");
render();openReport(g.reports.length-1);
}
function treat(i){if(!actionAllowed(2,false)||g.t.has(i))return;gameplay.spend(2, 0, { id: "TX-"+(i+1), label: T[i][0] });g.t.add(i);const prior=g.response&&g.response.turn===g.turn?g.response:null;const previous=prior?prior.text:"";let result="";
if(i===0){g.oxygenTurn=g.turn;g.response={turn:g.turn,type:"oxygen",text:"고농도 산소를 투여합니다. 환자의 호흡과 순환을 다시 확인하며 어지러움이 일부 줄었다고 말합니다. 증상이 즉시 완전히 사라지는 것은 아니므로 반복 관찰이 필요합니다."};result="고농도 산소치료를 시작했습니다. 검사 결과를 기다리느라 치료를 지연하지 않습니다.";}
if(i===1){g.hydrateTurn=g.turn;g.response={turn:g.turn,type:"hydrate",text:"수액과 오심 조절 후 약간 편해졌다고 말하지만 두통은 지속됩니다. 원인 평가가 필요합니다."};result="수액·오심 조절 후 환자는 메스꺼움이 조금 줄었다고 말합니다. 두통과 어지러움은 남아 있어 추가 평가가 필요합니다.";}
if(i===2){g.response={turn:g.turn,type:"pain",text:"통증 점수는 일시적으로 낮아졌지만 어지러움과 집중력 저하는 남아 있습니다."};result="증상 조절이 시작됐습니다. 원인 평가와 응급 안정화는 별개입니다.";}
if(i===3){g.consultTurn=g.turn;g.response={turn:g.turn,type:"consult",text:"전문 진료팀 회신: 의식·신경학적 상태와 심장 관련 위험을 재평가하고 현재 산소치료와 감시 필요성을 검토합니다. 추가 치료는 확보한 검사와 임상 경과에 따라 결정합니다."};result="전문 진료팀이 의식 변화와 신경학적 증상 등을 확인하고 추가 검사 및 치료 필요성을 논의합니다.";}
if(i===4){g.response={turn:g.turn,type:"monitor",text:"심전도·의식·활력징후에 대한 관찰을 강화합니다. 현재의 증상은 남아 있습니다."};result="지속 감시와 재평가를 시작했습니다.";}
if(i===5){g.strokeTurn=g.turn;g.response={turn:g.turn,type:"stroke",text:"신경과 회신: 발병 시각과 국소 신경 증상을 재평가했습니다. 영상 결과를 확보한 경우 함께 판단하며, 정상 CT만으로 허혈성 뇌졸중을 배제하지 않습니다. 추가 평가가 필요합니다."};result="뇌졸중 신속평가가 시작됐습니다. 신경학적 평가와 함께 다른 가능한 원인도 계속 확인합니다.";}
const immediate=g.response&&g.response.text;if(g.response)g.response.types=[...(prior?(prior.types||[prior.type]):[]),g.response.type];if(previous&&immediate)g.response.text=previous+"\n\n"+immediate;log("TX-"+String(i+1).padStart(2,"0")+" · "+T[i][0],result+(immediate?"\n\n[처치 후 관찰]\n"+immediate:""),i===0?"good":"");render();}
function unaddressedHypoxia(){
 return !g.oxygenTurn&&!g.consultTurn&&!g.strokeTurn&&!g.t.has(4);
}
function showUnsuccessfulEpilogue(){
const late=Boolean(g.oxygenTurn);
const followedUp=late&&g.t.has(4);
const missedExposure=!late&&g.x.has(0)&&!g.x.has(9);
const fatal=unaddressedHypoxia();
const endingId=fatal?"D-hypoxia":followedUp?"C-followup":missedExposure?"D-missed-exposure":late?"C":"D";
gameplay.complete(endingId);
window.UGSFX?.ending("B");
const ep=fatal?"ENDING D · 멈춘 시계":g.oxygenTurn?"ENDING C · 늦어진 대응":"ENDING D · 숫자 뒤의 경고";
const body=fatal
?"혼돈이 깊어지는 동안 고농도 산소치료와 재평가가 이루어지지 않았습니다. 조직 저산소증이 지속되면서 의식과 순환이 급격히 악화되었습니다. 의료진의 뒤늦은 응급 대응에도 심폐 기능이 회복되지 않아 환자는 사망했습니다. 병실 앞에서 기다리던 동행자는 그제야 자리에서 일어났습니다."
:followedUp?"환자는 한동안 혼돈과 심한 두통을 겪은 뒤에야 적절한 산소치료를 받기 시작했습니다. 치료는 이어지지만 상태가 나빴던 시간에 대한 평가와 집중 관찰이 필요합니다.\n\n이후에도 회복 여부와 신경학적 경과를 지켜봐야 합니다."
:missedExposure?"정상처럼 보인 산소포화도 수치에 안심한 사이 환자의 두통과 혼돈은 계속됩니다. 뒤늦게 노출 가능성을 재평가하는 추가 의료진이 환자에게 필요한 치료를 시작합니다.\n\n이번 진료에서 놓친 것은 수치가 아니라 환자의 증상과 환경 노출을 연결하는 판단이었습니다."
:late
?"환자는 한동안 혼돈과 심한 두통을 겪은 뒤에야 치료를 받기 시작했습니다. 시간이 흐르며 의료진의 관찰은 더욱 분주해집니다.\n\n가족은 병실 앞에서 경과를 기다립니다. 앞으로 얼마나 회복할 수 있을지는 아직 알 수 없습니다."
:"환자가 호소한 두통과 혼돈은 시간이 지날수록 심해졌습니다. 결국 다른 의료진이 긴급 재평가를 시작합니다.\n\n병실 앞 시계는 여전히 움직입니다. 의료진도 가족도 아직 그날 무슨 일이 있었는지 충분한 답을 얻지 못했습니다.";
g.submitted=true;$("endingTitle").textContent="남겨진 기록";$("endingIntro").textContent="진료가 끝났습니다. 이번 사건은 후일담만 공개됩니다.";
$("diagnosisForm").classList.add("hidden");
$("final").textContent=ep+"\n\n"+body;scenes.renderEnding($("final"), endingId);$("final").classList.remove("hidden");$("submit").disabled=true;
}
function next(){if(g.ended)return;if(g.turn===4){if((!g.oxygenTurn||g.oxygenTurn>2)&&!unaddressedHypoxia()&&gameplay.gateDiagnosis("next",next))return;gameplay.endActions();$("ending").classList.remove("hidden");if(!g.oxygenTurn||g.oxygenTurn>2)showUnsuccessfulEpilogue();render();$("ending").scrollIntoView({behavior:"smooth",block:"start"});return;}
gameplay.advance();g.response=null;log("환자 상태 재평가",g.oxygenTurn?"산소치료 시작 후 경과를 확인합니다. 진료 중 소견은 환자 상태 카드에서 확인하십시오.":"추가적인 진단과 치료가 필요합니다. 환자는 여전히 두통과 어지러움을 호소합니다.");render();}
function end(){if(!g.ended||g.submitted)return;if(!g.oxygenTurn||g.oxygenTurn>2){showUnsuccessfulEpilogue();return;}const guess=$("guess").value,priority=$("priority").value;if(!guess||!priority){alert("두 항목을 선택한 뒤 제출해 주세요.");return;}g.submitted=true;
const right=guess==="co",rightPriority=priority==="oxygen";
const fullyEvaluated=!!(g.consultTurn&&g.consultTurn<=3&&g.strokeTurn&&g.strokeTurn<=2&&g.x.has(9)&&g.h.has(3));
const success=fullyEvaluated&&right&&rightPriority;const endingId=success?"A":"B";gameplay.complete(endingId);window.UGSFX?.ending(success?"A":"B");
const ep=success?"ENDING A · 다시 찾은 아침":"ENDING B · 위기를 넘긴 후";
let body="";
if(success)body="고농도 산소 투여와 신속한 재평가, 전문 진료가 이루어졌습니다. 남성은 두통이 서서히 줄어들고 상태가 안정됩니다.\n\n캠핑에 동행한 친구 역시 의료진의 권고에 따라 평가받습니다. 남성은 추적 진료와 지연성 신경학적 증상 안내를 받고 병원을 나섭니다.";
else body="고농도 산소를 일찍 투여한 뒤 환자의 상태가 점차 나아집니다. 하지만 노출력 확인, 혈액검사 및 신경학적 평가 중 일부가 충분하지 않아 원인과 동반 위험의 평가를 마치지 못했습니다.\n\n검사 수치가 낮아졌다고 모든 위험이 끝난 것은 아닙니다.";
let text="최종 진단: "+(right?"정답":"오답")+"\n필수 초기 대응: "+(rightPriority?"정답":"오답")+"\n뇌졸중 응급평가: "+(g.strokeTurn?"신속평가 시행 ("+g.strokeTurn+"턴)":"미선택")+"\n\n"+ep+"\n\n"+body+(success?
"\n\n[사건 해설]\n진단: 일산화탄소 중독.\n노출: 충분히 환기되지 않은 텐트 내부의 연소 난방기구.\n\n처음에 보고된 발음 이상과 한쪽 손의 힘 빠짐은 뇌졸중이나 일과성 허혈발작도 고려해야 할 증상이었습니다. 실제 진료에서는 뇌졸중 평가를 지연하면 안 됩니다. 이번 사건의 뇌 CT·MRI/MRA에서는 뚜렷한 급성 경색이나 모야모야병 소견이 없었지만, 영상 음성만으로 모든 뇌졸중을 배제할 수는 없습니다.\n동행자의 두통과 실내 연소기구 사용, 혈액 COHb 상승을 함께 확인하면 공통 환경 노출에 따른 중독을 설명할 수 있습니다.\n\n일반 SpO₂는 COHb와 산소헤모글로빈을 충분히 구분하지 못하고, 기본 ABGA의 PaO₂도 정상일 수 있습니다. 혈액 CO-oximetry의 COHb 측정으로 노출을 확인할 수 있습니다.\n\nCOHb는 노출 종료와 산소치료 후 시간이 지나면서 낮아지므로, 늦게 시행한 검사 수치만으로 초기 중독 정도나 예후를 판단하지 않습니다. 의심되면 채혈을 기다리지 않고 즉시 적절한 산소를 투여해야 합니다.\n\n실제 환자 예후는 의식 변화, 심장 손상, 동반질환 등 여러 요인에 달려 있습니다. 위 분기는 창작된 게임 엔딩입니다.":"");
$("final").textContent=text;scenes.renderEnding($("final"), endingId);$("final").classList.remove("hidden");$("submit").disabled=true;$("final").scrollIntoView({behavior:"smooth",block:"start"});}
function btn(label,cost,desc,disabled,fn){const b=document.createElement("button");b.className="choice";b.disabled=disabled;b.innerHTML="<div><strong>"+esc(label)+"</strong><small>"+esc(desc)+"</small></div><span class='price'>"+cost+" AP</span>";b.onclick=fn;return b;}
function renderActions(){const nav=$("tabs"),a=$("actions");nav.innerHTML="";a.innerHTML="";const names=[["history","문진"],["test","검사"],["therapy","처치"]];names.forEach(function(item){const b=document.createElement("button");b.className=item[0]===tab?"active":"";b.textContent=item[1];b.onclick=function(){tab=item[0];renderActions();};nav.appendChild(b);});if(g.ended)return;
if(tab==="history")H.forEach(function(item,i){if(i===3&&!g.h.has(2))return;if(i===6&&!g.h.has(3))return;if(i===10&&!g.h.has(2))return;a.appendChild(btn("H-"+String(i+1).padStart(2,"0")+" · "+item[0],1,"문진 또는 동행자에게 질문",!actionAllowed(1,false)||g.h.has(i),function(){history(i);}));});
if(tab==="test")X.forEach(function(item,i){a.appendChild(btn("LAB-"+String(i+1).padStart(2,"0")+" · "+item.title,2,item.desc,!actionAllowed(2,true)||testLocked(i),function(){test(i);}));});
if(tab==="therapy")T.forEach(function(item,i){a.appendChild(btn("TX-"+String(i+1).padStart(2,"0")+" · "+item[0],2,item[1],!actionAllowed(2,false)||g.t.has(i),function(){treat(i);}));});
}
function openReport(i){const r=g.reports[i];if(!r)return;UGReports.open({...r,title:r.name,patient:"CASE 004 · 27세 남성",taken:r.turn,time:r.type==="ecg"?"내원 직후 · 기저 파형":"진료 "+r.turn+"턴 · "+r.time,context:(r.type==="abga"||r.type==="co")&&r.oxygen?"채혈 시 고농도 산소 투여 중":"",figure:r.type==="ecg"?UGReports.ecg(4):"",note:r.type==="ecg"?r.note+" 심장이 정상 박동 순서로 뛰지만 빠른 상태입니다.":r.note});}
function renderBook(){const nav=$("booknav");nav.innerHTML="";Object.keys(BOOK).forEach(function(k){const b=document.createElement("button");b.className=k===book?"on":"";b.textContent=k;b.onclick=function(){book=k;renderBook();};nav.appendChild(b);});$("book").textContent=BOOK[book];}
function patientScene() {
  if (g.ended) return;
  if (g.oxygenTurn === g.turn) return 9;
  if (g.oxygenTurn > 2) return 11;
  if (g.turn === 1) return 3;
  if (g.turn === 2) return g.oxygenTurn ? 9 : 7;
  return g.oxygenTurn ? 10 : 8;
}
function render(){const p=state();window.UGSFX?.observe(g.turn,p.hr,g.ended);$("turn").textContent=g.turn+" / 4";$("ap").textContent=g.ap+" AP";$("count").textContent=g.count+" / 2";$("turnTrack").innerHTML=Array.from({length:4},(_,i)=>'<span class="dot '+(i<g.turn?'on':'')+'"></span>').join("");$("apTrack").innerHTML=Array.from({length:4},(_,i)=>'<span class="dot '+(i<g.ap?'on':'')+'"></span>').join("");$("turnTrack").setAttribute("aria-valuenow",String(g.turn));$("apTrack").setAttribute("aria-valuenow",String(g.ap));$("stateDesc").textContent=g.ended?"진료 종료 · 결과 확인":g.turn>=3&&unaddressedHypoxia()?"의식 악화 · 즉시 산소치료와 재평가 필요":"문진 · 검사 · 치료";$("status").textContent=g.ended?"진료 종료":p.title;$("statecode").textContent=p.code;$("statetitle").textContent=p.title;$("speech").textContent=p.speech;
$("vitals").innerHTML=[["체온",p.temp],["혈압",p.bp],["맥박",p.hr+" bpm"],["호흡수",p.rr+"/min"],["SpO₂",p.spo]].map(function(x){return '<div><small>'+esc(x[0])+'</small><b>'+esc(x[1])+'</b></div>';}).join("");
const entries=g.logs.slice(0,20);
$("journal").innerHTML=entries.map(function(x){return '<div class="entry '+esc(x.tone)+'"><small>'+esc(x.turn)+'턴 · 진행 기록</small><strong>'+esc(x.title)+'</strong><p>'+esc(x.body)+'</p></div>';}).join("");
scenes.renderJournal($("journal"), entries);
scenes.show($("case004PatientScene"), patientScene());
$("evidence").innerHTML=([...g.h].map(function(i){return "H-"+String(i+1).padStart(2,"0");}).concat([...g.x].map(function(i){return "LAB-"+String(i+1).padStart(2,"0");}),[...g.t].map(function(i){return "TX-"+String(i+1).padStart(2,"0");}))).map(function(tag){return '<span class="chip">'+esc(tag)+'</span>';}).join("")||'<span class="help">아직 획득한 단서가 없습니다.</span>';
const reports=$("reports");reports.innerHTML="";g.reports.forEach(function(r,i){const b=document.createElement("button");b.className="button";b.textContent="LAB-"+String(X.findIndex(function(x){return x.type===r.type;})+1).padStart(2,"0")+" · "+r.name+" · "+r.time;b.onclick=function(){openReport(i);};reports.appendChild(b);});if(!g.reports.length)reports.innerHTML='<span class="help">아직 검사한 항목이 없습니다.</span>';
$("next").textContent=g.turn===4?"진료 종료 · 최종 보고 →":"다음 턴 →";$("next").disabled=g.ended;renderActions();renderBook();}
$("start").onclick=function(){window.UGSFX?.begin();$("intro").classList.add("hidden");window.scrollTo(0,0);};
$("reset").onclick=reset;$("next").onclick=next;$("submit").onclick=end;
$("closeReport").onclick=function(){$("labmodal").classList.add("hidden");};$("labmodal").onclick=function(e){if(e.target===$("labmodal"))$("labmodal").classList.add("hidden");};
document.addEventListener("keydown",function(e){if(e.key==="Escape")$("labmodal").classList.add("hidden");});
reset();

gameplay.connect({
  openReasoningReport: openReport,
  useState: state => { g = state; },
  render,
  renderBook,
  getView: () => ({ tab, book }),
  setView: view => { tab = view.tab; book = view.book; }
});
