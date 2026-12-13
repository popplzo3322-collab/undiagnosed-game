/* Interactive rules and presentation for CASE 016. */
"use strict";

const gameplay = UGGame.openCase("case-016");

const BOOK=Object.fromEntries(Object.entries(window.caseReference).map(([label,e])=>[label,e.title+"\n\n"+e.body]));

const $=id=>document.getElementById(id),esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
let g,tab="history",bookTab="활력징후",vi=0,vt=0,playing=false,timer=null,videoOpened=false,oldOverflow="",previousFocus=null,journalCount=0;
function reset(){closeVideo();vi=0;vt=0;UGUI.prepareCase();g=gameplay.reset({used:0,h:new Set(),x:new Set(),t:{},labs:[],logs:[],viewed:new Set(),channel:false,ended:false,submitted:false,outcome:null,latest:"",harm:false});tab="history";bookTab="활력징후";for(const k of ["ending","diagnosisForm","final"])$(k).classList.add("hidden");$("intro").classList.remove("hidden");document.body.classList.add("case-intro-open");$("intro").scrollTop=0;for(const k of ["guess","plan","memo"])$(k).value="";$("submit").disabled=false;log("초진","손떨림과 감각 이상을 호소합니다. 활력징후는 안정적입니다.");render();}
function log(title,body,tone=""){window.UGSFX?.log(title,body,tone);g.logs.unshift({title,body,tone,turn:g.turn});}
function can(cost,test=false){return gameplay.can(cost,test?1:0);}
function spend(cost,test=false,action){return gameplay.spend(cost,test?1:0,action);}
function done(key){return g.labs.some(r=>r.key===key&&r.status==="done")}
function historyVisible(i){return !!H[i]&&(i!==9||g.viewed.has(5))}
function history(i){const h=H[i],cost=h?.cost??1;if(!h||!historyVisible(i)||!can(cost)||g.h.has(i))return;spend(cost, false, { id: "H-"+(i+1), label: h.title });g.h.add(i);g.latest="의료진: "+h.q+"\n"+(i===10?"배우자":"김태성")+": "+h.a;log("문진 · "+h.title,g.latest);render();}
function unlockChannel(){if(!g.h.has(2)||g.channel||!can(1))return;spend(1, false, { id: "R-channel", label: "영상 채널 열람" });g.channel=true;log("영상 채널 열람","환자의 동의를 얻어 공개 영상 기록을 열람합니다.");render();openVideo();}
function markViewed(){if(!g.channel||g.viewed.has(vi))return;g.viewed.add(vi);gameplay.recordAction({id:"V-"+vi,label:V[vi].title+" 확인"});
gameplay.recordEvidence(V[vi].title,V[vi].scenes.at(-1)[1],"영상 기록");if(vi===5)log("영상 기록 · 식사 장면","과거 영상의 식사 및 보관 식품에 대한 추가 문진이 가능합니다.");renderActions();renderEvidence();gameplay.checkpointRun();}
function pauseVideo(){playing=false;if(timer!==null){clearInterval(timer);timer=null;}if($("videoPlay"))$("videoPlay").textContent="▶ 재생";}
function closeVideo(){pauseVideo();if(!videoOpened)return;videoOpened=false;$("videoModal").classList.add("hidden");document.body.style.overflow=oldOverflow;previousFocus?.focus?.({preventScroll:true});}
function openVideo(){if(!g.channel)return;UGReports.close();if(!videoOpened){videoOpened=true;oldOverflow=document.body.style.overflow;previousFocus=document.activeElement;document.body.style.overflow="hidden";$("videoModal").classList.remove("hidden");selectVideo(vi);$("videoClose").focus?.();}}
function selectVideo(i){if(!g.channel||!V[i])return;pauseVideo();vi=i;vt=0;const v=V[i];$("videoTitle").textContent=v.title;$("videoMeta").textContent=v.date+" · 조회수 "+v.views+"회";$("videoComments").innerHTML=v.comments.map(c=>'<div class="comment">'+esc(c)+'</div>').join("");$("videoList").innerHTML="";V.forEach((x,j)=>{const b=document.createElement("button");b.type="button";b.className="video-item"+(i===j?" active":"");b.textContent="▶ "+x.title+" · "+x.date;b.onclick=()=>selectVideo(j);$("videoList").appendChild(b);});$("videoSeek").max=String(v.duration);paintVideo();}
function seekVideo(t){const second=Math.floor(vt);vt=Math.max(0,Math.min(V[vi].duration,Number(t)||0));if(vt>=V[vi].duration)pauseVideo();paintVideo();if(vt>=V[vi].scenes.at(-1)[0])markViewed();if(Math.floor(vt)!==second)gameplay.checkpointRun();}
function toggleVideo(){if(!videoOpened)return;if(playing){pauseVideo();return;}if(vt>=V[vi].duration)vt=0;playing=true;$("videoPlay").textContent="Ⅱ 정지";timer=setInterval(()=>seekVideo(vt+0.2),200);}
function paintVideo(){const v=V[vi],t=vt,scene=v.scenes.filter(a=>a[0]<=t).at(-1)||v.scenes[0];$("videoCaption").textContent=scene[1];$("videoSeek").value=String(t);$("videoTime").textContent=Math.floor(t)+"초 / "+v.duration+"초";$("videoStage").innerHTML=illustrate(v.kind,t);}
function illustrate(kind,t){
 const shake=kind==="rod"&&t>=6&&t<13||kind==="knot"&&t>=7?Math.sin(t*19)*3:0;
 const walk=kind==="collision"?Math.min(t/7,1)*78:kind==="gait"?Math.min(t/14,1)*70:0;
 const tilt=kind==="gait"?Math.sin(t*3)*8:kind==="collision"&&t>=7&&t<9?-12:0;
 const x=144+walk,y=kind==="food"?-8:0;
 const person=(px,py,rot=0)=>'<g transform="translate('+px+' '+py+') rotate('+rot+' 0 48)"><path d="M-21 79 L-28 120 L-16 151 L-3 151 L0 116 L15 151 L29 151 L19 79" fill="#314757"/><path d="M-27 31 Q0 20 28 31 L29 91 H-27Z" fill="#bf7448"/><path d="M-18 39 L-24 80 M18 38 L34 59" stroke="#bf7448" stroke-width="13" stroke-linecap="round"/><circle cx="0" cy="10" r="19" fill="#d6a984"/><path d="M-21 4 Q-22 -17 0 -17 Q19 -17 22 2 H-22 M-6 2 H32" stroke="#243c54" stroke-width="6" fill="#243c54"/><circle cx="7" cy="9" r="1.6" fill="#282323"/><path d="M8 19 h7" stroke="#744d39" stroke-width="1.5"/><circle cx="34" cy="59" r="6" fill="#d6a984"/></g>';
 let extra="";
 if(kind==="rod"){const r=t<13?0:Math.min((t-13)*38,145);extra='<g transform="translate('+(178+shake+r*1.12)+' '+(108+r)+') rotate('+(t<13?shake:Math.min((t-13)*18,95))+')"><path d="M-17 19 L78 -89" stroke="#202a30" stroke-width="4"/><path d="M78 -89 Q89 -105 90 -113" stroke="#364957" stroke-width="2" fill="none"/><circle cx="-2" cy="1" r="7" stroke="#d8dfde" stroke-width="3" fill="#334d56"/></g>';if(t>=15)extra+='<ellipse cx="340" cy="179" rx="'+(8+Math.sin(t*4)*4)+'" ry="4" fill="none" stroke="#d7e8e8" stroke-width="2"/>';}
 if(kind==="collision")extra='<rect x="235" y="156" width="48" height="36" rx="4" fill="#d4b65e" stroke="#483d23"/><path d="M243 156 v-9 h30 v9" fill="none" stroke="#483d23" stroke-width="3"/>';
 if(kind==="hear")extra=person(310,48,-3)+'<path d="M280 65 q-18 12 0 24 M273 59 q-27 18 0 35" stroke="#e4e9ee" stroke-width="2" fill="none"/>';
 if(kind==="knot"||kind==="food"&&t>=7&&t<13){const dx=kind==="knot"?shake:Math.sin(t*3);return '<svg viewBox="0 0 400 225" role="img" aria-label="손으로 낚싯줄을 묶는 장면"><rect width="400" height="225" fill="#59798a"/><rect y="42" width="400" height="183" fill="#66757a"/><path d="M0 127 L110 78 Q147 70 174 105 L190 125 Q185 143 172 135 L154 122 L117 146 L0 182" fill="#d6a984"/><path transform="translate('+dx+' 0)" d="M400 116 L287 76 Q248 67 226 99 L206 122 Q209 141 222 134 L243 116 L281 144 L400 175" fill="#d6a984"/><path d="M171 120 Q200 '+(105+dx*3)+' 220 124 Q240 145 193 150 Q168 145 198 130 L270 47" stroke="#f8e4a6" stroke-width="2.5" fill="none"/><path d="M207 150 q15 8 4 18 q-12 4 -12 -10" stroke="#202a30" stroke-width="3" fill="none"/><text x="12" y="23" font-size="11" fill="#fff">TIDE · 재현 영상</text></svg>';}
 if(kind==="food")extra='<rect x="207" y="127" width="171" height="63" rx="5" fill="#a48c70"/><ellipse cx="275" cy="153" rx="51" ry="18" fill="#768b96"/><path d="M321 153 l29 -19 v38Z" fill="#768b96"/><circle cx="238" cy="150" r="3" fill="#16222b"/><path d="M242 158 h54" stroke="#d9e5e7" stroke-width="3"/><rect x="311" y="170" width="49" height="13" rx="3" fill="#d57878"/>';
 const deck=kind==="rod"?'<path d="M0 130 H265 L290 225 H0Z" fill="#82949b"/><path d="M0 135 H267 M20 105 V150 M263 105 V150 M0 105 H263" stroke="#c8d7d9" stroke-width="4" fill="none"/><path d="M265 130 L290 225" stroke="#e0e8e8" stroke-width="3"/>':kind==="gait"?'<rect y="130" width="400" height="95" fill="#8c9390"/><path d="M0 140 H400 M0 184 H400" stroke="#b8beba" stroke-width="3"/>':'<path d="M0 130 H400 L400 225 H0Z" fill="#82949b"/><path d="M0 135 H400 M20 105 V150 M380 105 V150 M0 105 H400" stroke="#c8d7d9" stroke-width="4" fill="none"/>';
 return '<svg viewBox="0 0 400 225" role="img" aria-label="김선장의 가상 낚시 영상"><rect width="400" height="225" fill="#94b9ce"/><rect y="68" width="400" height="98" fill="#3e7189"/><path d="M0 86 Q25 81 50 86 T100 86 T150 86 T200 86 T250 86 T300 86 T350 86 T400 86 M0 102 Q25 97 50 102 T100 102 T150 102 T200 102 T250 102 T300 102 T350 102 T400 102" stroke="#a7cbd5" fill="none"/>'+deck+person(x,48+y,tilt)+extra+'<text x="12" y="23" fill="#fff" font-size="11">TIDE · 재현 영상</text><text x="388" y="23" text-anchor="end" fill="#fff" font-size="11">'+Math.floor(t)+' s</text></svg>';
}
const row=(a,b,c,d="")=>[a,String(b),c,d];
function waveform(){return '<figure style="background:#fff;color:#203647"><svg viewBox="0 0 500 150" role="img" aria-label="교육용 운동신경 반응 모식 파형"><defs><pattern id="grid016" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M20 0H0V20" fill="none" stroke="#dce6eb"/></pattern></defs><rect width="500" height="150" fill="url(#grid016)"/><path d="M12 80 H62 L65 28 L69 111 L73 80 H150 Q166 78 178 48 Q194 4 216 37 Q230 60 246 104 Q263 127 287 97 Q302 80 330 80 H488" stroke="#285e68" fill="none" stroke-width="2.4"/><text x="12" y="18" font-size="11">Motor response · 모식도</text><text x="12" y="138" font-size="10">자극 및 복합근육활동전위 (실측 파형 아님)</text></svg></figure>';}
function visualField(){return '<figure style="background:#fff;color:#203647"><svg viewBox="0 0 500 220" role="img" aria-label="양안 동심성 시야 협착 모식도"><rect width="500" height="220" fill="#f3f6f7"/>'+[125,375].map((x,i)=>'<g transform="translate('+x+' 107)"><circle r="83" fill="#9cabb1"/><circle r="57" fill="#c3cbcf"/><circle r="28" fill="#fff" stroke="#566d76"/><path d="M-83 0H83 M0 -83V83" stroke="#536670" stroke-width=".7"/><circle r="4" fill="#283944"/><text x="0" y="105" text-anchor="middle" font-size="12">'+(i?"우안":"좌안")+'</text></g>').join("")+'</svg><figcaption>동심성 주변 시야 저하를 단순화한 가상 모식도. 실제 시야검사 출력 아님.</figcaption></figure>';}
function valueHg(){if(g.turn===4)return g.t.stop&&g.t.stop<=2?28:g.t.stop===3?32:128;return g.turn===3?g.t.stop?92:98:96;}
function data(k){
if(k==="neuro")return {rows:[row("근력","양측 상·하지 5/5","정상"),row("손떨림","동작 시 뚜렷","안정 시보다 동작 시 증가"),row("Finger-to-nose","양측 측정이상","협응 평가"),row("빠른 교대운동","서투르고 불규칙","협응 평가"),row("Tandem gait","일직선 보행 어려움","보행 평가"),row("심부건반사","경도 항진","임상 소견과 함께"),row("감각","손발 및 입 주변 감각 저하","분포 확인"),row("대면 시야","양측 주변 시야 감소 의심","정밀검사 고려")],note:"근력 저하보다는 운동 협응 및 감각 이상이 두드러집니다. 신경학적 위치를 종합 평가합니다."};
if(k==="basic")return {rows:[row("WBC","6,800 /μL","4,000–10,000"),row("Hb","14.8 g/dL","13–17"),row("Platelet","248,000 /μL","150,000–400,000"),row("AST","26 U/L","≤40"),row("ALT","29 U/L","≤40"),row("Creatinine","0.92 mg/dL","0.7–1.3"),row("Na","140 mmol/L","135–145"),row("K","4.2 mmol/L","3.5–5.1")],note:"증상을 설명할 뚜렷한 혈구·간·신장·전해질 이상 없음."};
if(k==="a1c")return {rows:[row("HbA1c","5.3%","<5.7%")]};
if(k==="tsh")return {rows:[row("TSH","2.1 mIU/L","0.4–4.0"),row("Free T4","1.2 ng/dL","0.8–1.8")]};
if(k==="b12")return {rows:[row("Vitamin B12","482 pg/mL","200–900")]};
if(k==="mri")return {rows:[row("Brain MRI","증상을 설명할 뚜렷한 구조적 병변 없음","급성 경색·종괴 없음")],note:"정상에 가까운 MRI만으로 중추성 독성·기능성 장애를 배제할 수 없습니다."};
if(k==="field")return {rows:[row("시야검사","양안 동심성 주변 시야 협착","안과 평가 필요")],figure:visualField(),figureLabel:"시야검사 모식도"};
if(k==="hearing")return {rows:[row("순음청력","양측 경도 저하","소음 노출 등 감별"),row("어음 분별","양측 저하","청각경로 평가")],note:"청각 이상은 노출 이력과 다른 신경학적 소견을 종합합니다."};
if(k==="ncs")return {rows:[row("정중신경 운동전도","56 m/s","검사실 정상 범위"),row("척골신경 운동전도","58 m/s","검사실 정상 범위"),row("경골신경 운동전도","46 m/s","검사실 정상 범위"),row("비복신경 감각전도","48 m/s","검사실 정상 범위"),row("CMAP / SNAP","정상 진폭","검사 조건에 따른 참고치"),row("침근전도 자발전위","섬유자발전위·양성예파 없음","정상"),row("운동단위전위·동원","특이 이상 없음","정상")],figure:waveform(),figureLabel:"NCS 파형 모식도",note:"검사한 신경과 근육에서 뚜렷한 대섬유 말초신경병증 또는 근병증 소견 없음. 모든 말초질환을 배제하거나 중추질환을 확진하는 검사는 아닙니다."};
if(k==="blood"||k==="follow"){const hg=valueHg();return {rows:[row("전혈 총수은",hg+" μg/L","검사실 참고 <10","HIGH"),row("전혈 메틸수은",Math.round(hg*.92)+" μg/L","총수은과 화학종 함께 해석"),row("전혈 납","1.8 μg/dL","노출력과 함께 해석")],note:k==="follow"?"이전 검체와 비교합니다. 혈중 농도 감소와 신경학적 회복은 일치하지 않을 수 있습니다.":"전혈 수은 및 화학종은 식이 유기수은 노출 평가에 유용합니다. 농도만으로 증상의 원인·예후를 확정하지 않습니다."};}
if(k==="urine")return {rows:[row("24시간 요중 수은","4.2 μg/day","검사실 참고 <10"),row("요중 무기비소 및 대사체","참고범위 이내","검체 및 식이 고려")],note:"요중 수은은 주로 무기·원소 수은 노출 평가에 유용합니다. 낮은 요중 수은만으로 메틸수은 노출을 배제하지 않습니다."};
return {rows:[]};}
function testVisible(x){return x.key!=="follow"||g.turn===4&&done("blood")&&g.labs.some(r=>r.key==="blood"&&r.taken<=3);}
function study(i){const x=X[i],cost=x?.cost??2;if(!x||!testVisible(x)||g.x.has(i)||!can(cost,true))return;spend(cost,true, { id: "LAB-"+(i+1), label: x.title });g.x.add(i);const d=data(x.key),r={key:x.key,title:x.title,patient:"김태성 · 42세 남성",sample:x.key==="blood"||x.key==="follow"?"전혈":x.key==="urine"?"24시간 소변":"진찰·검사",time:TIMES[g.turn-1],taken:g.turn,status:x.delay?"pending":"done",ready:g.turn+x.delay,...(x.delay?{note:"검사 결과 대기 중입니다.",answer:d}:d)};g.labs.push(r);log("검사 · "+x.title,r.status==="done"?"결과가 등록되었습니다.":"검체 및 검사 시점을 기록했습니다. 결과 대기.");render();openReport(g.labs.length-1);}
function release(force=false){return UGCore.releaseReports(g.labs,g.turn,{force,onRelease:r=>log("결과 회신 · "+r.title,"보관함에서 검사 결과를 확인할 수 있습니다.")});}
function openReport(i){const r=g.labs[i];if(r){const {answer,...v}=r;UGReports.open(v);}}
function treatmentVisible(t){if(t.key==="dmsa")return !!g.t.toxic&&done("blood");return true;}
function treat(i){const t=T[i];if(!t||!treatmentVisible(t)||g.t[t.key]||!can(t.cost))return;spend(t.cost, false, { id: "TX-"+(i+1), label: t.title });g.t[t.key]=g.turn;const msgs={stop:"의심 고수은 식품의 섭취를 중단하고 영양 상담을 진행합니다. 모든 생선을 일률적으로 금지하지 않고 안전한 식단과 노출원 평가를 안내합니다.",toxic:"임상독성학 전문의가 노출력, 수은 화학종, 신경학적 상태 및 치료 위험을 종합 평가합니다. 킬레이트 여부는 개별 결정하며, 기존 신경손상 회복을 보장하지 않습니다.",rehab:"낙상 예방 및 단독 조업·운전 제한을 안내합니다. 신경과·재활·안과·청각 평가와 기능 중심 추적 계획을 마련합니다.",dmsa:"Succimer(DMSA)의 기대 이득과 부작용을 전문가와 평가합니다. 만성 식이 메틸수은 노출에서 일률적 투여 근거가 부족해 이 사례에서는 노출 차단과 추적을 우선하기로 합니다.",bal:"게임의 잘못된 처치 선택입니다. Dimercaprol(BAL)은 유기수은 중독에서 뇌로의 재분포 위험이 있어 피해야 합니다. 이 가상 경로에서 신경학적 악화가 발생합니다.",dialysis:"수은 농도만을 근거로 한 투석은 적절하지 않습니다. 신대체요법의 표준 적응증을 평가하며 시행하지 않습니다.",levo:"Levodopa 치료는 파킨슨병 진단 및 적응증 평가 후 고려합니다. 이번 환자의 증상을 설명할 근거가 부족해 투여 보류.",vit:"비타민 B12 결핍 근거를 평가합니다. 보충만으로 신경학적 증상이 해결되지는 않습니다.",motion:"증상 완화만으로 원인을 치료할 수 없습니다. 졸림 및 활동 안전성을 고려해 약제 사용을 평가합니다.",observe:"추가 노출원 조사가 없으면 노출이 지속될 수 있습니다."};if(t.key==="bal")g.harm=true;log("처치 · "+t.title,msgs[t.key],t.key==="bal"?"alert":"");render();}
function next(){if(g.ended)return;closeVideo();UGReports.close();if(g.turn===4){release(true);gameplay.endActions();$("ending").classList.remove("hidden");$("diagnosisForm").classList.remove("hidden");$("endingTitle").textContent="최종 소견";$("endingBody").textContent="진단과 장기 관리 방침을 제출하세요. 획득한 영상 및 검사 기록을 다시 확인할 수 있습니다.";render();$("ending").scrollIntoView?.({block:"start",behavior:"smooth"});return;}gameplay.advance();g.latest="";release();if(g.turn===4)log("추적 내원",g.t.stop&&g.t.stop<=3?"식단 조정 이후 시간이 경과했습니다. 일부 증상은 남아 있어 추적 평가가 필요합니다.":"이전 식습관이 이어졌습니다. 균형 및 감각 문제가 더 불편해졌습니다.");render();}
function submitFinal(){if(!g.ended||g.submitted)return;const d=$("guess").value,p=$("plan").value;if(!d||!p){alert("진단과 관리 방침을 선택해 주세요.");return;}g.submitted=true;$("submit").disabled=true;const correct=d==="mercury"&&p==="follow",proof=g.h.has(9)&&g.channel&&done("neuro")&&done("ncs")&&done("blood"),early=g.t.stop&&g.t.stop<=2,managed=g.t.toxic&&g.t.toxic<=3&&g.t.rehab&&g.t.rehab<=3&&done("follow");let out,title,body;
if(g.harm){out="F";title="잘못된 치료";body="가상의 부적절한 치료 경로에서 신경학적 상태가 악화되었습니다. 전문적인 재평가와 치료가 필요합니다. 모든 중금속 중독에 같은 약제가 적합한 것은 아닙니다.";}
else if(correct&&proof&&early&&managed){out="A";title="다시 만난 바다";body="치료를 시작한 지 6개월. 혈중 수은 농도는 낮아졌고, 재활로 일상생활 능력도 개선되었습니다. 하지만 손끝의 저림과 주변 시야 저하는 일부 남았습니다. 의료진과 상의한 안전한 범위에서 활동을 재개한 김태성 씨가 오랜만에 영상을 올립니다.\n\n[TIDE · 구독자 여러분, 다시 바다에 나왔습니다.]\n“그동안 걱정해 주셔서 감사합니다. 예전처럼 낚시할 수 있을지는 아직 모르겠습니다.”\n“그래도 바다는 여전히 좋네요.”\n\n채널 소개글이 바뀌었습니다.\n바다가 내어주는 양식에 감사하며 살아갑니다. 이제는 제 건강도 함께 챙기면서 오래도록 바다를 만나고 싶습니다.";}
else if(correct&&g.t.stop&&g.t.stop>=3){out="B";title="놓쳐버린 시간";body="노출원은 뒤늦게 차단되었지만 신경학적 증상이 남았습니다. 장기 추적과 재활을 이어갑니다.";}
else if(d==="mercury"){out="C";title="원인을 찾았습니다";body="원인을 의심했지만 진단 근거 또는 치료·추적 계획이 충분하지 않았습니다. 추가 전문진료가 필요하며 회복 정도는 아직 판단하기 어렵습니다.";}
else{out="D";title="마지막 낚시";body="정확한 원인이 해결되지 않아 증상이 지속됩니다. 김태성 씨는 한동안 촬영을 중단하고 추가 진료를 받기로 합니다.";}
g.outcome=out;$("endingTitle").textContent="ENDING "+out+" · "+title;$("endingBody").textContent=body;$("diagnosisForm").classList.add("hidden");$("final").textContent=out==="A"?"최종 진단: 만성 메틸수은 중독\n장기간 편중된 대형 어류 섭취와 신경학적 소견, 전혈 수은 및 화학종 분석이 진단을 뒷받침합니다. 정상에 가까운 NCS·EMG는 검사한 말초신경·근육의 이상 가능성을 낮춥니다. 요중 수은은 유기수은 평가에 제한적입니다. 노출 차단과 전문 치료, 안전관리 및 재활을 통해 추가 손상을 줄이는 것이 중요하며 완전한 신경학적 회복을 보장할 수 없습니다. 역사적 미나마타병과 동일한 공해 사건이 아니라 현대 식이 노출을 각색한 가상 증례입니다.":"";
$("final").classList.toggle("hidden",out!=="A");gameplay.complete(out);window.UGSFX?.ending(out);}
const actionButton = UGUI.actionButton;
function renderActions(){const nav=$("tabs"),a=$("actions");nav.innerHTML="";a.innerHTML="";const meter=document.createElement("span");meter.className="case-action-meter";meter.textContent=g.turn+"턴 · "+g.ap+" AP · 검사 "+g.count+"/2";nav.appendChild(meter);
for(const [k,l] of [["history","문진"],["records","영상·기록"],["test","검사"],["therapy","처치"]]){const b=document.createElement("button");b.textContent=l;b.className=tab===k?"active":"";b.setAttribute("aria-pressed",String(tab===k));b.onclick=()=>{tab=k;renderActions();};nav.appendChild(b);}
$("latestDialogue").textContent=g.latest;$("latestDialogue").classList.toggle("hidden",!g.latest||tab!=="history"||g.ended);if(g.ended)return;
if(tab==="history")H.forEach((h,i)=>{if(historyVisible(i))a.appendChild(actionButton(h.title,h.q,h.cost??1,!can(h.cost??1)||g.h.has(i),()=>history(i)));});
if(tab==="records"){if(g.channel)a.appendChild(actionButton("영상 채널 다시 열기","영상 및 댓글 반복 열람",0,false,openVideo));else if(g.h.has(2))a.appendChild(actionButton("환자의 영상 채널 열람","환자의 동의 하에 공개 영상 및 댓글 조사",1,!can(1),unlockChannel));else a.textContent="추가 문진을 통해 열람할 기록을 확보하세요.";}
if(tab==="test")X.forEach((x,i)=>{if(testVisible(x))a.appendChild(actionButton(x.title,x.desc,x.cost??2,!can(x.cost??2,true)||g.x.has(i),()=>study(i)));});
if(tab==="therapy")T.forEach((t,i)=>{if(treatmentVisible(t))a.appendChild(actionButton(t.title,t.desc,t.cost,!can(t.cost)||!!g.t[t.key],()=>treat(i)));});}
function renderBook(){UGUI.referenceBook($("books"), $("book"), BOOK, bookTab, key => {bookTab=key;renderBook();});}
function renderEvidence(){const ev=[...g.h].map(i=>H[i].title).concat(g.channel?["공개 영상 채널"]:[],[...g.viewed].map(i=>"영상 · "+V[i].date),g.labs.filter(r=>r.status==="done").map(r=>r.title));$("evidence").innerHTML=(ev.length?ev:["아직 획득한 정보가 없습니다."]).map(v=>"<span>"+esc(v)+"</span>").join("");}
function renderJournal(count = g.logs.length) {
  journalCount = Math.max(0, Math.min(g.logs.length, count));
  $("journal").innerHTML=g.logs.slice(g.logs.length - journalCount).map(v=>'<div class="entry '+(v.tone==="alert"?"alert":"")+'"><small>'+v.turn+'턴 · '+TIMES[v.turn-1]+'</small><strong>'+esc(v.title)+'</strong><p>'+esc(v.body)+'</p></div>').join("");
}
function render(){const state=g.harm?"신경학적 악화":g.turn===4?(g.t.stop&&g.t.stop<=3?"추적 진료 · 증상 일부 지속":"추적 진료 · 기능 저하"):"신경학적 평가";
$("turn").textContent=g.turn+" / 4 · "+TIMES[g.turn-1];$("ap").textContent=g.ap+" AP";$("count").textContent=g.count+" / 2";for(const [id,n] of [["turnTrack",g.turn],["apTrack",g.ap]])$(id).innerHTML=Array.from({length:4},(_,i)=>'<span class="dot '+(i<n?"on":"")+'"></span>').join("");$("status").textContent=g.ended?"진료 종료":state;$("stateDesc").textContent="외래 · 추적 관리";$("statecode").textContent="S"+g.turn+" · "+TIMES[g.turn-1];$("statetitle").textContent=state;$("speech").textContent=g.harm?"손떨림과 균형 장애가 악화되었습니다.":g.turn===4?(g.t.stop&&g.t.stop<=3?"손끝은 아직 저리지만 일상에서 조금씩 나아지고 있어요.":"집에서도 자꾸 넘어질 뻔해요. 촬영을 계속하기 어려워요."):"손이 뜻대로 안 움직이고 손끝이 저려요. 요즘 좀 피곤한가 봐요.";$("statehint").textContent="활력징후는 안정적입니다. 급성 사망 카운트다운 대신 장기 기능 변화와 노출 이력을 평가합니다.";window.UGSFX?.observe(g.turn,76,g.ended);
$("vitals").innerHTML=[["체온","36.6°C"],["혈압","128/82 mmHg"],["심박수","76 bpm"],["호흡수","16/min"],["SpO₂","99%"],["GCS","15/15"]].map(v=>'<div><small>'+v[0]+'</small><b>'+v[1]+'</b></div>').join("");
const tr=Object.keys(g.t).map(k=>T.find(t=>t.key===k).title);$("flags").innerHTML=(tr.length?tr:["기록된 처치 없음"]).map(v=>"<span>"+esc(v)+"</span>").join("");renderJournal();renderEvidence();const box=$("reports");box.innerHTML="";for(let i=0;i<g.labs.length;i++){const r=g.labs[i],b=document.createElement("button");b.type="button";b.textContent=(r.status==="pending"?"검사 대기 · ":"")+r.title+" · "+r.taken+"턴";b.onclick=()=>openReport(i);box.appendChild(b);}if(!g.labs.length)box.textContent="아직 검사하거나 열람한 기록이 없습니다.";$("reopenChannel").classList.toggle("hidden",!g.channel);$("next").textContent=g.turn===4?"진료 종료 · 최종 소견 →":"다음 턴 · "+TIMES[g.turn]+" →";$("next").disabled=g.ended;renderActions();renderBook();}
$("videoClose").onclick=closeVideo;$("videoPlay").onclick=toggleVideo;$("videoBack").onclick=()=>seekVideo(vt-5);$("videoForward").onclick=()=>seekVideo(vt+5);$("videoSeek").oninput=()=>seekVideo($("videoSeek").value);$("reopenChannel").onclick=openVideo;document.addEventListener("keydown",e=>{if(videoOpened&&e.key==="Escape"){e.preventDefault();closeVideo();}});
$("start").onclick=()=>{window.UGSFX?.begin();$("intro").classList.add("hidden");document.body.classList.remove("case-intro-open");window.scrollTo(0,0)};
$("reset").onclick=reset;$("replay").onclick=reset;$("next").onclick=next;$("submit").onclick=submitFinal;
reset();

gameplay.connect({
  openReasoningReport: openReport,
  useState: state => { g = state; },
  render,
  renderBook,
  getView: () => ({ tab, bookTab, vi, vt, videoOpened, journalCount }),
  setView: view => { tab = view.tab; bookTab = view.bookTab; },
  restoreExtra(view) {
    if (Number.isInteger(view.journalCount)) renderJournal(view.journalCount);
    if (!g.channel || !V[view.vi]) return;
    vi = view.vi;
    if (view.videoOpened) openVideo();
    vt = Math.max(0, Math.min(V[vi].duration, Number(view.vt) || 0));
    if (view.videoOpened) paintVideo();
  }
});
