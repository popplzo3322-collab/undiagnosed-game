const test=require("node:test");
const assert=require("node:assert/strict");
const board=require("../engine/reasoning-board.js");
const runs=require("../engine/run.js");
function add(state,title,turn=1){state.events.unshift({title,txt:"획득한 결과",turn});}
test("only acquired clues appear; no automatic connections",()=>{
 const state={events:[]};add(state,"진료 시작");add(state,"H-01 · 통증");add(state,"I-03 · CT",2);add(state,"P-01 · 수액",2);
 assert.deepEqual(board.clues(state).map(x=>x.code),["H-01","I-03"]);
 assert.deepEqual(board.links(state),[]);
});
test("arbitrary undirected links, removal, repeated tests, stable IDs and save round trip",()=>{
 const state={events:[]};add(state,"LAB-01 · 혈액");add(state,"H-02 · 식사");
 assert.ok(board.toggle(state,"clue-0","clue-1"));
 add(state,"LAB-01 · 혈액",3);
 assert.ok(board.toggle(state,"clue-2","clue-0"));
 assert.equal(board.links(state).length,2);
 const saved=runs.unpack(runs.pack(state));
 assert.deepEqual(board.snapshot(saved),board.snapshot(state));
 assert.ok(board.toggle(saved,"clue-1","clue-0"));assert.equal(board.links(saved).length,1);
 assert.equal(board.toggle(saved,"clue-0","clue-0"),false);
 assert.equal(board.toggle(saved,"clue-0","clue-99"),false);
 saved.ended=true;assert.equal(board.toggle(saved,"clue-0","clue-2"),false);
});
test("invalid and duplicate saved links are ignored",()=>{
 const s={events:[],reasoningLinks:[["clue-1","clue-0"],["clue-0","clue-1"],["clue-0","missing"],["clue-0","clue-0"]]};
 add(s,"H-01 · 문진");add(s,"H-02 · 문진");
 assert.deepEqual(board.links(s),[["clue-0","clue-1"]]);
});

test("memo creation, edit, connections, persistence and deletion",()=>{
 const s={events:[],turn:1};add(s,"H-01 · 통증");
 assert.equal(board.addNote(s,"  "),null);
 const a=board.addNote(s,"위궤양 의심"), b=board.addNote(s,"다른 원인?");
 assert.ok(a&&b&&a!==b);
 assert.deepEqual(board.links(s),[]);
 assert.ok(board.toggle(s,"clue-0",a));assert.ok(board.toggle(s,a,b));
 assert.ok(board.editNote(s,a,"위 천공 가능성"));
 assert.equal(board.links(s).length,2);
 assert.equal(board.notes(s)[0].text,"위 천공 가능성");
 const restored=runs.unpack(runs.pack(s));
 assert.deepEqual(board.notes(restored),board.notes(s));
 assert.deepEqual(board.snapshot(restored),board.snapshot(s));
 assert.ok(board.deleteNote(restored,a));assert.equal(board.links(restored).length,0);
 const c=board.addNote(restored,"새 가설");assert.notEqual(c,a);assert.notEqual(c,b);
 assert.equal(board.addNote(restored,"x".repeat(501)),null);
 restored.ended=true;
 assert.equal(board.addNote(restored,"종료 후"),null);
 assert.equal(board.editNote(restored,b,"수정"),false);
 assert.equal(board.deleteNote(restored,b),false);
});
test("note cap and old checkpoint default",()=>{
 const state={events:[],turn:1};
 assert.deepEqual(board.notes(state),[]);
 for(let i=0;i<40;i++)assert.ok(board.addNote(state,"메모 "+i));
 assert.equal(board.addNote(state,"초과"),null);
});

test("orthogonal routes do not cross any card interiors, even across rows",()=>{
 const rects={a:{l:12,r:172,t:12,b:88},b:{l:188,r:348,t:12,b:88},c:{l:12,r:172,t:118,b:194},d:{l:188,r:348,t:118,b:194},e:{l:12,r:172,t:224,b:300}};
 const bounds={l:2,r:358,t:2,b:310};
 const hits=(p,q,r)=>p.x===q.x?p.x>r.l&&p.x<r.r&&Math.max(p.y,q.y)>r.t&&Math.min(p.y,q.y)<r.b:p.y===q.y?p.y>r.t&&p.y<r.b&&Math.max(p.x,q.x)>r.l&&Math.min(p.x,q.x)<r.r:true;
 const ids=Object.keys(rects);
 for(let a=0;a<ids.length;a++)for(let b=a+1;b<ids.length;b++){
  const path=board.routePath(rects,ids[a],ids[b],bounds);assert.ok(path);
  for(let i=1;i<path.length;i++)for(const r of Object.values(rects))assert.equal(hits(path[i-1],path[i],r),false);
 }
});

test("free canvas preserves positions, prevents card overlap and places new notes",()=>{
 const L=board.boardLayout;
 const first=L.layout(["a","b","c"]);
 const moved=L.move(first.positions,"a",90,380,first.height);
 assert.deepEqual(moved,{x:90,y:380});
 const saved={...first.positions,a:moved};
 const next=L.layout(["a","b","c","d"],saved,first.height);
 assert.deepEqual(next.positions.a,moved);
 assert.deepEqual(next.positions.b,first.positions.b);
 assert.ok(next.positions.d);
 assert.equal(L.move(next.positions,"a",next.positions.b.x,next.positions.b.y,next.height),null);
 const restored=runs.unpack(runs.pack(next));
 assert.deepEqual(L.layout(["a","b","c","d"],restored.positions,restored.height),next);
});
test("canvas clamps positions and repairs conflicting saved positions",()=>{
 const L=board.boardLayout,initial=L.layout(["a"]);
 const clamped=L.move(initial.positions,"a",-100,100000,initial.height);
 assert.equal(clamped.x,L.PAD);
 assert.ok(clamped.y+L.CH<=initial.height-L.PAD);
 const repaired=L.layout(["a","b"],{a:{x:L.PAD,y:L.PAD},b:{x:L.PAD,y:L.PAD}});
 assert.notDeepEqual(repaired.positions.a,repaired.positions.b);
 const many=L.layout(Array.from({length:60},(_,i)=>"c"+i));
 assert.equal(Object.keys(many.positions).length,60);
});

test("released reports keep collection and acquisition turns separate and exclude hidden fields", () => {
  const data = require("../engine/reasoning-data.js");
  const session = {
    turn: 1, ap: 2, logs: [{ title: "문진 · 식사", body: "의료진: 언제 드셨나요?\n환자: 어제입니다.", turn: 1 }],
    labs: [{ title: "검사", status: "pending", taken: 1, ready: 2, answer: { text: "아직 비공개" } }]
  };
  const state = data.create();
  data.refresh(session, state, "case-020");
  assert.deepEqual(state.acquired.map(c => [c.id, c.excerpt]), [["clue-0", "환자: 어제입니다."]]);
  session.turn = 2;
  session.labs[0].status = "preliminary";
  session.labs[0].note = "중간 결과";
  data.refresh(session, state, "case-020");
  const report = state.acquired.find(c => c.id === "report-0");
  assert.equal(report.turn,2);
  assert.equal(report.report.taken,1);
  assert.equal(report.report.answer,undefined);
  session.turn = 3;
  session.labs.push({ title: "검사", status: "done", taken: 3, text: "두 번째 검사" });
  const reopened = data.create(data.save(state));
  data.refresh(session, reopened, "case-020");
  assert.deepEqual(reopened.acquired.filter(item => item.report).map(item => [item.id,item.turn]), [["report-0",2],["report-1",3]]);
});
