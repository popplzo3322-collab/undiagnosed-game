/* Interactive rules and presentation for CASE 001. */
"use strict";

const gameplay = UGGame.openCase("case-001", { testCounter: "testCount" });

const docs=window.caseReference;

let g,tab='history',bookTab='활력징후',memo='',reasoningBoard;
function renderReasoningBoard(){
 if(!reasoningBoard){const host=document.createElement('section');host.className='ug-card ug-card-wide';document.querySelector('.ug-book').before(host);reasoningBoard=UGReasoningBoard.mount(host,()=>g,()=>gameplay.checkpointRun());}
 reasoningBoard.render();
}
function reset(){UGUI.prepareCase();document.getElementById('ending').classList.add('hidden');document.getElementById('ending').innerHTML='';document.getElementById('introScreen').classList.remove('hidden');document.body.classList.add('intro-open');window.scrollTo(0,0);g=gameplay.reset({assessmentTrace:{complete:true,actions:[]},reasoningLinks:[],reasoningNotes:[],reasoningNoteSeq:0,reasoningPositions:{},reasoningBoardHeight:760,heard:new Set(),seen:new Set(),seenCT:false,seenUS:false,fluidTurn:0,abxTurn:0,sourceTurn:0,usedPen:false,recordsChecked:false,skinChecked:false,shock:false,shockTurn:0,shockResolved:false,shockEpi:false,shockFluids:false,events:[],reportList:[],ended:false,penalty:0,antibiotics:[],latest:null,currentResponse:null});tab='history';bookTab='활력징후';document.getElementById('memo').value='';log('진료 시작','60세 여성 환자가 일주일간 이어진 명치 부위 통증과 오심을 호소하며 내원했습니다.','neutral');render();}
function log(title,txt,tone='neutral'){window.UGSFX?.log(title,txt,tone);g.events.unshift({turn:g.turn,title,txt,tone});g.latest=g.events[0];}
const nfmt=v=>Number(v).toLocaleString('ko-KR');
function branch(){if(g.sourceTurn&&g.sourceTurn<g.turn)return 'c';if(g.abxTurn&&g.abxTurn<g.turn){if(g.turn>=4&&g.sourceTurn===0&&g.abxTurn>=3)return 'a';return 'b';}return 'a';}
function patient(){
const p=basePatient();
if(g.shock){
 if(g.shockEpi){return {...p,code:"P-03-E",title:"응급처치 후 재평가",quote:"에피네프린 근육주사 후 호흡과 혈압을 다시 평가합니다. 전신 반응은 아직 완전히 가라앉지 않았습니다.",bp:"88/52",hr:"125",spo:"94%",rr:"26",note:"1차 응급치료 이후에도 반복적인 활력징후 확인과 추가 처치가 필요합니다."};}
 if(g.shockFluids){return {...p,code:"P-03-F",title:"응급 수액 투여 중",quote:"수액이 투여되고 있지만 환자는 여전히 숨이 차고 어지럽다고 호소합니다.",bp:"82/46",hr:"132",spo:"90%",rr:"29",note:"수액만으로 급성 호흡기·순환기 반응이 해결되지 않았습니다."};}
}
if(g.currentResponse&&g.currentResponse.turn===g.turn&&!g.shock){return {...p,...g.currentResponse.patch,code:p.code+"-R"};}
return p;
}
function basePatient(){let t=g.turn,b=branch();if(g.shock)return {code:'P-03',title:'갑작스러운 변화',tag:'응급 상황',quote:'서… 선생님… 숨이 잘 안 쉬어져요…!\n\n투여 직후 얼굴과 목이 붉어지고 전신에 두드러기가 나타납니다. 환자는 식은땀을 흘리며 점차 의식이 흐려집니다.',temp:'37.9°C',bp:'72/40',hr:'142',spo:'89%',pain:'판정 보류',rr:'30',note:'갑작스러운 호흡곤란과 저혈압. 원인 판단 및 즉각적인 처치가 필요합니다.'};
if(t===1)return {code:'S1',title:'일주일째 이어진 통증',tag:'초기 평가',quote:'선생님, 한 일주일 전부터 계속 명치가 아파요.\n\n체한 줄 알았는데 이젠 좀 더 못 참겠어서 왔어요.',temp:'37.5°C',bp:'132/82',hr:'104',spo:'97%',pain:'3/10',rr:'18',note:'의식 명료 · 상복부 압통'};
if(b==='c'){let item=t===2?['조금씩 안정되는 중','이제 조금 살 것 같아요. 그래도 배는 아직 좀 불편하네요.','37.8°C','116/75','102','4/10']:t===3?['회복의 징후','선생님, 배가 아픈 게 조금씩 줄어드는 것 같아요.','37.7°C','117/76','92','3/10']:['퇴원을 준비하며','예전처럼 밥도 조금씩 먹을 수 있을 것 같아요.','37.2°C','120/78','84','1/10'];return {code:`S${t}-C`,title:item[0],tag:'회복 경로',quote:item[1],temp:item[2],bp:item[3],hr:item[4],spo:'98%',rr:'18',pain:item[5],note:'이전보다 활력징후와 자각 증상이 안정되고 있습니다. 지속적인 경과 관찰이 필요합니다.'};}
if(b==='b'){let item=t===2?['일시적인 안정','선생님, 어제보다는 조금 나은 것 같아요. 그래도 배는 아직 아파요.','38.0°C','120/76','105','4/10']:t===3?['조금 나아진 것 같아요','열도 좀 내려간 것 같고… 이 정도면 집에 가도 되나요?','37.8°C','112/72','98','3/10']:['다시 시작된 통증','선생님… 다시 배가 아파지기 시작했어요. 이번엔 정말 힘들어요.','38.5°C','102/65','116','6/10'];return {code:`S${t}-B`,title:item[0],tag:'증상 변화',quote:item[1],temp:item[2],bp:item[3],hr:item[4],spo:'96%',rr:'23',pain:item[5],note:'일부 증상이 완화되었지만 통증과 전신 불편감이 완전히 사라지지는 않았습니다.'};}
let item=t===2?['괜찮아질 줄 알았는데','어제보다 배가 더 아파요. 자꾸 춥고 떨리네요.','38.3°C','118/76','112','5/10','21']:t===3?['흐려지는 대답','선생님… 배가 너무 아파요. 지금이… 언제였죠? 질문에 대한 답이 자꾸 엇갈립니다.','39.2°C','96/62','126','7/10','26']:['말을 잇지 못하는 환자','환자는 질문에 느리게 반응합니다. 식은땀이 흐르고 호흡이 가빠집니다.','39.8°C','78/48','138','평가 어려움','30'];return {code:`S${t}-A`,title:item[0],tag:'상태 악화',quote:item[1],temp:item[2],bp:item[3],hr:item[4],spo:t===4?'92%':'96%',rr:item[6],pain:item[5],note:t===4?'심한 저혈압과 의식 변화가 관찰됩니다. 즉각적인 평가와 처치가 필요합니다.':'이전보다 활력징후와 통증이 악화되었습니다.'};}
function isConfused(){return !g.shock && g.turn>=3 && branch()==='a';}
function canSkinTest(){return isConfused() && g.turn===3 && !g.shock;}
function doRecord(){if(!isConfused()||!canAct(1,'history')||g.recordsChecked)return;gameplay.spend(1);UGClinicalReview.record(g,'R-01','과거 의무기록 확인',1);g.recordsChecked=true;log('R-01 · 과거 의무기록 확인','과거 항생제 투여 직후 전신 두드러기, 호흡곤란 및 저혈압으로 응급치료를 받은 기록이 있습니다. 당시 의무기록에 페니실린계 약물 과민반응 의심이 기재되어 있습니다.','neutral');render();}
function canAct(cost,type){if(g.ended)return false;if(g.shock)return type==='emergency'&&gameplay.can(cost);if(type==='emergency')return false;return gameplay.can(cost,type==='test'?1:0);}
function doHistory(id){if(!canAct(1,'history')||g.heard.has(id))return;if(isConfused()&&id!=='H-03')return;const h=history.find(x=>x.id===id);gameplay.spend(1);UGClinicalReview.record(g,id,h.title,1);g.heard.add(id);const answer=isConfused()?'보호자: “예전에 항생제를 맞고 두드러기가 심하게 나고 숨도 못 쉬어서 응급처치를 받은 적이 있어요. 정확히 어떤 약이었는지는 저도 모르겠어요. 예전 병원 기록을 확인해 보셔야 할 것 같아요.”':`환자: “${h.answer}”`;log(`${h.id} · ${h.title}`,`의료진: ${h.question}\n\n${answer}`,'neutral');render();}
function doStudy(id){if(!canAct(2,'test')||(id==='LAB-05'&&(!canSkinTest()||g.skinChecked)))return;gameplay.spend(2,1);UGClinicalReview.record(g,id,studies.find(x=>x.id===id).title,2);g.seen.add(id);let result='',b=branch(),t=g.turn;
if(id==='LAB-01'){let [w,n,e,p]=cbc[b][t-1];let aec=Math.round(w*e/100);result=`WBC ${nfmt(w)}/µL (참고 4,000~11,000)\n호중구 ${n}% (참고 40~70%) · 호산구 ${e}% (참고 1~4%)\n호산구 절대수 ${nfmt(aec)}/µL (참고 ≤500)\n혈소판 ${nfmt(p)}×10³/µL (참고 150~450)\n\n소견: 참고 범위를 벗어난 항목이 있습니다. 임상 증상과 함께 해석 바랍니다.`;}
if(id==='LAB-02')result=`CRP ${crp[b][t-1]} mg/L (참고치 < 5 mg/L)\n\n소견: 참고 범위보다 높은 수치입니다. 원인 평가는 다른 소견과 함께 진행해야 합니다.`;
if(id==='LAB-03')result=t<=2?'AST 41 U/L, ALT 38 U/L, 총빌리루빈 0.9 mg/dL\nCr 1.0 mg/dL, Na 136 mmol/L\n\n급성 간세포 손상을 강하게 시사하는 소견은 확인되지 않습니다.':`AST ${t===3?64:92} U/L, ALT ${t===3?49:66} U/L\nCr ${t===3?'1.3':'1.8'} mg/dL\n\n전신 상태 악화에 동반된 장기 기능 변화를 고려합니다.`;
if(id==='LAB-05'){g.skinChecked=true;result='전문적인 감독하에 시행한 표준화된 페니실린 피부시험에서 양성 반응이 확인되었습니다.\n\n소견: 투약 전 과거 반응 이력 및 추가 평가가 필요합니다.';}
if(id==='LAB-04')result='검체에서 검사 대상 기생충 충란은 관찰되지 않았습니다.\n\n한 번의 대변검사 음성이 모든 기생충 감염을 배제하는 것은 아닙니다.';
if(id==='I-01')result='장내 가스 분포에 특이 소견 없음.\n명확한 복강 내 유리공기 및 방사선 불투과성 이물질은 관찰되지 않음.\n\n판독: 단순 방사선 촬영에서 뚜렷한 급성 이상 소견 없음.';
if(id==='I-02'){g.seenUS=true;result='간 좌엽 인접 부위에서 경계가 불분명한 저에코성 병변이 관찰됩니다.\n주변으로 국소적인 액체 저류가 의심됩니다.\n\n판독: 국소 염증성 병변 또는 농양 가능성. 원인 확인을 위한 추가 영상검사 고려.';}
if(id==='I-03'){g.seenCT=true;result='위 후벽 인접 부위에서 약 4cm 길이의 선형 고음영 구조물이 관찰됩니다.\n해당 구조물은 위벽 바깥쪽으로 연장되어 있으며, 간 좌엽 인접 부위에 액체성 병변 및 주변 지방조직 염증성 변화가 동반됩니다.\n\n판독: 위벽을 관통하는 선형 이물질과 인접 농양 형성 의심. 외과적 평가 권고.';}
if(id==='I-04')result=t<=2?'위 점막의 국소적 발적과 부종이 관찰됩니다.\n뚜렷한 활동성 출혈 및 위강 내 이물질은 확인되지 않습니다.\n\n판독: 비특이적 점막 변화. 내시경에서 이물질 관찰되지 않음.': '환자 상태 악화로 인해 통상적인 진단 내시경보다 순환 안정화, 단면 영상검사 및 외과적 평가가 우선 고려됩니다.\n\n이번 검사로 명확한 원인 확인에 이르지 못했습니다.';
log(`${id} · ${studies.find(x=>x.id===id).title}`,result,'neutral');const report={title:studies.find(x=>x.id===id).title,patient:'CASE 001 · 60세 여성',sample:studies.find(x=>x.id===id).type==='image'?'영상·내시경 기록':id==='LAB-04'?'대변':id==='LAB-05'?'피부시험':'혈액',taken:g.turn,text:result};g.reportList.push(report);render();UGReports.open(report);}
function respondNow(patch){const prev=g.currentResponse&&g.currentResponse.turn===g.turn?g.currentResponse.patch:null;g.currentResponse={turn:g.turn,patch:prev?{...prev,...patch,quote:[prev.quote,patch.quote].filter(Boolean).join('\n\n')||undefined,note:[prev.note,patch.note].filter(Boolean).join('\n')}:patch};if(!g.currentResponse.patch.quote)delete g.currentResponse.patch.quote;}
function doTreatment(id){if(!canAct(2,'therapy'))return;if(id==='T-08'&&(!g.seenCT||g.sourceTurn))return;
gameplay.spend(2);UGClinicalReview.record(g,id,therapies.find(x=>x.id===id).title,2);if(id==='T-01'){
g.fluidTurn=g.turn;
const pulse=Number(basePatient().hr);
respondNow({title:"수액 후 재평가",tag:"처치 직후",quote:"“조금 덜 어지러운 것 같아요. 그래도 배는 여전히 아파요.”",hr:String(Math.max(85,pulse-4)),note:"순환 상태와 불편감의 일부 변화가 관찰됩니다. 원인 질환이 해결되었다는 뜻은 아닙니다."});
log('P-01 · 수액 투여 후','“선생님, 조금 편해지는 것 같아요. 기운이 덜 빠지네요. 그런데 배는 아직 아파요.”\n\n환자는 어지러움이 조금 줄었다고 말하지만 복통은 계속 호소합니다.','good');}
if(id==='T-02'){
respondNow({title:"항생제 투여 후 관찰",tag:"처치 직후",note:"항생제 투여가 시작됐습니다. 단기간에 원인 병변이 해결되거나 염증 수치가 정상화되는 것은 아닙니다."});
g.antibiotics.push('이미페넴');if(!g.abxTurn)g.abxTurn=g.turn;log('P-02 · 항생제 투여','정맥 투여가 시작되었습니다. 환자는 침대에 누워 경과를 관찰 중입니다. 증상 변화는 다음 상태 카드에서 확인하십시오.','good');}
if(id==='T-03'){
respondNow({title:"항생제 투여 후 관찰",tag:"처치 직후",note:"약물 투여 후 급격한 변화는 관찰되지 않습니다. 증상과 부작용을 계속 확인합니다."});
g.antibiotics.push('세프트리악손');log('P-02 · 항생제 투여','정맥 투여가 시작되었습니다. 현재로서는 증상의 뚜렷한 변화를 확인하기 어렵습니다. 이후 활력징후와 검사 결과를 재평가하십시오.','neutral');}
if(id==='T-04'){
respondNow({title:"항생제 투여 후 관찰",tag:"처치 직후",note:"투여 후 복통은 여전히 남아 있습니다. 향후 경과와 검사 결과가 필요합니다."});
g.antibiotics.push('반코마이신');log('P-02 · 항생제 투여','정맥 투여가 시작되었습니다. 환자는 여전히 상복부 통증과 불편감을 호소합니다. 경과 관찰이 필요합니다.','neutral');}
if(id==='T-05'){g.currentResponse=null;g.usedPen=true;g.shock=true;g.shockEpi=false;g.shockFluids=false;g.shockTurn=g.turn;g.ap=0;log('P-03 · 갑작스러운 변화','“서… 선생님… 숨이 잘 안 쉬어져요!”\n\n약물 투여 직후 전신 두드러기, 호흡곤란, 혈압 72/40 mmHg, 심박수 142회/분, SpO₂ 89%. 원인 판단과 응급 처치가 필요합니다. 현재 턴은 즉시 종료되며, 다음 턴의 행동 점수를 응급 처치에 사용해야 합니다.','alert');}
if(id==='T-08'){respondNow({title:'수술 직후 회복 관찰',tag:'수술 후',quote:'환자는 회복실에서 의료진의 관찰을 받고 있습니다. 현재로서는 통증이 완전히 사라지지 않았습니다.',note:'수술 후 활력징후와 복통을 재평가합니다. 안정적인 회복 여부는 이후 경과에서 확인합니다.'});g.sourceTurn=g.turn;log('P-06 · 외과적 수술','외과 회신: 영상에서 의심된 병변을 확인하고 감염원 통제에 필요한 처치를 시행했습니다. 회복실에서 활력징후와 복부 증상을 추적합니다. 직후 호전 여부는 확정하지 않습니다.\n\n상세 수술 소견은 진료 종료 후 최종 해설에서 확인할 수 있습니다.','good');}
render();}
function canEmergency(id){
  return canAct(2,'emergency') && !(id==='EPI'&&g.shockEpi) && !(id==='FLUID'&&g.shockFluids);
}
function emergency(id){if(!canEmergency(id))return;gameplay.spend(2);UGClinicalReview.record(g,id,({EPI:'에피네프린 근육주사',FLUID:'응급 정맥 수액',ANTI:'항히스타민제',STEROID:'스테로이드'})[id],2);if(id==='EPI'){g.shockEpi=true;log('응급 처치 · 에피네프린','에피네프린 근육주사가 시행되었습니다. 급성 호흡기·순환기 반응에 대한 초기 대응이 시작됩니다.','good');}if(id==='FLUID'){g.shockFluids=true;log('응급 처치 · 수액','정맥 수액이 투여되었습니다. 저혈압의 보조적 처치이며, 이것만으로 급성 전신 반응이 해결되지는 않습니다.','neutral');}if(id==='ANTI')log('응급 처치 · 항히스타민제','피부 증상에 일부 도움을 줄 수 있으나 급성 호흡기·순환기 문제의 1차 치료를 대신하지 못합니다.','alert');if(id==='STEROID')log('응급 처치 · 스테로이드','급성 저혈압과 호흡곤란에 대한 즉각적인 1차 치료를 대체하지 못합니다.','alert');if(g.shockEpi&&g.shockFluids){g.shock=false;g.shockResolved=true;g.penalty=1;
respondNow({title:"응급처치 후 안정화",tag:"응급처치 후",quote:"“하아… 조금은 숨을 쉴 수 있어요. 그런데 배는 여전히 아파요.”",temp:"37.9°C",bp:"106/68",hr:"112",spo:"96%",rr:"21",note:"호흡 및 순환 상태가 부분적으로 안정되고 있습니다. 초기 내원 원인에 대한 평가는 여전히 필요합니다."});
log('P-04 · 다시 돌아온 호흡','“하아… 선생님, 아까는 정말 숨이 안 쉬어졌어요.”\n\n환자의 호흡과 혈압이 점차 안정되고 있습니다. 다만 입원하게 된 최초 증상은 여전히 남아 있습니다.','good');}
render();gameplay.checkpointRun();}
function nextTurn(){if(g.ended)return;g.currentResponse=null;if(g.shock){if(g.turn===4){finish();return;}gameplay.advance();log('응급 처치가 우선입니다','새 턴이 시작됐습니다. 이 턴에서는 급성 호흡곤란·저혈압에 대한 처치가 필요합니다.','alert');render();return;}if(g.turn>=4){finish();return;}gameplay.advance();log(`${g.turn}턴 시작`,`현재 상태 카드 ${patient().code}를 공개했습니다. 환자에게 필요한 문진·검사·치료를 계속하십시오.`,'neutral');render();}
function finish(){gameplay.endActions();let kind='',title='',body='';if(g.shock||g.usedPen&&!g.shockResolved){kind='D';title='치료실의 마지막 경고';body='환자의 호흡과 혈압이 갑자기 나빠졌습니다. 응급 처치가 이어졌지만 끝내 상태를 회복하지 못했습니다.\n\n보호자는 진료실 문이 다시 열리기를 기다립니다. 의무기록은 그날 밤에서 멈춰 있습니다.';}else if(g.sourceTurn&&g.abxTurn){kind=g.sourceTurn<=2&&g.abxTurn<=2&&g.heard.has('H-03')&&g.seen.has('LAB-01')&&(g.seen.has('LAB-02')||g.seen.has('LAB-03'))?'A':'A2';title=kind==='A'?'잊지 못할 식사':'늦었지만 이어진 치료';body=kind==='A'?'환자는 적절한 초기 치료와 감염원 통제 이후 서서히 회복했습니다. 3주 뒤 외래에서 환자는 말합니다.\n\n“제가 먹었던 음식이 이렇게 중요한 줄은 몰랐어요.”':'원인 병변을 확인하고 치료를 이어갔지만, 초기 대응 또는 감염·장기기능에 대한 평가가 충분하지 않았습니다. 추가 확인과 경과 관찰을 이어갑니다.\n\n“조금만 더 늦었으면 어떻게 됐을까요?”';}else if(g.sourceTurn){kind='C';title='찾아냈지만 끝나지 않은 치료';body='검사와 처치가 시작됐지만 필요한 치료를 모두 마치지는 못했습니다.\n\n환자는 추가 치료와 관찰을 위해 입원합니다. 의료진은 앞으로의 경과를 조심스럽게 지켜봅니다.';}else if(g.abxTurn){kind='B';title='사라지지 않은 통증';body='치료 이후 한때 발열과 복통이 줄었습니다. 그러나 환자의 불편감은 완전히 사라지지 않았습니다.\n\n며칠 뒤 다시 찾아온 통증으로 환자는 병원에 돌아옵니다. 보호자는 처음과 똑같은 질문을 건넵니다.\n\n“이번에는 괜찮아질 수 있을까요?”';}else{kind='D';title='끝내 닿지 못한 진실';body='환자의 순환 상태는 점점 악화되어 집중치료가 필요해졌습니다. 끝내 환자는 다시 눈을 뜨지 못했습니다.\n\n가족은 아직 답을 찾지 못한 질문을 안고 병원을 나섭니다.';}
const rescued=kind==="A";window.UGSFX?.ending(rescued?"A":"B");
const earned = [
  ["allergy-history", "약물 병력 확인", g.heard.has('H-03')&&!g.usedPen],
  ["ct-evidence", "영상 단서 확보", g.seenCT],
  ["source-control", "수술 시행", g.sourceTurn],
  ["antibiotic-treatment", "항균 치료", g.abxTurn],
  ["early-source-control", "조기 처치", g.sourceTurn&&g.sourceTurn<=2],
  ["emergency-response", "응급 상황 대응", g.shockResolved]
].filter(([id, , achieved]) => achieved && (rescued || id === "emergency-response"));
const bonus = earned.map(([, label]) => label);
const endingId=kind==="D"&&(g.shock||g.usedPen&&!g.shockResolved)?"D-shock":kind;
const assessment=UGClinicalReview.assessCase001(g,endingId,gameplay.summary());
assessment.reasoningLinks=UGReasoningBoard.snapshot(g);
assessment.reasoningNotes=UGReasoningBoard.notes(g).map(({id,text,turn})=>({id,text,turn}));
gameplay.complete(endingId,{achievements:earned.map(([id])=>id),assessment});
const explanation='최종 해설: 약 4cm 선형 이물질은 섭취한 생선의 가시였으며, 위벽을 관통해 간 인접 부위에 농양을 형성했습니다. 초음파는 농양을, CT는 관통 이물질을 확인하는 주요 단서였습니다. 페니실린은 이번 가상 환자에게 중증 과민반응을 유발하도록 설정한 분기입니다. 실제 임상 경과와는 다를 수 있습니다.';
let el=document.getElementById('ending');el.classList.remove('hidden');
el.innerHTML='<div class="brand">CASE 001 · ENDING '+escapeHtml(kind==='A2'?'B':kind)+'</div><h2>'+escapeHtml(title)+'</h2><p style="white-space:pre-wrap">'+escapeHtml(body)+'</p>'+
(bonus.length?'<p><b>획득한 성취:</b> '+bonus.map(escapeHtml).join(' · ')+'</p>':'')+
(rescued?'<div class="separator"></div><p class="help">'+escapeHtml(explanation)+'</p>':'')+
'<button class="button primary" onclick="reset();window.scrollTo({top:0,behavior:\'smooth\'})">다시 플레이</button>';
const reviewPanel=UGClinicalReview.render(el,assessment);
el.insertBefore(reviewPanel,el.querySelector('button'));
log('ENDING '+(kind==='A2'?'B':kind)+' · '+title,body,'neutral');render();el.scrollIntoView({behavior:'smooth'});
}
function escapeHtml(str){return String(str).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));}
function makeAction(o,cost,desc,disabled,fn){let bt=document.createElement('button');bt.className='action';bt.disabled=disabled;bt.innerHTML=`<span><strong>${escapeHtml(o)}</strong><small>${escapeHtml(desc)}</small></span><span class="cost">${cost} AP</span>`;bt.onclick=fn;return bt;}
function renderActions(){const tabs=document.getElementById('tabs'),acts=document.getElementById('actions');tabs.innerHTML='';acts.innerHTML='';let avail=g.shock?['emergency']:['history','test','therapy'];let labels={history:'문진',test:'검사',therapy:'치료',emergency:'응급 처치'};if(!avail.includes(tab))tab=avail[0];for(const item of avail){const b=document.createElement('button');b.className='tab'+(tab===item?' active':'');b.textContent=labels[item];b.onclick=()=>{tab=item;renderActions();};tabs.appendChild(b);}
if(g.ended)return;if(tab==='history'){for(let h of history)acts.appendChild(makeAction(`${h.id} · ${h.title}`,1,isConfused()?(h.id==='H-03'?'보호자에게 약물 반응에 대해 질문':'환자 직접 문진이 어려운 상태'):h.question,!canAct(1,'history')||g.heard.has(h.id)||(isConfused()&&h.id!=='H-03'),()=>doHistory(h.id)));if(isConfused())acts.appendChild(makeAction('R-01 · 과거 의무기록 확인',1,'약물 투여 관련 과거 응급치료 기록 조회',!canAct(1,'history')||g.recordsChecked,doRecord));}

if(tab==='test')for(let s of studies){if(s.id==='LAB-05'&&!canSkinTest())continue;acts.appendChild(makeAction(`${s.id} · ${s.title}`,2,s.id==='LAB-05'?'안정 상태에서만 고려: 검사로 응급치료를 지연하지 마세요':'선택 즉시 이번 턴 검사 결과 공개',!canAct(2,'test')||(s.id==='LAB-05'&&g.skinChecked),()=>doStudy(s.id)));}
if(tab==='therapy')for(let s of therapies){if(s.id==='T-08'&&!g.seenCT)continue;acts.appendChild(makeAction(`${s.id} · ${s.title}`,2,s.id==='T-08'?'영상검사 결과에 따라 선택 가능한 처치':'투여·처치 후 반응 카드 공개',!canAct(2,'therapy')||(s.id==='T-08'&&!!g.sourceTurn),()=>doTreatment(s.id)));}
if(tab==='emergency')for(let s of [{id:'EPI',title:'에피네프린 근육주사'},{id:'FLUID',title:'정맥 수액'},{id:'ANTI',title:'항히스타민제'},{id:'STEROID',title:'스테로이드'}])acts.appendChild(makeAction(s.title,2,'응급 처치를 선택하십시오',!canEmergency(s.id),()=>emergency(s.id)));
if(g.shock){const p=document.createElement('p');p.className='help danger';p.textContent='현재 응급 상황입니다. 의학 참고서를 확인한 뒤 처치를 결정하세요. 필요한 AP가 없으면 다음 턴으로 넘어갈 수 있습니다.';acts.appendChild(p);}}
function renderBook(){let nav=document.getElementById('bookTabs'),body=document.getElementById('bookContent');nav.innerHTML='';for(let label of Object.keys(docs)){let b=document.createElement('button');b.className='tab'+(bookTab===label?' active':'');b.textContent=label;b.onclick=()=>{bookTab=label;renderBook();};nav.appendChild(b);}body.innerHTML=`<h3>${escapeHtml(docs[bookTab].title)}</h3>${docs[bookTab].body.split('\n\n').map(p=>`<p>${escapeHtml(p)}</p>`).join('')}`;}
function render(){renderReasoningBoard();UGReports.list(g.reportList);const p=patient();window.UGSFX?.observe(g.turn,p.hr,g.ended);document.getElementById('turnNo').textContent=`${g.turn} / 4`;document.getElementById('apNo').textContent=`${g.ap} AP`;document.getElementById('testsNo').textContent=`${g.testCount} / 2`;document.getElementById('stateNo').textContent=g.shock?'응급 상황':g.ended?'진료 종료':p.tag;document.getElementById('stateDesc').textContent=g.shock?'응급 처치 선택':g.ended?'후일담 확인':isConfused()?'환자 직접 문진 제한 · 보호자·기록 확인 가능':'문진 · 검사 · 치료';document.getElementById('stateCode').textContent=`${p.code} · ${g.turn}턴`;document.getElementById('stateTitle').textContent=p.title;document.getElementById('stateTag').textContent=p.tag;document.getElementById('stateTime').textContent='60세 여성 · 당뇨병 병력';document.getElementById('patientQuote').textContent=p.quote;document.getElementById('currentNote').textContent=p.note;document.getElementById('vitals').innerHTML=[['체온',p.temp],['혈압',p.bp],['심박수',p.hr+' bpm'],['호흡수',p.rr+'/min'],['SpO₂',p.spo],['통증 NRS',p.pain]].map(([l,v])=>`<div class="measure"><span>${l}</span><b>${v}</b></div>`).join('');document.getElementById('turnTrack').innerHTML=Array.from({length:4},(_,i)=>`<span class="dot ${i<g.turn?'on':''}"></span>`).join('');document.getElementById('apTrack').innerHTML=Array.from({length:4},(_,i)=>`<span class="dot ${i<g.ap?'on':''}"></span>`).join('');let tags=[];if(g.fluidTurn)tags.push('수액 투여');if(g.abxTurn)tags.push('항생제 투여');if(g.sourceTurn)tags.push('수술 시행');if(g.usedPen)tags.push('투약 후 급성 반응');if(g.shockResolved)tags.push('응급 안정화');if(g.recordsChecked)tags.push('과거 기록 확인');if(g.skinChecked)tags.push('알레르기 피부시험');if(!tags.length)tags.push('기록된 치료 없음');document.getElementById('flags').innerHTML=tags.map(s=>`<span class="tag ${s.includes('급성')?'red':''}">${escapeHtml(s)}</span>`).join('');let evid=[...g.heard,...g.seen];if(g.recordsChecked)evid.push('R-01');document.getElementById('evidence').innerHTML=evid.length?evid.map(s=>`<span class="tag">${escapeHtml(s)}</span>`).join(''):'<span class="help">아직 획득한 단서가 없습니다.</span>';document.getElementById('journal').innerHTML=g.events.slice(0,12).map(e=>`<div class="entry ${e.tone==='alert'?'alert':e.tone==='good'?'good':''}"><small>${e.turn}턴 · 진행 결과</small><strong>${escapeHtml(e.title)}</strong><p>${escapeHtml(e.txt)}</p></div>`).join('');document.getElementById('endTurn').textContent=g.turn===4?'진료 종료 · 후일담 →':'턴 종료 →';document.getElementById('endTurn').disabled=g.ended;renderActions();renderBook();}
document.getElementById('chooseCase001').onclick=()=>{document.getElementById('worldScreen').classList.add('hidden');reset();};
function showAllCases(){document.getElementById('worldScreen').classList.remove('hidden');document.getElementById('introScreen').classList.add('hidden');document.body.classList.add('intro-open');document.getElementById('caseSelection').scrollIntoView({block:'start'});}
document.getElementById('homeCases').onclick=showAllCases;
document.getElementById('introToCases').onclick=showAllCases;
if(new URLSearchParams(location.search).has('case1')){document.getElementById('worldScreen').classList.add('hidden');}
document.getElementById('startCase').onclick=()=>{window.UGSFX?.begin();document.getElementById('introScreen').classList.add('hidden');document.body.classList.remove('intro-open');window.scrollTo(0,0);};
document.getElementById('endTurn').onclick=nextTurn;document.getElementById('reset').onclick=reset;reset();
if(new URLSearchParams(location.search).has('cases'))showAllCases();

gameplay.connect({
  useState: state => { g = state; },
  render,
  renderBook,
  getView: () => ({ tab, bookTab }),
  setView: view => { tab = view.tab; bookTab = view.bookTab; },
  getAchievements: () => g.shockResolved ? ["emergency-response"] : []
});
