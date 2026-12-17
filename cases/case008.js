/* Interactive rules and presentation for CASE 008. */
"use strict";

const gameplay = UGGame.openCase("case-008");
const scenes = createLegacySceneView("case008SceneImages", { endings: { A: 7, B: 6, "B-heart-failure": 8, "B-stroke": 9, C: 3, "C-stroke": 5, D: 10 } });

const BOOK=Object.fromEntries(Object.entries(window.caseReference).map(([label,e])=>[label,e.title+"\n\n"+e.body]));

const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
let g,tab="history",bookTab="활력징후";
const effective=()=>["amp","dap"].includes(g.abx);
function reset(){UGUI.prepareCase();scenes.showEnding($("endingScene"));g=gameplay.reset({h:new Set(),x:new Set(),t:new Set(),labs:[],logs:[],tx:{},ended:false,submitted:false,abx:null,firstAbx:0,culture:null,repeat:null,response:"",severity:0,improve:0,stroke:false,strokeCare:false,heartFailure:false,hfCare:false,confirmed:false,outcome:null});
 tab="history";bookTab="활력징후";for(const id of ["ending","final","diagnosisForm","labmodal"])$(id).classList.add("hidden");$("intro").classList.remove("hidden");document.body.classList.add("case-intro-open");$("intro").scrollTop=0;for(const id of ["guess","plan","memo"])$(id).value="";$("submit").disabled=false;log("응급실 접수","지속되는 발열과 피로, 최근 악화된 운동 시 호흡곤란으로 내원했습니다.");render();}
function log(title,body,tone){window.UGSFX?.log(title,body,tone);g.logs.unshift({turn:g.turn,title,body,tone:tone||""});}
function canAct(ap,test){return gameplay.can(ap,test?1:0);}
function historyVisible(i){return i!==11||(g.turn>=2&&!!g.firstAbx);}
function history(i){if(!H[i]||!historyVisible(i)||!canAct(1,false)||g.h.has(i))return;gameplay.spend(1, 0, { id: "H-"+(i+1), label: H[i][0] });g.h.add(i);const h=H[i];let speaker=h[2],answer=h[3];
 if(i===11){if(g.stroke){speaker="보호자 · 아내";answer="조금 전까지 대답하던 사람이 갑자기 컵을 놓쳤어요. 오른팔이 움직이지 않고 말이 어눌해졌어요.";}else if(g.heartFailure){speaker="보호자 · 아내";answer="갑자기 누워 있지를 못하고 숨이 너무 차다고 했어요. 아까보다 훨씬 힘들어 보여요.";}else if(g.improve>0){answer="열이 조금 덜 나는 것 같고 몸도 전보다는 편해졌어요. 아직 많이 움직이면 힘들고요.";}else{answer="약을 맞고 나면 괜찮아질 줄 알았는데 열은 여전해요. 기운도 없고 숨쉬기가 전보다 편하지 않아요.";}}
 if(g.stroke && i!==11 && speaker==="김도현"){
  if(i===1){speaker="의무기록";answer="과거 건강검진에서 승모판 역류를 지적받았으며, 판막 수술력은 없습니다.";}
  else if(i===2){speaker="의무기록";answer="약 한 달 전 요로 결석으로 입원해 시술을 받았으며, 입원 중 일시적으로 도뇨관을 사용했습니다.";}
  else {speaker="의료진 관찰";answer="말이 어눌해 상세 답변을 얻기 어렵습니다. 가족이나 기존 기록으로 확인합니다.";}
 }
 g.latestDialogue="의료진: "+h[1]+"\n\n"+speaker+": “"+answer+"”";log("문진 · "+h[0],g.latestDialogue);
 if((i===1||i===2)&&g.h.has(1)&&g.h.has(2)){log("문진 기록 정리","기존 판막질환과 최근 입원 및 시술 이력을 확인했습니다. 지속되는 발열의 원인을 평가하기 위해 추가 검사 결과를 확인할 필요가 있습니다.");}
 render();if(window.matchMedia&&window.matchMedia("(max-width:820px)").matches)$("latestDialogue").scrollIntoView({block:"nearest",behavior:"smooth"});}
