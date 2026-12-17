/* Free-form, player-owned evidence links. No answer graph. */
(function(root){
const api=(function boardAPI(){
  "use strict";
  const keyPattern=/^(H-\d+|LAB-\d+|I-\d+|R-\d+)\s*·/;
  function clues(state){
    if (Array.isArray(state.acquired)) return state.acquired;
    return [...(state.events??[])].reverse().flatMap((event,index)=>{
      const match=String(event.title??"").match(keyPattern);
      return match?[{id:`clue-${index}`,code:match[1],title:String(event.title),text:String(event.txt??""),turn:event.turn}]:[];
    });
  }
  const MAX_NOTES=40, MAX_TEXT=500;
  const colors = ["yellow", "green", "blue", "pink"];
  function notes(state){
    const seen=new Set();
    return (Array.isArray(state.reasoningNotes)?state.reasoningNotes:[]).flatMap(n=>{
      if(!n||!/^note-[1-9]\d*$/.test(n.id)||seen.has(n.id)||typeof n.text!=="string"||!n.text.trim()||n.text.length>MAX_TEXT||!Number.isInteger(n.turn))return [];
      seen.add(n.id);
      return [{id:n.id,code:"MEMO",title:n.text.split("\n")[0].slice(0,80),text:n.text,turn:n.turn,note:true,color:colors.includes(n.color)?n.color:"yellow"}];
    }).slice(0,MAX_NOTES);
  }
  function nodes(state){return [...clues(state),...notes(state)];}
  function placedNodes(state){
    if(!Array.isArray(state.placed)) return nodes(state);
    const placed=new Set(state.placed);
    return nodes(state).filter(item=>item.note||placed.has(item.id));
  }
  function place(state,id){
    if(state.ended||!clues(state).some(item=>item.id===id)||state.placed.includes(id))return false;
    state.placed=[...state.placed,id];return true;
  }
  function unplace(state,id){
    if(state.ended||!state.placed.includes(id))return false;
    state.placed=state.placed.filter(key=>key!==id);
    state.reasoningLinks=links(state);
    return true;
  }
  function addNote(state,text,color){
    if(state.ended||typeof text!=="string"||!text.trim()||text.trim().length>MAX_TEXT||notes(state).length>=MAX_NOTES)return null;
    const current=notes(state);
    const max=Math.max(0,...current.map(n=>Number(n.id.slice(5))));
    const previous=Number.isSafeInteger(state.reasoningNoteSeq)&&state.reasoningNoteSeq>=0?state.reasoningNoteSeq:0;
    const seq=Math.max(max,previous)+1;
    if(!Number.isSafeInteger(seq))return null;
    const id="note-"+seq;
    state.reasoningNoteSeq=seq;
    state.reasoningNotes=[...current,{id,text:text.trim(),turn:state.turn,color:colors.includes(color)?color:"yellow"}];
    return id;
  }
  function editNote(state,id,text,color){
    if(state.ended||typeof text!=="string"||!text.trim()||text.trim().length>MAX_TEXT)return false;
    const current=notes(state);if(!current.some(n=>n.id===id))return false;
    state.reasoningNotes=current.map(n=>n.id===id?{...n,text:text.trim(),color:colors.includes(color)?color:n.color}:n);return true;
  }
  function deleteNote(state,id){
    if(state.ended||!notes(state).some(n=>n.id===id))return false;
    state.reasoningNotes=notes(state).filter(n=>n.id!==id);
    state.reasoningLinks=links(state);return true;
  }
  function links(state){
    const valid=new Set(placedNodes(state).map(c=>c.id)),seen=new Set();
    return (Array.isArray(state.reasoningLinks)?state.reasoningLinks:[]).flatMap(pair=>{
      if(!Array.isArray(pair)||pair.length!==2||pair[0]===pair[1]||!valid.has(pair[0])||!valid.has(pair[1]))return [];
      const sorted=[...pair].sort(),key=sorted.join(":");
      if(seen.has(key))return [];seen.add(key);return [sorted];
    });
  }
  function toggle(state,a,b){
    if(state.ended||a===b)return false;
    const ids=new Set(placedNodes(state).map(c=>c.id));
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
  function route(rects,from,to,bounds,clearance=5,offset=0){
    const a=rects[from],b=rects[to];if(!a||!b||from===to)return null;
    const obstacles=Object.values(rects).map(r=>({l:r.l-clearance,r:r.r+clearance,t:r.t-clearance,b:r.b+clearance}));
    const ports=r=>[
      [{x:r.l,y:((r.t+r.b)/2+offset)},{x:r.l-clearance,y:((r.t+r.b)/2+offset)}],
      [{x:r.r,y:((r.t+r.b)/2+offset)},{x:r.r+clearance,y:((r.t+r.b)/2+offset)}],
      [{x:((r.l+r.r)/2+offset),y:r.t},{x:((r.l+r.r)/2+offset),y:r.t-clearance}],
      [{x:((r.l+r.r)/2+offset),y:r.b},{x:((r.l+r.r)/2+offset),y:r.b+clearance}]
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
  const boardLayout=(function layoutAPI(){
  const W=2800,H=1600,CW=240,CH=188,PAD=24,GAP=18,MAX_H=16000;
  const valid=p=>p&&Number.isInteger(p.x)&&Number.isInteger(p.y)&&p.x>=PAD&&p.x+CW<=W-PAD&&p.y>=PAD&&p.y+CH<=MAX_H-PAD;
  const overlaps=(a,b)=>a.x<b.x+CW+GAP&&a.x+CW+GAP>b.x&&a.y<b.y+CH+GAP&&a.y+CH+GAP>b.y;
  function layout(ids,saved={},minHeight=H,columns=4){
    const positions={};
    const perRow=Math.min(columns,Math.floor((W-2*PAD+36)/(CW+36)));
    for(const id of ids){const p=saved?.[id];if(valid(p)&&!Object.values(positions).some(q=>overlaps(p,q)))positions[id]={x:p.x,y:p.y};}
    for(const id of ids){
      if(Object.hasOwn(positions,id))continue;
      for(let y=PAD;y+CH<=MAX_H-PAD;y+=CH+36){
        let found=false;
        for(let x=PAD;x<PAD+perRow*(CW+36);x+=CW+36){
          const p={x,y};if(Object.values(positions).some(q=>overlaps(p,q)))continue;
          positions[id]=p;found=true;break;
        }
        if(found)break;
      }
    }
    const bottom=Math.max(0,...Object.values(positions).map(p=>p.y+CH));
    const preferred=Number.isFinite(minHeight)?Math.round(minHeight):H;
    return {positions,width:W,height:Math.min(MAX_H,Math.max(H,preferred,bottom+PAD+120))};
  }
  function move(positions,id,x,y,height,snap=false){
    if(!Object.hasOwn(positions,id)||!Number.isFinite(x)||!Number.isFinite(y)||!Number.isFinite(height))return null;
    if(snap){x=Math.round(x/12)*12;y=Math.round(y/12)*12;}
    const p={x:Math.round(Math.max(PAD,Math.min(W-PAD-CW,x))),y:Math.round(Math.max(PAD,Math.min(height-PAD-CH,y)))};
    if(!valid(p)||Object.entries(positions).some(([k,q])=>k!==id&&overlaps(p,q)))return null;
    return p;
  }
  function near(positions,box,height,snap){
    const step = 24;
    const startX=Math.min(W-PAD-CW,Math.max(PAD,Math.ceil(box.x/step)*step));
    const startY=Math.max(PAD,Math.ceil(box.y/step)*step);
    const endX=Math.min(W-PAD-CW,Math.max(startX,box.x+box.width-CW));
    const endY=Math.min(height-PAD-CH,Math.max(startY,box.y+box.height-CH));
    const occupied={...positions, candidate:{x:PAD,y:PAD}};
    for(let y=startY;y<=endY;y+=step)for(let x=startX;x<=endX;x+=step){
      const point=move(occupied,"candidate",x,y,height,snap);
      if(point)return point;
    }
    return null;
  }
  return {layout,move,near,W,H,CW,CH,PAD,MAX_H};
})();
  return {clues,notes,nodes,placedNodes,place,unplace,addNote,editNote,deleteNote,links,toggle,snapshot,routePath,boardLayout,colors,MAX_TEXT,MAX_NOTES};
})();
if(typeof module==="object"&&module.exports)module.exports=api;else root.UGReasoningBoard=api;
})(globalThis);
