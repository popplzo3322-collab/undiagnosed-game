/* UNDIAGNOSED — shared laboratory result viewer */
(function(){
"use strict";
const $=id=>document.getElementById(id);
const figureTags=new Set("figure figcaption div article strong p table thead tbody tr th td img svg desc title defs g circle ellipse line path polygon polyline rect text tspan pattern linearGradient stop".split(" "));
const figureAttrs=new Set("alt aria-label class cx cy d fill font-size font-weight height id offset opacity patternUnits points r role rx ry stop-color stroke stroke-dasharray stroke-linecap stroke-linejoin stroke-width text-anchor transform viewBox width x xmlns y".split(" "));
const figureStyles="background color margin padding display grid-template-columns gap font-size font-weight width min-width table-layout border-collapse border text-align".split(" ");
const figureFunctions=new Set(["rgb(", "rgba(", "repeat(", "minmax("]);
function safeStyle(style){
 return figureStyles.map(key=>[key,style.getPropertyValue(key)])
  .filter(([,value])=>value&&/^[a-z0-9\s#.,%()-]+$/i.test(value)&&
    (value.match(/[a-z-]+\(/gi)||[]).every(name=>figureFunctions.has(name.toLowerCase())))
  .map(([key,value])=>key+":"+value).join(";");
}
function safeFigure(html){
 const fragment=document.createElement("template");
 fragment.innerHTML=String(html);
 for(const node of fragment.content.querySelectorAll("*")){
  if(!figureTags.has(node.localName)){node.remove();continue;}
  for(const attr of [...node.attributes]){
   const {name,value}=attr;
   const localPaint=/^url\(#[\w-]+\)$/.test(value);
   const color=/^(?:none|#[0-9a-f]+|[a-z]+)$/i.test(value);
   if(name==="fill"||name==="stroke"||name==="stop-color"){if(!localPaint&&!color)node.removeAttribute(name);continue;}
   if(name==="style"){
    node.style.cssText=safeStyle(node.style);
    continue;
   }
   if(name==="src"&&node.localName==="img"){
    try{const url=new URL(value,location.href);if(url.origin===location.origin&&/^https?:$/.test(url.protocol))continue;}catch{/* omit invalid URLs */}
   }
   if(!figureAttrs.has(name))node.removeAttribute(name);
  }
 }
 return fragment.innerHTML;
}
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
let modal,previous,shownReport,zoom=false,oldOverflow="";
const css=`
#labmodal.ug-report-modal{position:fixed;inset:0;z-index:3000;display:flex;align-items:center;justify-content:center;padding:12px;background:#02070bea;overflow:hidden;color:#203647;box-sizing:border-box}
#labmodal.ug-report-modal.hidden{display:none!important}
#labmodal .ug-report-panel{box-sizing:border-box;width:min(760px,100%);max-height:calc(100vh - 24px);max-height:calc(100dvh - 24px);min-width:0;background:#f7fafc;border-radius:14px;border:1px solid #c5d5df;overflow:auto;overscroll-behavior:contain;box-shadow:0 16px 50px #0008;color:#203647}
#labmodal .ug-report-head{position:sticky;top:0;z-index:2;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:14px 16px;background:#e8f0f5;border-bottom:1px solid #cad8e1}
#labmodal .ug-report-head>div{min-width:0;overflow-wrap:anywhere}
#labmodal .ug-report-head small{display:block;font-size:11px;color:#536c7b}
#labmodal .ug-report-head h2{font-size:17px;color:#172d3d;line-height:1.4;margin:3px 0 0}
#labmodal button{font:inherit;min-height:44px;padding:7px 12px;border:1px solid #8ca4b4;border-radius:8px;background:white;color:#203647;cursor:pointer;flex-shrink:0}
#labmodal #labbody{padding:14px 16px 18px;min-width:0}
#labmodal .ug-report-meta{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-bottom:14px}
#labmodal .ug-report-meta>div{padding:8px;background:#eaf1f5;border-radius:7px;font-size:11px;overflow-wrap:anywhere;color:#516676}
#labmodal .ug-report-meta strong{display:block;color:#203647;font-size:13px;line-height:1.5}
#labmodal .ug-report-table{width:100%;table-layout:fixed;border-collapse:collapse;font-size:13px;color:#203647}
#labmodal .ug-report-table th,#labmodal .ug-report-table td{padding:9px 7px;border-bottom:1px solid #d2dde4;text-align:left;vertical-align:top;overflow-wrap:anywhere;word-break:normal;white-space:normal}
#labmodal .ug-report-table th{background:#e4edf3;font-size:12px;color:#314b60}
#labmodal .ug-report-table th:nth-child(1){width:29%}#labmodal .ug-report-table th:nth-child(2){width:31%}
#labmodal .ug-report-table .ug-abnormal{color:#a32935;font-weight:750}
#labmodal .ug-report-note,#labmodal .ug-report-text{white-space:pre-wrap;overflow-wrap:anywhere;font-size:14px;line-height:1.8;padding:12px;background:#edf3f6;color:#243d50;border-radius:8px;margin:12px 0 0}
#labmodal .ug-report-scroll{overflow-x:auto;overscroll-behavior-x:contain;background:white;border:1px solid #d2dce2;border-radius:8px;margin:7px 0 12px}
#labmodal .ug-report-scroll figure{margin:0!important;min-width:0;padding:6px!important}
#labmodal .ug-report-scroll svg,#labmodal .ug-report-scroll img{display:block;width:100%;height:auto;max-width:none}
#labmodal .ug-report-scroll.is-zoomed figure{width:960px}
#labmodal .ug-report-zoom{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-top:10px;color:#40596a;font-size:12px}
#ug-report-list,.ug-shell #reports{display:flex;flex-wrap:wrap;gap:8px}
#ug-report-list button,.ug-shell #reports button{min-height:44px;background:#1d394b;border:1px solid #456b80;border-radius:8px;color:#d8f0fa;padding:8px 12px;text-align:left;font-size:12px;max-width:100%;overflow-wrap:anywhere}
.ug-shell .ug-card,.ug-shell .ug-grid>*{min-width:0}
@media(max-width:540px){#labmodal.ug-report-modal{padding:8px}#labmodal .ug-report-panel{max-height:calc(100vh - 16px);max-height:calc(100dvh - 16px)}#labmodal .ug-report-head{padding:10px 12px}#labmodal #labbody{padding:12px}#labmodal .ug-report-table{font-size:12px}#labmodal .ug-report-table td,#labmodal .ug-report-table th{padding:8px 4px}#labmodal .ug-report-text,#labmodal .ug-report-note{font-size:13px}.ug-shell .ug-grid{grid-template-columns:minmax(0,1fr)}}
`;
function init(){
 if(modal)return;
 const style=document.createElement("style");style.textContent=css;document.head.appendChild(style);
 modal=$("labmodal")||document.createElement("div");modal.id="labmodal";modal.className="ug-report-modal hidden";modal.setAttribute("role","dialog");modal.setAttribute("aria-modal","true");modal.setAttribute("aria-labelledby","labtitle");
 modal.innerHTML='<div class="ug-report-panel"><header class="ug-report-head"><div><small id="ug-report-lab">UNDIAGNOSED · 가상 임상검사실</small><h2 id="labtitle">검사 결과지</h2></div><button type="button" id="closeReport" aria-label="검사 결과지 닫기">닫기 ✕</button></header><div id="labbody"></div></div>';
 if(!modal.parentNode)document.body.appendChild(modal);
 $("closeReport").addEventListener("click",close);
 modal.addEventListener("click",e=>{if(e.target===modal)close()});
 document.addEventListener("keydown",e=>{if(modal.classList.contains("hidden"))return;if(e.key==="Escape"){e.preventDefault();close()}else if(e.key==="Tab"){const nodes=[...modal.querySelectorAll("button:not(:disabled),[tabindex='0']")];if(!nodes.length)return;const first=nodes[0],last=nodes[nodes.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}}});
}
function close(){if(!modal||modal.classList.contains("hidden"))return;modal.classList.add("hidden");document.body.style.overflow=oldOverflow;const focus=previous;previous=null;if(focus&&focus.isConnected&&focus!==document.body)focus.focus({preventScroll:true});else {const fallback=document.querySelector("#ug-report-list button, #reports button, #actions button:not(:disabled)");if(fallback)fallback.focus({preventScroll:true})}}
function open(r,translate){
 init();if(!r)return;
 shownReport=r;
 window.dispatchEvent(new CustomEvent("ug-report-opened",{detail:r}));
 if(modal.classList.contains("hidden")){previous=document.activeElement;oldOverflow=document.body.style.overflow;document.body.style.overflow="hidden"}
 const message=(key,original)=>translate?translate(key):original;
 $("ug-report-lab").textContent="UNDIAGNOSED · "+message("reportLab","가상 임상검사실");
 $("closeReport").textContent=message("close","닫기")+" ✕";
 $("closeReport").setAttribute("aria-label",translate?translate("close"):"검사 결과지 닫기");
 $("labtitle").textContent=r.title||r.name||message("resultSheet","검사 결과지");
 const status=r.status==="pending"?message("pending","검사 진행 중"):r.status==="preliminary"?message("preliminary","중간 보고"):message("done","결과 보고 완료");
 const meta=[[message("reportPatient","환자 / 대상"),r.patient],[message("sample","검체 / 기록"),r.sample||message("journal","진료 기록")],[message("reportTime","검사 시점"),r.time||("진료 "+r.taken+"턴")],[message("reportState","검사 상태"),status]];
 let html='<div class="ug-report-meta">'+meta.map(([k,v])=>'<div>'+esc(k)+'<strong>'+esc(v)+'</strong></div>').join("")+'</div>';
 if(r.context)html+='<div class="ug-report-note">'+esc(r.context)+'</div>';
 if(r.figure){const label=r.figureLabel||"심전도 파형";html+='<div class="ug-report-zoom"><span>'+esc(label)+' · '+esc(message("zoomHelp","확대 후 좌우 이동 가능"))+'</span><button type="button" id="ug-report-zoom" aria-expanded="false">'+esc(message("expand",r.figureLabel?"영상 확대":"파형 확대"))+'</button></div><div class="ug-report-scroll" tabindex="0" aria-label="'+esc(label)+'">'+safeFigure(r.figure)+'</div>';}
 if(r.rows&&r.rows.length)html+='<table class="ug-report-table"><thead><tr><th>'+esc(message("reportItem","검사항목"))+'</th><th>'+esc(message("reportValue","결과"))+'</th><th>'+esc(message("reportRange","참고치 / 판독"))+'</th></tr></thead><tbody>'+r.rows.map(a=>'<tr><td>'+esc(a[0])+'</td><td class="'+(["HIGH","LOW"].includes(a[3])?"ug-abnormal":"")+'">'+esc(a[1])+'</td><td>'+esc(a[2])+'</td></tr>').join("")+'</tbody></table>';
 if(r.text)html+='<div class="ug-report-text">'+esc(r.text)+'</div>';
 if(r.note)html+='<div class="ug-report-note">'+esc(r.note)+'</div>';
 $("labbody").innerHTML=html;zoom=false;
 const button=$("ug-report-zoom");if(button)button.onclick=()=>setZoom(!zoom,translate);
 modal.classList.remove("hidden");modal.querySelector(".ug-report-panel").scrollTop=0;$("closeReport").focus({preventScroll:true});
}
function list(reports){
 init();let box=$("ug-report-list");if(!box){const journal=$("journal");if(!journal)return;const section=document.createElement("section");section.className="ug-card ug-card-wide ug-special";section.innerHTML='<h2>검사 결과 보관함</h2><div id="ug-report-list"></div>';journal.closest("section").before(section);box=$("ug-report-list")}
 box.replaceChildren();if(!reports.length){const text=document.createElement("span");text.className="ug-hint";text.textContent="아직 검사한 항목이 없습니다.";box.appendChild(text);return}
 for(const r of reports){const b=document.createElement("button");b.type="button";b.textContent=(r.status==="pending"?"검사 대기 · ":r.status==="preliminary"?"중간 보고 · ":"")+r.title+" · "+r.taken+"턴";b.onclick=()=>open(r);box.appendChild(b)}
}
function ecg(caseNo){
 const isPVC=caseNo===7,hr=isPVC?108:110,rr=60/hr,x0=30,scaleX=150,scaleY=60,baseline=180;
 const sinus=isPVC?[0,1,3,4,6,7,9,10].map(i=>0.25+i*rr):Array.from({length:11},(_,i)=>0.315+i*rr);
 const pvc=isPVC?[1,4,7].map(i=>0.25+i*rr+0.36):[];
 const gauss=(t,c,s,a)=>a*Math.exp(-0.5*((t-c)/s)**2);
 const amp=t=>sinus.reduce((v,c)=>v+gauss(t,c-.15,.025,.12)+gauss(t,c-.018,.009,-.12)+gauss(t,c,.012,1.04)+gauss(t,c+.027,.011,-.23)+gauss(t,c+.18,.038,isPVC?.10:.29)+(isPVC?gauss(t,c+.27,.025,.09):0),0)+pvc.reduce((v,c)=>v+gauss(t,c-.045,.025,-.15)+gauss(t,c,.034,1.6)+gauss(t,c+.068,.035,-.75)+gauss(t,c+.19,.055,-.23),0);
 let d="";for(let i=0;i<=1500;i++){const t=6*i/1500;d+=(i?"L":"M")+(x0+t*scaleX).toFixed(2)+" "+(baseline-amp(t)*scaleY).toFixed(2)+" "}
 let labels="";for(let i=0;i<=6;i++)labels+='<text x="'+(x0+i*scaleX)+'" y="270" text-anchor="middle">'+i+'초</text>';
 const caption=isPVC?"빈번한 심실 조기수축을 동반한 동성 빈맥":"동성 빈맥";
 return '<figure style="background:white;color:#18202a"><svg role="img" aria-label="'+caption+'의 가상 심전도" viewBox="0 0 960 300" xmlns="http://www.w3.org/2000/svg"><defs><pattern id="ug-ecg-small" width="6" height="6" patternUnits="userSpaceOnUse"><path d="M6 0H0V6" fill="none" stroke="#f7cbd3" stroke-width=".55"/></pattern><pattern id="ug-ecg-large" width="30" height="30" patternUnits="userSpaceOnUse"><rect width="30" height="30" fill="url(#ug-ecg-small)"/><path d="M30 0H0V30" fill="none" stroke="#df8397" stroke-width=".85"/></pattern></defs><rect width="960" height="300" fill="white"/><g fill="#18202a" font-family="sans-serif" font-size="13"><text x="30" y="23" font-size="16" font-weight="bold">CASE 00'+caseNo+' · 유도 II</text><text x="930" y="23" text-anchor="end">'+(isPVC?"기저 동성 박동 약 108회/분":"심박수 110회/분 · R–R 545 ms")+'</text><rect x="30" y="36" width="900" height="216" fill="url(#ug-ecg-large)" stroke="#df8397"/><path d="'+d+'" stroke="#171717" stroke-width="1.65" fill="none" stroke-linejoin="round"/><path d="M42 104 H48 V44 H78 V104 H84" fill="none" stroke="#171717" stroke-width="1.5"/><text x="88" y="57">1 mV</text>'+labels+'<text x="30" y="291">25 mm/s · 10 mm/mV</text><text x="930" y="291" text-anchor="end">6초 · 교육용 모의 파형</text></g></svg><figcaption style="font-size:13px;color:#18202a;padding:5px">'+caption+'</figcaption></figure>';
}
function setZoom(value,translate){
 const button=$("ug-report-zoom");
 if(!button)return;
 zoom=value;
 modal.querySelector(".ug-report-scroll").classList.toggle("is-zoomed",zoom);
 button.textContent=zoom?(translate?.("originalSize")??"원래 크기"):(translate?.("expand")??(shownReport.figureLabel?"영상 확대":"파형 확대"));
 button.setAttribute("aria-expanded",String(zoom));
}
function checkpoint(){
 if(!shownReport||modal.classList.contains("hidden"))return null;
 return {report:shownReport,zoom,scroll:modal.querySelector(".ug-report-panel").scrollTop,
  horizontal:modal.querySelector(".ug-report-scroll")?.scrollLeft??0};
}
function restore(saved,translate){
 if(!saved?.report)return;
 open(saved.report,translate);
 setZoom(saved.zoom===true,translate);
 modal.querySelector(".ug-report-panel").scrollTop=saved.scroll||0;
 const figure=modal.querySelector(".ug-report-scroll");
 if(figure)figure.scrollLeft=saved.horizontal||0;
}
window.UGReports={init,open,close,list,ecg,checkpoint,restore};init();
})();