function encounterState(){
 const v=g.severity, stable=g.improve>0, s=g.stroke;
 const title=g.heartFailure?(g.hfCare?"집중치료 후 재평가":"급격히 악화된 호흡곤란"):s?(g.strokeCare?"응급 대응 후 관찰":"갑작스러운 신경학적 변화"):g.tx.surgery?"판막 치료 후 집중 관찰":stable?"치료 후 경과 관찰":["원인 미상의 발열","지속되는 발열","숨이 더 차요","계속되는 전신 상태 변화"][g.turn-1];
 const speech=g.heartFailure?(g.hfCare?"호흡·순환 보조와 심장 전문팀의 평가가 진행 중입니다.":"환자가 누워 있지 못하고 숨을 가쁘게 쉽니다. 양쪽 폐에서 수포음이 들립니다."):s?(g.strokeCare?"응급 신경학적 평가와 처치가 시작되었습니다. 우측 팔의 근력 저하가 남아 있습니다.":"환자가 물컵을 떨어뜨립니다. “오른쪽 팔이… 움직이지…” 말이 어눌하고 우측 얼굴과 팔에 힘이 빠집니다."):g.tx.surgery?"판막 수술을 마치고 집중 관찰 중입니다. 감염에 대한 치료는 계속 필요합니다.":stable?"발열과 피로가 조금씩 완화됩니다.":"환자는 열감과 식은땀, 피로를 호소합니다."+(g.turn>=3?" 이전보다 움직일 때 숨이 찹니다.":"");
 const scene=g.heartFailure?(g.hfCare?8:4):s?(g.strokeCare?9:5):(g.tx.surgery||stable||g.response)?6:g.turn===1?2:3;
 const temp=(38.5+.23*v-.25*g.improve).toFixed(1);
 return ["S"+g.turn+" · 진료 경과",title,speech+(g.response?"\n\n"+g.response:""),temp,g.heartFailure?(g.hfCare?"98/64":"86/54"):s?"98/60":g.tx.fluid||g.tx.surgery?"110/70":["106/66","102/64","98/62","94/58"][Math.min(v,3)],String(g.heartFailure?132:s?128:112+4*v-3*g.improve),String(g.heartFailure?(g.hfCare?26:34):22+2*v),String(g.heartFailure?(g.hfCare?94:88):s?94:Math.max(93,96-v)),"현재 상태 및 확보한 검사 결과를 종합해 판단하세요.",scene];
}
function cbc(){
 const v=g.severity, m=g.improve, idx=g.turn-1;
 const w=Math.max(10800,13400+[0,1800,4200,6700][Math.min(v,3)]-[0,400,1500,2600][m]);
 const neu=Math.max(71,78+[0,4,7,10][Math.min(v,3)]-[0,1,4,7][m]);
 const mono=8,eos=1,ly=100-neu-mono-eos;
 const hb=(11.5-.1*Math.max(0,idx-(m>=2?1:0))).toFixed(1),rbc=(Number(hb)/2.95).toFixed(2),hct=(Number(hb)*3).toFixed(1);
 const plt=Math.max(112000,182000-[0,14000,43000,70000][Math.min(v,3)]+[0,-2000,3000,8000][m]);
 return {sample:"EDTA 전혈",rows:[["백혈구 (WBC)",w.toLocaleString("ko-KR")+" /µL","4,000–11,000",w>11000?"HIGH":""],["호중구",neu+"%","40–70%","HIGH"],["림프구",ly+"%","20–40%","LOW"],["단핵구","8%","2–8%"],["호산구","1%","1–4%"],["호염기구","0%","0–1%"],["적혈구 (RBC)",rbc+" ×10⁶/µL","4.5–5.9","LOW"],["혈색소 (Hb)",hb+" g/dL","13–17","LOW"],["헤마토크릿",hct+"%","40–52","LOW"],["MCV",(Number(hct)*10/Number(rbc)).toFixed(1)+" fL","80–100"],["혈소판",plt.toLocaleString("ko-KR")+" /µL","150,000–450,000",plt<150000?"LOW":""]],note:(w>11000?"호중구 증가를 동반한 백혈구 증가 및 정구성 빈혈이 관찰됩니다.":"백혈구 수치는 참고 범위에 가까워졌으나 감별계산 및 정구성 빈혈 소견이 남아 있습니다.")+" 임상 소견과 다른 검사 결과를 함께 해석합니다."};
}
function reportData(type){
 const v=g.severity,m=g.improve;
 return {cbc:cbc(),crp:{sample:"정맥혈",rows:[["CRP",Math.max(20,92+v*36-m*18)+" mg/L","< 5","HIGH"]],note:"비특이적 염증 반응입니다."},
 ausc:{sample:"신체 진찰",rows:[["심음","심첨부 수축기 잡음","기저 심잡음과 비교"],["호흡음","양측 기저부 약간 감소","뚜렷한 국소 이상 없음"]],note:"심잡음의 원인은 추가 평가가 필요합니다."},
 tte:{sample:"경흉부 심장초음파",rows:[["승모판","불규칙한 이동성 구조물 의심","추가 평가 필요"],["승모판 역류","중등도","기존 영상과 비교"],["LVEF","58%","보존된 수축기 기능"]],note:"판막 부착 구조물이 의심됩니다. 정밀 영상과 임상 정보를 종합합니다."},
 tee:{sample:"경식도 심장초음파",rows:[["병변 위치","승모판 전엽","판막 부착 구조물"],["크기","14 × 8 mm","최대 길이 14 mm"],["이동성","높음","심장 박동에 따라 움직임"],["승모판 역류","중등도","판막 기능 평가"],["판막 주위 농양","뚜렷한 소견 없음","임상 경과 추적"],["LVEF","58%","보존된 수축기 기능"]],note:"승모판에 부착된 불규칙한 고에코성 구조물이 관찰되며 심장 박동에 따라 움직입니다."},
 xray:{sample:"흉부 단순 방사선",rows:[["폐야","뚜렷한 국소 침윤 없음","폐렴을 완전히 배제하지 않음"],["심장 크기","경계성 증가","이전 영상 비교 필요"]],note:"뚜렷한 국소 폐렴 소견은 없습니다."},
 level:{sample:"정맥혈 및 투약 기록",rows:[["반코마이신 추정 AUC24","470 mg·h/L","노출 평가; MIC 및 적응증 별도 고려"],["Cr",(1.0+.15*v).toFixed(2)+" mg/dL","0.7–1.3"]],note:"투약 기록에 기반한 가상 약물 노출 평가입니다. 혈중농도만으로 균의 감수성이나 치료 성공을 판단할 수 없습니다."},
 chem:{sample:"정맥혈",rows:[["Cr",(1.0+.2*v).toFixed(1)+" mg/dL","0.7–1.3",v>=2?"HIGH":""],["Na","136 mmol/L","135–145"],["K","4.2 mmol/L","3.5–5.0"],["젖산",(1.7+.5*v).toFixed(1)+" mmol/L","0.5–2.0",v?"HIGH":""]],note:"순환 및 장기 기능을 함께 평가합니다."},
 brain:{sample:"응급 뇌 CT·CT 혈관조영",rows:[["비조영 CT","뚜렷한 급성 두개내 출혈 없음","초기 허혈 소견은 미미할 수 있음"],["뇌혈관 영상","좌측 중대뇌동맥 폐색","급성 혈관 폐색 소견"]],note:"응급 뇌졸중팀 평가가 필요합니다."},
 urine:{sample:"중간뇨",rows:[["백혈구","0–2 /HPF","0–5"],["아질산염","음성","음성"],["잠혈","미량","임상 종합"]],note:"현재 활동성 요로감염을 강하게 뒷받침하는 소견은 없습니다."}}[type];
}
function cultureReport(stage){
 const r=g.labs[g.culture.index];if(!r)return;
 r.status=stage===3?"done":stage===0?"pending":"preliminary";
 r.rows=stage===0?[["검체 접수","배양 진행 중","동정 및 감수성 검사 대기"]]:stage===1?[["혈액배양","양성","3세트 중 복수 세트 양성"],["그람염색","Gram-positive cocci","쌍 또는 짧은 사슬"],["동정","진행 중","감수성 검사 대기"]]:stage===2?[["동정 균주","Enterococcus faecalis","복수 세트 동일 균"],["감수성","검사 진행 중","최종 보고 대기"]]:[["동정 균주","Enterococcus faecalis","복수 세트 동일 균"],["암피실린","S","감수성"],["반코마이신","R","내성","HIGH"],["테이코플라닌","R","내성","HIGH"],["겐타마이신 고도 내성","검출","상승효과 기대 어려움","HIGH"],["리네졸리드","S","감수성"],["답토마이신","S","감수성"]];
 r.note=(g.culture.after?"항균제 투여 후 채취된 검체입니다. 배양 검출 민감도가 감소할 수 있습니다. 이 가상 환자에서는 복수 검체에서 균이 자랐습니다. ":"")+(stage===3?"감수성은 균에 대한 시험 결과이며, 치료 조합은 감염 부위와 전문의 평가를 종합해 결정합니다.":stage===0?"검사 접수가 완료되었습니다.":"미생물 검사실 중간 보고입니다.");
 if(stage>g.culture.stage){g.culture.stage=stage;log(stage===1?"혈액배양 중간 보고":stage===2?"균 동정 결과 도착":"항생제 감수성 결과 도착","검사 결과 보관함에서 새로 보고된 내용을 확인할 수 있습니다.");}
}
function advanceReports(final=false){
 let arrived=false;
 if(g.culture&&g.culture.stage<3){const stage=final?3:Math.min(3,g.turn-g.culture.taken);if(stage>g.culture.stage){cultureReport(stage);arrived=true;}}
 if(g.repeat&&(final||g.turn>g.repeat.taken)&&!g.repeat.done){const r=g.labs[g.repeat.index];r.status="preliminary";r.rows=[["배양 중간 보고",g.repeat.active?"현재까지 균 미검출":"그람양성 구균 검출","최종 배양 결과 추후 확정"]];r.note="중간 보고이며 균혈증 소실 또는 최종 음성을 확정하지 않습니다.";g.repeat.done=true;arrived=true;log("추적 혈액배양 중간 보고","검사 결과 보관함에 새 결과가 도착했습니다.");}
 return arrived;
}
function testVisible(x){if(x.type==="echoBundle")return g.h.has(1)&&g.h.has(2)&&g.culture?.stage>=1&&!g.x.has(4)&&!g.x.has(5);if(x.type==="tee")return g.x.has(4);if(x.type==="level")return g.turn>g.firstAbx&&["vanc","vonly"].includes(g.abx);if(x.type==="repeat")return !!g.culture&&g.culture.stage>=1;if(x.type==="brain")return g.stroke;return true;}
function testLocked(x,i){if(!testVisible(x))return true;if(x.type==="echoBundle")return g.count!==0||g.x.has(i);if(["cbc","crp","chem"].includes(x.type))return g.labs.some(r=>r.type===x.type&&r.taken===g.turn);return g.x.has(i);}
function study(i){const x=X[i];if(!x||!canAct(x.cost||2,true)||testLocked(x,i))return;gameplay.spend(x.cost||2,x.type==="echoBundle"?2:1, { id: "LAB-"+(i+1), label: x.title });g.x.add(i);
 const index=g.labs.length;
 if(x.type==="echoBundle"){g.x.add(4);g.x.add(5);g.labs.push({...reportData("tte"),title:X[4].title,type:"tte",taken:g.turn},{...reportData("tee"),title:X[5].title,type:"tee",taken:g.turn});log("영상검사 연계 회신","문진·배양 중간 보고를 검토한 영상팀이 경흉부 초음파를 시행하고, 이어 경식도 초음파를 시행했습니다. 두 결과지가 각각 저장되었습니다.");render();openReport(index+1);return;}
 if(x.type==="culture"){g.culture={index,taken:g.turn,stage:0,after:!!g.firstAbx};g.labs.push({title:x.title,type:x.type,sample:"말초혈액 · 호기성/혐기성 3세트",taken:g.turn});cultureReport(0);}
 else if(x.type==="repeat"){g.repeat={index,taken:g.turn,active:effective(),done:false};g.labs.push({title:x.title,type:x.type,sample:"말초혈액",taken:g.turn,status:"pending",rows:[["검체 접수","배양 진행 중","중간 보고 대기"]]});}
 else g.labs.push({...reportData(x.type),title:x.title,type:x.type,taken:g.turn});
 if(x.type==="brain"&&g.tx.neuro)g.strokeCare=true;
 log("검사 · "+x.title,"검사 결과 보관함에서 상세 소견을 확인할 수 있습니다.");render();openReport(index);
}
function treatmentVisible(t){if(t.key==="surgery")return !!g.tx.team&&g.x.has(5)&&!g.stroke;if(t.key==="review")return !!g.tx.team&&g.culture?.stage===3&&effective();if(t.key==="neuro")return g.stroke;if(t.key==="hf")return g.heartFailure;return true;}
function treatmentLocked(t,i){return !treatmentVisible(t)||(t.abx?g.abx===t.key:t.key==="review"?g.confirmed:g.t.has(i));}
function treat(i){const t=T[i];if(!t||!canAct(t.cost||2,false)||treatmentLocked(t,i))return;gameplay.spend(t.cost||2, 0, { id: "TX-"+(i+1), label: t.title });g.t.add(i);g.tx[t.key]=g.turn;
 let response="";
 if(t.abx){if(!g.firstAbx)g.firstAbx=g.turn;g.abx=t.key;g.confirmed=!!g.tx.team&&g.culture?.stage===3&&effective();response="항균 치료를 "+(g.t.size>1?"조정했습니다.":"시작했습니다.")+" 발열과 순환 상태, 검사 결과를 추적합니다. 직후 효과를 확정하지 않습니다.";}
 if(t.key==="fluid")response=g.heartFailure?"폐울혈 및 혈압을 고려해 무분별한 수액 투여를 피하고 심장 전문팀 평가를 요청합니다.":"체액 상태와 판막 기능을 고려해 순환 지지 및 재평가를 시작합니다.";
 if(t.key==="team"){response="전문팀 회신: "+(g.x.has(5)?"확보된 판막 영상에서 이동성 구조물과 판막 역류를 평가했습니다. 색전 위험과 감염 통제, 수술 위험을 함께 고려하여 조기 판막 치료 여부를 결정합니다.":g.x.has(4)?"경흉부 초음파 소견을 검토하고 추가 영상 및 수술 필요성을 평가합니다.":"아직 확보되지 않은 판막 영상과 미생물 검사 결과를 확인하며 치료 방침을 평가합니다.");}
 if(t.key==="surgery"){response="다학제 평가에서 조기 판막 수술이 적절하다고 판단되어 수술을 진행했습니다. 수술 후 집중 감시와 항균 치료가 이어집니다.";}
 if(t.key==="review"){g.confirmed=true;response="감수성 및 판막 감염을 종합해 전문팀과 항균 치료를 확정하고 추적 계획을 세웠습니다.";}
 if(t.key==="neuro"){if(g.x.has(10))g.strokeCare=true;response="뇌졸중팀이 긴급 평가를 시작했습니다. "+(g.x.has(10)?"영상 결과를 바탕으로 재관류 치료 가능성과 감염성 합병증을 함께 평가합니다.":"응급 뇌 영상과 혈관 평가가 필요합니다.");}
 if(t.key==="hf"){g.hfCare=true;response="호흡 및 순환을 안정화하고 응급 심장 전문팀에 인계합니다. 판막 기능과 감염의 추가 평가 및 치료가 필요합니다.";}
 g.response+=(g.response?"\n\n":"")+response;log(t.title,response);render();
}
function teeFigure(){return '<figure style="margin:0;background:#111827;color:#fff;padding:8px"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 720 360" role="img" aria-label="좌심방과 좌심실 사이 승모판에 부착된 구조물을 나타낸 교육용 모식도"><rect width="720" height="360" rx="12" fill="#111827"/><text x="22" y="28" fill="#d4e4ed" font-size="17">경식도 심장초음파 · 판독 보조 모식도</text><path d="M125 75 Q75 120 109 176 Q142 207 222 183 L320 168 Q372 123 331 77 Q275 39 218 69 Q156 48 125 75Z" fill="#30495e" stroke="#a5c0d0" stroke-width="4"/><path d="M108 207 Q84 282 189 325 Q275 351 329 293 Q361 248 321 204 Q270 183 216 220 Q164 180 108 207Z" fill="#30495e" stroke="#a5c0d0" stroke-width="4"/><path d="M109 187 Q167 200 214 228 M321 184 Q266 200 224 228" fill="none" stroke="#e7e9eb" stroke-width="10" stroke-linecap="round"/><path d="M169 204 q-14 -13 -25 -6 q-12 7 -5 22 q6 12 23 6 q10 -3 13 -12Z" fill="#e5c080" stroke="#f5dfad" stroke-width="3"/><path d="M166 215 L420 134" stroke="#e5c080" stroke-width="2" stroke-dasharray="5 4"/><circle cx="166" cy="215" r="22" fill="none" stroke="#e5c080" stroke-width="2"/><text x="211" y="130" fill="#e5edf6" text-anchor="middle" font-size="20">좌심방</text><text x="215" y="275" fill="#e5edf6" text-anchor="middle" font-size="20">좌심실</text><text x="430" y="133" fill="#f5dfad" font-size="18">판막 부착 구조물</text><text x="430" y="159" fill="#d4e4ed" font-size="16">14 × 8 mm · 높은 이동성</text><path d="M224 227 L419 240" stroke="#d4e4ed" stroke-width="1.5"/><text x="430" y="246" fill="#d4e4ed" font-size="18">승모판</text><text x="22" y="346" fill="#aabcc9" font-size="13">교육용 해부 모식도 · 실제 초음파 영상 및 실측 도면 아님</text></svg></figure>';}
function openReport(i){const r=g.labs[i];if(r)UGReports.open({...r,patient:"CASE 008 · 58세 남성",...(r.type==="tee"?{figure:teeFigure(),figureLabel:"판막 모식도"}:{})});}
function next(){
 if(g.ended)return;UGReports.close();
 if(g.turn===4){if(advanceReports(true)){render();return;}finish();return;}
 if(effective()){if(g.severity>0)g.severity--;g.improve=Math.min(3,g.improve+1);}else{g.severity=Math.min(3,g.severity+1);g.improve=0;}
 gameplay.advance();g.response="";g.latestDialogue="";advanceReports();
 if(g.turn===4&&!g.tx.surgery&&!g.firstAbx){g.heartFailure=true;log("응급 이벤트 · 호흡곤란 악화","급격한 호흡곤란, 저혈압 및 폐울혈 소견이 발생했습니다. 심장 기능과 순환의 긴급 평가가 필요합니다.","alert");}
 else if(g.turn===4&&!g.tx.surgery){g.stroke=true;log("응급 이벤트 · 급격한 상태 변화","환자가 갑자기 물컵을 떨어뜨립니다. 오른쪽 팔 근력 저하와 언어장애, 안면 비대칭이 발생했습니다. 즉각적인 신경학적 평가가 필요합니다.","alert");}
 else log("진료 경과",g.improve?"발열과 전신 증상이 완만하게 호전되고 있습니다.":"발열과 빈맥이 지속됩니다. 환자는 이전보다 피로감을 심하게 호소합니다.");
 render();
}
function finish(){if(g.ended)return;gameplay.endActions();$("ending").classList.remove("hidden");$("diagnosisForm").classList.remove("hidden");$("endingTitle").textContent="최종 소견";$("endingBody").textContent="검사와 처치 기록을 바탕으로 최종 진단 및 이후 치료 방침을 제출하세요.";render();$("ending").scrollIntoView({behavior:"smooth",block:"start"});}
function submitFinal(){
 if(!g.ended||g.submitted)return;const guess=$("guess").value,plan=$("plan").value;if(!guess||!plan){alert("진단과 처치를 선택해 주세요.");return;}
 g.submitted=true;$("submit").disabled=true;const correct=guess==="ie"&&plan==="tailor", ready=g.culture?.stage===3&&g.x.has(4)&&g.x.has(5)&&g.tx.team&&g.tx.surgery&&g.confirmed&&effective()&&g.firstAbx<=2;
 let title,body,out;
 if(g.heartFailure){if(g.hfCare){out="B";title="위태로운 밤";body="밤이 깊어갈 무렵, 김도현 씨는 침대에 눕지 못한 채 가쁘게 숨을 쉬었습니다.\n\n아내가 간호사를 불렀고, 의료진은 호흡과 순환을 안정시키기 위해 응급 대응을 시작했습니다. 환자는 집중치료실로 옮겨졌습니다.\n\n유리창 너머로 남편을 바라보던 아내가 작게 물었습니다.\n\n“이제 조금은 숨을 편하게 쉴 수 있는 거죠?”\n\n급성 심부전의 고비는 넘기기 위한 치료가 진행 중이지만, 판막 손상과 감염은 여전히 남아 있습니다.\n\n아내는 오늘도 잠들지 못한 채 병실 밖을 지킵니다.";}else{out="D";title="무너진 판막";body="김도현 씨가 침대에서 몸을 일으키려 했습니다. 그러나 몇 마디도 채 하지 못하고 숨을 몰아쉬었습니다.\n\n모니터에 경고음이 울렸습니다. 아내는 의료진에게 자리를 내주고 병실 밖으로 물러났습니다.\n\n“어제까지만 해도 걸어서 병원에 왔는데….”\n\n감염과 판막 기능 장애가 진행되어 급성 심부전이 발생했습니다. 응급 대응이 늦어 호흡과 순환이 악화됐고, 응급팀의 처치에도 환자는 사망했습니다.\n\n아내의 손에는 아침에 벗겨주었던 남편의 외투가 남아 있었습니다.";}}
 else if(g.stroke){if(g.strokeCare){out="B";title="남겨진 흔적";body="김도현 씨가 떨어뜨린 물컵이 바닥에 굴러갔습니다. 아내가 이름을 불렀지만 대답은 어눌했습니다.\n\n응급 영상검사와 뇌졸중팀의 평가가 진행되었습니다. 급성기는 넘겼지만 오른팔의 힘은 돌아오지 않았습니다.\n\n몇 주 뒤, 재활치료실에서 그는 왼손으로 물컵을 들어 올렸습니다.\n\n“연습하면 오른손도 다시 쓸 수 있겠죠?”\n\n아내는 그의 오른손을 가만히 감싸 쥐었습니다. 감염 치료와 재활은 계속됩니다.\n\n그날 떨어진 물컵은 다시 들 수 있었지만, 이전의 일상으로 돌아가기까지는 시간이 필요합니다.";}else{out="C";title="멀리 떠난 감염";body="“여보, 컵은 내가 줄게.”\n\n아내가 돌아보았을 때, 김도현 씨는 말을 잇지 못했습니다. 그의 오른팔은 침대 옆으로 힘없이 내려가 있었습니다.\n\n판막의 증식물에서 떨어져 나온 감염성 색전이 뇌혈관을 막았습니다. 신경학적 응급 대응이 지연되어 심각한 기능 손상이 남았습니다.\n\n며칠 뒤, 병실에 앉은 아내는 남편에게 조용히 말을 걸었습니다.\n\n“천천히 해도 돼요. 내가 여기 있잖아요.”\n\n처음 응급실에서 그토록 걱정했던 열은 이제 수많은 문제 중 하나가 되었습니다.";}}
 else if(correct&&ready){out="A";title="마지막까지 지켜낸 심장";body="수술과 수 주간의 항균 치료가 이어졌습니다. 추적 배양과 심장 기능을 확인하며 의료진은 퇴원 계획을 세웠습니다.\n\n매일 밤 남편의 체온을 확인하던 아내는 이제야 편안하게 잠들 수 있게 되었습니다.\n\n퇴원을 앞둔 어느 날, 김도현 씨가 병동 복도를 천천히 걸어옵니다.\n\n“선생님, 어제는 계단도 조금 올라봤어요. 예전만큼은 아니지만요.”\n\n그는 멋쩍게 웃으며 말을 이어갑니다.\n\n“처음에는 그냥 감기인 줄 알았는데… 정말 큰일 날 뻔했네요.”\n\n아내가 그의 손을 꼭 잡았습니다.\n\n오늘 아침, 그의 체온은 36.6°C였습니다.\n\n끝내 떨어지지 않을 것 같았던 열이, 마침내 내려갔습니다.";}
 else if(!effective()||plan==="stop"){out="C";title="잘못된 표적";body="김도현 씨의 침대 옆에는 항균제 투여 기록이 쌓여갔습니다. 그러나 열은 여전히 내려가지 않았습니다.\n\n아내가 의료진을 바라보며 물었습니다.\n\n“약을 계속 맞고 있는데 왜 나아지지 않는 거예요?”\n\n적절한 항균 치료로 전환하지 못한 탓에 감염이 지속되었습니다. 전문팀은 검사 결과와 치료 방침을 다시 평가하기 시작했습니다.\n\n환자는 입원 치료를 더 이어가야 합니다.\n\n치료를 시작했다는 사실과, 감염을 통제했다는 사실은 같지 않았습니다.";}
 else{out="B";title="열은 아직 남아 있다";body="김도현 씨는 아침에 눈을 뜨고 아내에게 물었습니다.\n\n“오늘은 집에 갈 수 있어?”\n\n아내는 미소를 지으려다 잠시 말을 멈췄습니다.\n\n감염에 대한 치료는 시작되었지만 진단과 치료 확정 과정이 충분하지 않았습니다. 전문팀은 추가 검사와 입원 치료를 이어가기로 했습니다.\n\n“조금만 더 있어요. 이번에는 제대로 낫고 가야지.”\n\n아내는 집에서 가져온 깨끗한 잠옷을 침대 옆에 내려놓았습니다.\n\n두 사람에게는 아직 기다려야 할 밤이 남아 있습니다.";}
 g.outcome=out;const endingId=({"위태로운 밤":"B-heart-failure","남겨진 흔적":"B-stroke","멀리 떠난 감염":"C-stroke"})[title]||out;gameplay.complete(endingId);scenes.showEnding($("endingScene"), endingId);window.UGSFX?.ending(out);$("endingTitle").textContent="ENDING "+out+" · "+title;$("endingBody").textContent=body;
 $("final").textContent=out==="A"?"최종 진단 · 반코마이신 내성 Enterococcus faecalis(VRE)에 의한 자연 승모판 감염성 심내막염. 혈액배양과 판막 영상이 주요 근거입니다. 반코마이신에 대한 내성은 감수성 검사에서 확인됩니다. 전문팀이 항균제 병용 및 판막 치료를 결정합니다. 증식물은 혈관을 막아 뇌졸중 등의 합병증을 일으킬 수 있습니다. 실제 환자에서 적절한 치료도 모든 색전을 예방하지는 못하며, 심내막염 관련 뇌졸중에는 정맥 혈전용해술을 권고하지 않습니다. 이 게임의 검사 시간과 경과는 가상입니다.":"";$("final").classList.toggle("hidden",!(out==="A"));
}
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
 $("statecode").textContent=p[0];$("statetitle").style.color=(g.stroke&&!g.strokeCare||g.heartFailure&&!g.hfCare)?"#ff9a9a":"";$("statetitle").textContent=p[1];$("speech").textContent=p[2];$("statehint").textContent=p[8];
 window.UGSFX?.observe(g.turn,p[5],g.ended);$("vitals").innerHTML=[["체온",p[3]+"°C"],["혈압",p[4]+" mmHg"],["심박수",p[5]+" bpm"],["호흡수",p[6]+"/min"],["SpO₂",p[7]+"%"]].map(v=>'<div><small>'+esc(v[0])+'</small><b>'+esc(v[1])+'</b></div>').join("");
 const treated=[...g.t].map(i=>T[i].title);$("flags").innerHTML=(treated.length?treated:["기록된 처치 없음"]).map(t=>"<span>"+esc(t)+"</span>").join("");
 $("journal").innerHTML=g.logs.map(item=>'<div class="entry '+(item.tone==="alert"?"alert":"")+'"><small>'+item.turn+'턴 · 진료 기록</small><strong>'+esc(item.title)+'</strong><p>'+esc(item.body)+'</p></div>').join("");
 const evid=[...g.h].map(i=>"H-"+String(i+1).padStart(2,"0")).concat([...g.x].map(i=>"LAB-"+String(i+1).padStart(2,"0")),[...g.t].map(i=>"TX-"+String(i+1).padStart(2,"0")));
 $("evidence").innerHTML=(evid.length?evid:["아직 획득한 정보가 없습니다."]).map(t=>"<span>"+esc(t)+"</span>").join("");
 const box=$("reports");box.innerHTML="";
 g.labs.forEach((r,i)=>{const btn=document.createElement("button");btn.textContent=(r.status==="pending"?"검사 대기 · ":r.status==="preliminary"?"중간 보고 · ":"")+r.title+" · "+r.taken+"턴";btn.onclick=()=>openReport(i);box.appendChild(btn);});
 if(!g.labs.length)box.innerHTML='<span class="ug-hint">아직 검사한 항목이 없습니다.</span>';
 $("next").textContent=g.turn===4?(g.culture&&g.culture.stage<3?"검사 결과 확인 →":"진료 종료 · 최종 소견 →"):"다음 턴 →";$("next").disabled=g.ended;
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
