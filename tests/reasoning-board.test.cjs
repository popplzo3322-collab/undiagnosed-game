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
