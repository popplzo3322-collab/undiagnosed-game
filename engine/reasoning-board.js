/* Free-form, player-owned evidence links. No answer graph. */
(function(root){
const api=(function boardAPI(){
  "use strict";
  const keyPattern=/^(H-\d+|LAB-\d+|I-\d+|R-\d+)\s*·/;
  function clues(state){
    return [...(state.events??[])].reverse().flatMap((event,index)=>{
      const match=String(event.title??"").match(keyPattern);
      return match?[{id:`clue-${index}`,code:match[1],title:String(event.title),text:String(event.txt??""),turn:event.turn}]:[];
    });
  }
  function links(state){
    const valid=new Set(clues(state).map(c=>c.id)),seen=new Set();
    return (Array.isArray(state.reasoningLinks)?state.reasoningLinks:[]).flatMap(pair=>{
      if(!Array.isArray(pair)||pair.length!==2||pair[0]===pair[1]||!valid.has(pair[0])||!valid.has(pair[1]))return [];
      const sorted=[...pair].sort(),key=sorted.join(":");
      if(seen.has(key))return [];seen.add(key);return [sorted];
    });
  }
  function toggle(state,a,b){
    if(state.ended||a===b)return false;
    const ids=new Set(clues(state).map(c=>c.id));
    if(!ids.has(a)||!ids.has(b))return false;
    const pair=[a,b].sort(),existing=links(state);
    const index=existing.findIndex(x=>x[0]===pair[0]&&x[1]===pair[1]);
    if(index>=0)existing.splice(index,1);else existing.push(pair);
    state.reasoningLinks=existing;return true;
  }
  function snapshot(state){
    const map=new Map(clues(state).map(c=>[c.id,c]));
    return links(state).map(([a,b])=>({a:map.get(a).title,b:map.get(b).title,aTurn:map.get(a).turn,bTurn:map.get(b).turn}));
  }
  function mount(host,getState,onChange){
    const doc=host.ownerDocument;
    const make=(tag,text,cls)=>{const e=doc.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
    const button=(label,fn,cls)=>{const e=make("button",label,cls);e.type="button";e.onclick=fn;return e;};
    const panel=make("details",undefined,"ug-reasoning");
    const summary=make("summary","임상 추론 화이트보드");panel.append(summary);
    panel.append(make("p","단서 두 개를 차례로 선택하면 연결됩니다. 연결된 두 단서를 다시 선택하거나 아래 연결 목록에서 삭제할 수 있습니다. AP는 소모되지 않습니다.","ug-reasoning-help"));
    const toolbar=make("div",undefined,"ug-reasoning-toolbar"),status=make("span"),cancel=button("선택 취소",()=>{selected=null;draw();});
    status.setAttribute("role","status");toolbar.append(status,cancel);panel.append(toolbar);
    const surface=make("div",undefined,"ug-reasoning-surface"),grid=make("div",undefined,"ug-reasoning-grid");
    const svg=doc.createElementNS("http://www.w3.org/2000/svg","svg");svg.setAttribute("aria-hidden","true");svg.classList.add("ug-reasoning-lines");
    surface.append(svg,grid);panel.append(surface);
    const info=make("div",undefined,"ug-reasoning-info");panel.append(info);
    const edgeList=make("ul",undefined,"ug-reasoning-list");panel.append(edgeList);host.append(panel);
    let selected=null,focused=null,lastState=null,cards=new Map();
    function drawLines(){
      svg.replaceChildren();
      const state=getState();if(!state||!panel.open)return;
      const rect=surface.getBoundingClientRect();
      svg.setAttribute("viewBox",`0 0 ${Math.max(1,rect.width)} ${Math.max(1,rect.height)}`);
      for(const [a,b] of links(state)){
        const x=cards.get(a)?.getBoundingClientRect(),y=cards.get(b)?.getBoundingClientRect();if(!x||!y)continue;
        const line=doc.createElementNS(svg.namespaceURI,"line");
        for(const [k,v] of Object.entries({x1:x.left+x.width/2-rect.left,y1:x.top+x.height/2-rect.top,x2:y.left+y.width/2-rect.left,y2:y.top+y.height/2-rect.top}))line.setAttribute(k,String(v));
        svg.append(line);
      }
    }
    function draw(){
      const state=getState();if(!state)return;
      if(lastState!==state){selected=null;focused=null;panel.open=false;lastState=state;}
      const items=clues(state),edges=links(state),byId=new Map(items.map(c=>[c.id,c]));
      if(!byId.has(selected)||state.ended)selected=null;
      if(!byId.has(focused))focused=null;
      summary.textContent=`임상 추론 화이트보드 · 단서 ${items.length}개 / 연결 ${edges.length}개`;
      status.textContent=state.ended?"진료 종료 · 읽기 전용":selected?"연결할 다른 단서를 선택하세요.":"연결할 첫 단서를 선택하세요.";
      cancel.disabled=!selected;
      grid.replaceChildren();cards=new Map();
      if(!items.length)grid.append(make("p","획득한 단서가 아직 없습니다."));
      for(const c of items){
        const box=make("div",undefined,"ug-reasoning-card");cards.set(c.id,box);
        const select=button(`${c.turn}턴 · ${c.title}`,()=>{
          focused=c.id;
          if(!selected)selected=c.id;else if(selected===c.id)selected=null;else{toggle(state,selected,c.id);selected=null;onChange();}
          draw();cards.get(c.id)?.querySelector("button")?.focus({preventScroll:true});
        },"ug-reasoning-select");
        select.disabled=Boolean(state.ended);select.setAttribute("aria-pressed",String(selected===c.id));
        if(selected===c.id)box.classList.add("is-selected");
        const detail=button("결과 읽기",()=>{focused=c.id;drawInfo(byId);},"ug-reasoning-read");
        box.append(select,detail);grid.append(box);
      }
      edgeList.replaceChildren();
      for(const [a,b] of edges){
        const li=make("li",`${byId.get(a).title} ↔ ${byId.get(b).title} `);
        const remove=button("삭제",()=>{toggle(state,a,b);onChange();draw();});remove.disabled=Boolean(state.ended);li.append(remove);edgeList.append(li);
      }
      if(!edges.length)edgeList.append(make("li","아직 연결한 단서가 없습니다."));
      drawInfo(byId);drawLines();
    }
    function drawInfo(byId){
      info.replaceChildren();const c=byId.get(focused);
      if(c)info.append(make("strong",c.title),make("p",c.text));else info.append(make("p","결과 읽기를 누르면 실제로 확보한 문진·검사 내용을 확인할 수 있습니다."));
    }
    panel.addEventListener("toggle",drawLines);
    if(typeof ResizeObserver!=="undefined")new ResizeObserver(drawLines).observe(surface);
    return {render:draw};
  }
  return {clues,links,toggle,snapshot,mount};
})();
if(typeof module==="object"&&module.exports)module.exports=api;else root.UGReasoningBoard=api;
})(globalThis);
