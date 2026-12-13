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
  const MAX_NOTES=40, MAX_TEXT=500;
  function notes(state){
    const seen=new Set();
    return (Array.isArray(state.reasoningNotes)?state.reasoningNotes:[]).flatMap(n=>{
      if(!n||!/^note-[1-9]\d*$/.test(n.id)||seen.has(n.id)||typeof n.text!=="string"||!n.text.trim()||n.text.length>MAX_TEXT||!Number.isInteger(n.turn))return [];
      seen.add(n.id);
      return [{id:n.id,code:"MEMO",title:n.text.split("\n")[0].slice(0,80),text:n.text,turn:n.turn,note:true}];
    }).slice(0,MAX_NOTES);
  }
  function nodes(state){return [...clues(state),...notes(state)];}
  function addNote(state,text){
    if(state.ended||typeof text!=="string"||!text.trim()||text.trim().length>MAX_TEXT||notes(state).length>=MAX_NOTES)return null;
    const current=notes(state);
    const max=Math.max(0,...current.map(n=>Number(n.id.slice(5))));
    const previous=Number.isSafeInteger(state.reasoningNoteSeq)&&state.reasoningNoteSeq>=0?state.reasoningNoteSeq:0;
    const seq=Math.max(max,previous)+1;
    if(!Number.isSafeInteger(seq))return null;
    const id="note-"+seq;
    state.reasoningNoteSeq=seq;
    state.reasoningNotes=[...current,{id,text:text.trim(),turn:state.turn}];
    return id;
  }
  function editNote(state,id,text){
    if(state.ended||typeof text!=="string"||!text.trim()||text.trim().length>MAX_TEXT)return false;
    const current=notes(state);if(!current.some(n=>n.id===id))return false;
    state.reasoningNotes=current.map(n=>n.id===id?{...n,text:text.trim()}:n);return true;
  }
  function deleteNote(state,id){
    if(state.ended||!notes(state).some(n=>n.id===id))return false;
    state.reasoningNotes=notes(state).filter(n=>n.id!==id);
    state.reasoningLinks=links(state);return true;
  }
  function links(state){
    const valid=new Set(nodes(state).map(c=>c.id)),seen=new Set();
    return (Array.isArray(state.reasoningLinks)?state.reasoningLinks:[]).flatMap(pair=>{
      if(!Array.isArray(pair)||pair.length!==2||pair[0]===pair[1]||!valid.has(pair[0])||!valid.has(pair[1]))return [];
      const sorted=[...pair].sort(),key=sorted.join(":");
      if(seen.has(key))return [];seen.add(key);return [sorted];
    });
  }
  function toggle(state,a,b){
    if(state.ended||a===b)return false;
    const ids=new Set(nodes(state).map(c=>c.id));
    if(!ids.has(a)||!ids.has(b))return false;
    const pair=[a,b].sort(),existing=links(state);
    const index=existing.findIndex(x=>x[0]===pair[0]&&x[1]===pair[1]);
    if(index>=0)existing.splice(index,1);else existing.push(pair);
    state.reasoningLinks=existing;return true;
  }
  function snapshot(state){
    const map=new Map(nodes(state).map(c=>[c.id,c]));
    return links(state).map(([a,b])=>({a:map.get(a).note?"[메모] "+map.get(a).title:map.get(a).title,b:map.get(b).note?"[메모] "+map.get(b).title:map.get(b).title,aTurn:map.get(a).turn,bTurn:map.get(b).turn}));
  }
  const routePath=(function routing(){
  // Axis-aligned visibility grid. Card boxes are obstacles, including a small clearance.
  function route(rects,from,to,bounds,clearance=5){
    const a=rects[from],b=rects[to];if(!a||!b||from===to)return null;
    const obstacles=Object.values(rects).map(r=>({l:r.l-clearance,r:r.r+clearance,t:r.t-clearance,b:r.b+clearance}));
    const ports=r=>[
      [{x:r.l,y:(r.t+r.b)/2},{x:r.l-clearance,y:(r.t+r.b)/2}],
      [{x:r.r,y:(r.t+r.b)/2},{x:r.r+clearance,y:(r.t+r.b)/2}],
      [{x:(r.l+r.r)/2,y:r.t},{x:(r.l+r.r)/2,y:r.t-clearance}],
      [{x:(r.l+r.r)/2,y:r.b},{x:(r.l+r.r)/2,y:r.b+clearance}]
    ];
    const ap=ports(a),bp=ports(b);
    const xs=[...new Set([bounds.l,bounds.r,...obstacles.flatMap(o=>[o.l,o.r]),...ap.concat(bp).map(p=>p[1].x)])].filter(x=>x>=bounds.l&&x<=bounds.r).sort((x,y)=>x-y);
    const ys=[...new Set([bounds.t,bounds.b,...obstacles.flatMap(o=>[o.t,o.b]),...ap.concat(bp).map(p=>p[1].y)])].filter(y=>y>=bounds.t&&y<=bounds.b).sort((x,y)=>x-y);
    const inside=p=>obstacles.some(o=>p.x>o.l&&p.x<o.r&&p.y>o.t&&p.y<o.b);
    const clear=(p,q)=>!obstacles.some(o=>p.x===q.x?p.x>o.l&&p.x<o.r&&Math.max(p.y,q.y)>o.t&&Math.min(p.y,q.y)<o.b:p.y>o.t&&p.y<o.b&&Math.max(p.x,q.x)>o.l&&Math.min(p.x,q.x)<o.r);
    const nx=xs.length,ny=ys.length,point=i=>({x:xs[i%nx],y:ys[Math.floor(i/nx)]}),index=p=>{const x=xs.indexOf(p.x),y=ys.indexOf(p.y);return x<0||y<0?-1:y*nx+x;};
    const free=Array.from({length:nx*ny},(_,i)=>!inside(point(i)));
    const target=new Map(bp.map(p=>[index(p[1]),p[0]]).filter(([i])=>i>=0&&free[i]));
    const costs=new Map(),prev=new Map(),start=new Map(),queue=[];
    function push(i,dir,cost,parent,origin){
      const k=i*3+dir;if(cost>=(costs.get(k)??Infinity))return;
      costs.set(k,cost);prev.set(k,parent);start.set(k,origin);queue.push({k,i,dir,cost});
    }
    for(const p of ap){const i=index(p[1]);if(i>=0&&free[i])push(i,0,0,null,p[0]);}
    while(queue.length){
      // The board has only a few columns; the simple priority queue keeps the solver small.
      queue.sort((x,y)=>y.cost-x.cost);const cur=queue.pop();if(cur.cost!==costs.get(cur.k))continue;
      if(target.has(cur.i)){
        const path=[target.get(cur.i)];let k=cur.k;
        while(k!==null){path.push(point(Math.floor(k/3)));k=prev.get(k);}
        path.push(start.get(cur.k));path.reverse();
        return path.filter((p,i)=>i===0||p.x!==path[i-1].x||p.y!==path[i-1].y).filter((p,i,arr)=>i===0||i===arr.length-1||!((arr[i-1].x===p.x&&p.x===arr[i+1].x)||(arr[i-1].y===p.y&&p.y===arr[i+1].y)));
      }
      const x=cur.i%nx,y=Math.floor(cur.i/nx),p=point(cur.i);
      for(const [dx,dy,dir] of [[1,0,1],[-1,0,1],[0,1,2],[0,-1,2]]){
        if(x+dx<0||x+dx>=nx||y+dy<0||y+dy>=ny)continue;
        const i=(y+dy)*nx+x+dx;if(!free[i])continue;const q=point(i);if(!clear(p,q))continue;
        push(i,dir,cur.cost+Math.abs(p.x-q.x)+Math.abs(p.y-q.y)+(cur.dir&&cur.dir!==dir?12:0),cur.k,start.get(cur.k));
      }
    }
    return null;
  }
  return route;
})();
  function mount(host,getState,onChange){
    const doc=host.ownerDocument;
    const make=(tag,text,cls)=>{const e=doc.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
    const button=(label,fn,cls)=>{const e=make("button",label,cls);e.type="button";e.onclick=fn;return e;};
    const panel=make("details",undefined,"ug-reasoning");
    const summary=make("summary","임상 추론 화이트보드");panel.append(summary);
    panel.append(make("p","단서 두 개를 차례로 선택해 연결하세요. 연결 번호를 눌러 관련 카드와 선만 강조하거나, 아래 목록에서 하나의 연결을 확인할 수 있습니다. AP는 소모되지 않습니다.","ug-reasoning-help"));
    const toolbar=make("div",undefined,"ug-reasoning-toolbar"),status=make("span"),cancel=button("선택 취소",()=>{selected=null;draw();});
    status.setAttribute("role","status");
    const newMemo=button("+ 새 메모",()=>openEditor(null),"ug-reasoning-new");
    const showAll=button("전체 연결 보기",()=>{highlight=null;draw();});
    toolbar.append(status,newMemo,cancel,showAll);panel.append(toolbar);
    const editor=make("div",undefined,"ug-reasoning-editor");editor.hidden=true;
    const editorLabel=make("label","새 메모 · 가설, 의문점, 추론을 자유롭게 작성하세요.");
    const editorText=make("textarea");editorText.rows=4;editorText.maxLength=MAX_TEXT;editorText.placeholder="예: 식사 이력과 영상 소견이 관련 있을까?";
    editorLabel.append(editorText);editor.append(editorLabel);
    const editorStatus=make("p");editorStatus.setAttribute("role","status");
    const saveMemo=button("보드에 붙이기",()=>{
      const state=getState();if(!state||state.ended)return;
      const ok=editing===null?addNote(state,editorText.value):editNote(state,editing,editorText.value);
      if(!ok){editorStatus.textContent="내용을 입력하세요. 메모는 최대 40개, 각 500자까지 작성할 수 있습니다.";return;}
      focused=editing===null?ok:editing;closeEditor();onChange();draw();
      cards.get(focused)?.querySelector("button")?.focus({preventScroll:true});
    });
    const cancelMemo=button("취소",()=>{closeEditor();newMemo.focus();});
    const editorButtons=make("div",undefined,"ug-reasoning-editor-buttons");editorButtons.append(saveMemo,cancelMemo);
    editor.append(editorStatus,editorButtons);panel.append(editor);
    let editing=null;
    function closeEditor(){editor.hidden=true;editing=null;editorText.value="";editorStatus.textContent="";}
    function openEditor(id){
      const state=getState();if(!state||state.ended)return;
      const note=notes(state).find(n=>n.id===id);
      if(id!==null&&!note)return;
      editing=id;editorText.value=note?.text??"";editorStatus.textContent="";
      saveMemo.textContent=id===null?"보드에 붙이기":"수정 저장";
      editor.hidden=false;editorText.focus();
    }
    const surface=make("div",undefined,"ug-reasoning-surface"),grid=make("div",undefined,"ug-reasoning-grid");
    const svg=doc.createElementNS("http://www.w3.org/2000/svg","svg");svg.setAttribute("aria-hidden","true");svg.classList.add("ug-reasoning-lines");
    surface.append(svg,grid);panel.append(surface);
    const info=make("div",undefined,"ug-reasoning-info");panel.append(info);
    const edgeList=make("ul",undefined,"ug-reasoning-list");panel.append(edgeList);host.append(panel);
    let selected=null,focused=null,highlight=null,lastState=null,cards=new Map(),routeCache=new Map(),geometryKey='';
    function drawLines(){
      svg.replaceChildren();
      const state=getState();if(!state||!panel.open)return;
      const rect=surface.getBoundingClientRect();if(!rect.width||!rect.height)return;
      svg.setAttribute("viewBox",`0 0 ${rect.width} ${rect.height}`);
      const rects=Object.fromEntries([...cards].map(([id,card])=>{const r=card.getBoundingClientRect();return [id,{l:r.left-rect.left,r:r.right-rect.left,t:r.top-rect.top,b:r.bottom-rect.top}];}));
      const nextGeometry=JSON.stringify([rect.width,rect.height,rects]);
      if(nextGeometry!==geometryKey){geometryKey=nextGeometry;routeCache.clear();}
      const entries=links(state).map((pair,i)=>({pair,i,active:!highlight||(highlight.type==="card"?pair.includes(highlight.id):pair.join(":")===highlight.id)}));
      entries.sort((a,b)=>Number(a.active)-Number(b.active));
      for(const {pair:[a,b],i,active} of entries){
        const key=a+":"+b;
        if(!routeCache.has(key))routeCache.set(key,routePath(rects,a,b,{l:2,r:rect.width-2,t:2,b:rect.height-2}));
        const points=routeCache.get(key);
        if(!points)continue; // Never draw a misleading line through an obstacle.
        const group=doc.createElementNS(svg.namespaceURI,"g");group.classList.add("ug-reasoning-edge");if(!active)group.classList.add("is-dim");
        const path=doc.createElementNS(svg.namespaceURI,"polyline");
        path.setAttribute("points",points.map(p=>p.x+","+p.y).join(" "));group.append(path);
        for(const p of [points[0],points[points.length-1]]){
          const dot=doc.createElementNS(svg.namespaceURI,"circle");dot.setAttribute("cx",p.x);dot.setAttribute("cy",p.y);dot.setAttribute("r","3");group.append(dot);
        }
        svg.append(group);
      }
    }
    function draw(){
      const state=getState();if(!state)return;
      if(lastState!==state){selected=null;focused=null;highlight=null;closeEditor();panel.open=false;lastState=state;}
      const items=nodes(state),edges=links(state),byId=new Map(items.map(c=>[c.id,c]));
      if(!byId.has(selected)||state.ended)selected=null;
      if(!byId.has(focused))focused=null;
      if(highlight&&(highlight.type==="card"?!byId.has(highlight.id):!edges.some(e=>e.join(":")===highlight.id)))highlight=null;
      showAll.disabled=!highlight;
      summary.textContent=`임상 추론 화이트보드 · 단서 ${clues(state).length}개 / 메모 ${notes(state).length}개 / 연결 ${edges.length}개`;
      newMemo.disabled=Boolean(state.ended)||notes(state).length>=MAX_NOTES;
      if(state.ended)closeEditor();
      status.textContent=state.ended?"진료 종료 · 읽기 전용":selected?"연결할 다른 단서를 선택하세요.":"연결할 첫 단서를 선택하세요.";
      cancel.disabled=!selected;
      grid.replaceChildren();cards=new Map();
      if(!items.length)grid.append(make("p","획득한 단서가 아직 없습니다."));
      for(const c of items){
        const box=make("div",undefined,"ug-reasoning-card");cards.set(c.id,box);
        if(c.note)box.classList.add("is-memo");
        const select=button(c.note?`메모 · ${c.title}`:`${c.turn}턴 · ${c.title}`,()=>{
          focused=c.id;
          if(!selected){selected=c.id;highlight={type:"card",id:c.id};}else if(selected===c.id){selected=null;}else{toggle(state,selected,c.id);selected=null;highlight={type:"card",id:c.id};onChange();}
          draw();cards.get(c.id)?.querySelector("button")?.focus({preventScroll:true});
        },"ug-reasoning-select");
        select.disabled=Boolean(state.ended);select.setAttribute("aria-pressed",String(selected===c.id));
        if(selected===c.id)box.classList.add("is-selected");
        const detail=button(c.note?"메모 읽기":"결과 읽기",()=>{focused=c.id;drawInfo(byId);},"ug-reasoning-read");
        box.append(select,detail);
        const incident=edges.flatMap((e,i)=>e.includes(c.id)?[String(i+1).padStart(2,"0")]:[]);
        const focusButton=button(incident.length?"연결 "+incident.join(" · ")+" 보기":"연결 없음",()=>{highlight={type:"card",id:c.id};draw();cards.get(c.id)?.querySelector(".ug-reasoning-focus")?.focus({preventScroll:true});},"ug-reasoning-focus");
        focusButton.disabled=!incident.length;box.append(focusButton);
        if(highlight){const related=highlight.type==="card"?(c.id===highlight.id||edges.some(e=>e.includes(c.id)&&e.includes(highlight.id))):highlight.id.split(":").includes(c.id);if(!related)box.classList.add("is-dim");else box.classList.add("is-related");}
        if(c.note&&!state.ended){
          const actions=make("div",undefined,"ug-reasoning-memo-actions");
          actions.append(button("수정",()=>openEditor(c.id)),button("삭제",()=>{
            if(!deleteNote(state,c.id))return;
            if(editing===c.id)closeEditor();onChange();draw();newMemo.focus();
          }));
          box.append(actions);
        }
        grid.append(box);
      }
      edgeList.replaceChildren();
      for(const [i,[a,b]] of edges.entries()){
        const li=make("li");
        const inspect=button(`${String(i+1).padStart(2,"0")} · ${byId.get(a).title} ↔ ${byId.get(b).title}`,()=>{highlight={type:"edge",id:[a,b].join(":")};draw();edgeList.children[i]?.querySelector("button")?.focus({preventScroll:true});},"ug-reasoning-edge-focus");
        inspect.setAttribute("aria-pressed",String(highlight?.type==="edge"&&highlight.id===[a,b].join(":")));li.append(inspect);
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
  return {clues,notes,nodes,addNote,editNote,deleteNote,links,toggle,snapshot,mount,routePath};
})();
if(typeof module==="object"&&module.exports)module.exports=api;else root.UGReasoningBoard=api;
})(globalThis);
