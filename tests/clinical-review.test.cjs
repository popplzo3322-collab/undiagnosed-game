const test = require("node:test");
const assert = require("node:assert/strict");
const review = require("../engine/clinical-review.js");
const core = require("../engine/core.js");
const { createStore } = require("../engine/progress.js");
function makeState(){
  return {turn:4,heard:new Set(["H-03"]),seen:new Set(["LAB-01","LAB-02"]),seenCT:true,abxTurn:2,sourceTurn:2,assessmentTrace:{complete:true,actions:[]}};
}
const stats={apSpent:13,testsOrdered:3,turnsPlayed:4};
test("two valid action orders receive equal grade; AP alone cannot improve grade",()=>{
  for(const ids of [["I-03","T-02"],["T-02","I-03"]]){
    const s=makeState();s.turn=1;review.record(s,ids[0],ids[0],2);s.turn=2;review.record(s,ids[1],ids[1],2);
    const r=review.assessCase001(s,"A",stats);
    assert.equal(r.grade,"S");assert.ok(r.goals.every(g=>g.done));
    assert.equal(r.route,ids[0]==="I-03"?"영상 확인 후 항균 치료":"항균 치료 후 영상 확인");
    assert.equal(review.assessCase001(s,"A",{...stats,apSpent:16}).grade,"S");
  }
});
test("adverse events cap assessment; death remains distinct from successful treatment",()=>{
  const s=makeState();
  assert.equal(review.assessCase001({...s,usedPen:true,shockResolved:true},"A",stats).grade,"B");
  assert.equal(review.assessCase001({...s,usedPen:true},"D-shock",stats).grade,"F");
  assert.equal(review.assessCase001(s,"A2",stats).grade,"A");
  assert.equal(review.assessCase001(s,"C",stats).grade,"B");
  assert.equal(review.assessCase001(s,"B",stats).grade,"C");
});
test("old checkpoint cannot invent a complete action trace",()=>{
  const s=makeState();delete s.assessmentTrace;s.events=[{turn:1,title:"기존 기록"}];
  review.record(s,"T-02","항균 치료",2);
  const r=review.assessCase001(s,"A2",stats);
  assert.equal(r.traceComplete,false);assert.equal(r.route,"진료 순서 분류 없음");assert.deepEqual(r.timeline,[{turn:1,label:"기존 기록"}]);
});
test("session completion forwards assessment once and store keeps best after a worse run",()=>{
  const data=new Map();
  const storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};
  const store=createStore(storage);
  const session=core.createSession({onComplete:r=>store.complete("case-001",r)});
  for(const ending of ["A","D"]){
    session.reset();session.spend(2,1);
    const assessment=review.assessCase001(makeState(),ending,session.summary());
    assert.equal(session.complete(ending,{assessment}),true);
    assert.equal(session.complete(ending,{assessment}),false);
  }
  const saved=createStore(storage).read().cases["case-001"];
  assert.equal(saved.plays,2);assert.equal(saved.clears,1);
  assert.equal(saved.bestAssessment.grade,"S");assert.equal(saved.lastAssessment.grade,"F");
});
