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
