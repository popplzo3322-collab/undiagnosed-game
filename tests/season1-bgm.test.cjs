const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const { tracks, encounter } = require("../engine/season1-bgm.js");
const { contentTypes, isAsset } = require("../desktop/assets.cjs");

test("The soundtrack uses ten local MP3s and the intended loop settings", () => {
  const assets = Object.entries(tracks).filter(([, track]) => track.path);
  assert.equal(assets.length,10);
  assert.deepEqual(assets.filter(([, track]) => !track.loop).map(([key]) => key),
    ["prologue","survival","death"]);
  for (const [, track] of assets) {
    assert.equal(contentTypes[path.extname(track.path)],"audio/mpeg");
    assert.equal(isAsset(track.path),true);
    assert.ok(fs.statSync(path.resolve(__dirname,"..",track.path)).size > 1000);
  }
  assert.equal(tracks["diagnosis-emergency"].fallback, "emergency-2");
});

test("The report uses current warning conditions regardless of the ending or action phase", () => {
  const cases = [
    [1, {turn:4, shock:true}, {turn:4, shock:false}],
    [7, {turn:4,tx:{}}, {turn:4,tx:{handoff:4}}],
    [11, {turn:4,sbp:74,glucose:68}, {turn:4,sbp:96,glucose:76}],
    [12, {turn:4,gcs:9,spo2:92,k:2.8}, {turn:4,gcs:14,spo2:94,k:3.3}],
    [13, {turn:4,crash:true,airway:false}, {turn:4,crash:true,airway:true}],
    [14, {turn:4,crash:true,rescued:false}, {turn:4,crash:true,rescued:true}],
    [15, {turn:4,A:{crash:true,gcs:9},B:{}}, {turn:4,A:{crash:false,gcs:15},B:{}}],
    [17, {turn:2,t:{epi:1,support:1},needsRepeat:true}, {turn:2,t:{epi:1,support:1,repeat:2},needsRepeat:true}],
    [18, {turn:2,tension:true,t:{}}, {turn:2,tension:true,t:{drain:2}}],
    [19, {turn:2,critical:true,t:{}}, {turn:2,critical:true,t:{vent:2}}],
    [20, {turn:2,t:{air:1,blood:1}}, {turn:2,t:{air:1,blood:1,neuro:2}}]
  ];
  for (const [n, critical, stable] of cases) {
    const music = encounter("case-" + String(n).padStart(3,"0"));
    assert.equal(music.report({...critical,ended:true,outcome:"A"}),"diagnosis-emergency");
    assert.equal(music.report({...stable,ended:true,outcome:"F"}),"diagnosis");
  }
  assert.equal(encounter("case-016").report({turn:4,harm:true}),"diagnosis");
});

test("Only separate emergency episodes alternate, including restored and older checkpoints", () => {
  const patient = {turn:1};
  let music = encounter("case-001");
  assert.equal(music.update(patient),"clinical");
  patient.shock = true;
  assert.equal(music.update(patient),"emergency-1");
  patient.turn = 2;
  assert.equal(music.update(patient),"emergency-1");
  music = encounter("case-001",music.save());
  assert.equal(music.update(patient),"emergency-1");
  patient.shock = false;
  assert.equal(music.update(patient),"deterioration");
  music = encounter("case-001",music.save());
  patient.turn = 3;
  patient.shock = true;
  assert.equal(music.update(patient),"emergency-2");
  assert.equal(music.update({...patient,ended:true,shock:false}),"emergency-2");
  patient.shock = false;
  assert.equal(music.update(patient),"deterioration");
  patient.shock = true;
  assert.equal(music.update(patient),"emergency-1");
  assert.equal(encounter("case-001",undefined).update(patient),"emergency-1");
  assert.equal(encounter("case-001").update({turn:1,shock:false}),"clinical");
});

test("The original warnings distinguish deterioration from active emergencies", () => {
  const cases = [
    [2,{turn:3},"deterioration",{turn:4},"emergency-1"],
    [3,{turn:2,firstTurns:{t:{}}},"deterioration",{turn:3,firstTurns:{t:{}}},"emergency-1"],
    [4,{turn:2,t:new Set()},"deterioration",{turn:3,t:new Set()},"emergency-1"],
    [5,{turn:3,tx:{}},"deterioration",{turn:4,tx:{},harm:2},"deterioration"],
    [6,{turn:3},"deterioration",{turn:4},"deterioration"],
    [7,{turn:3,tx:{}},"deterioration",{turn:4,tx:{}},"emergency-1"],
    [8,{turn:3,severity:2,tx:{}},"deterioration",{turn:4,heartFailure:true,tx:{}},"emergency-1"],
    [9,{turn:2,met:36},"deterioration",{turn:3,met:42,crisis:true},"emergency-1"],
    [10,{turn:3,k:6},"deterioration",{turn:3,k:6.5,crisis:true},"emergency-1"]
  ];
  for (const [n, first, firstTrack, later, laterTrack] of cases) {
    const music = encounter("case-" + String(n).padStart(3,"0"));
    assert.equal(music.update(first),firstTrack);
    assert.equal(music.update(later),laterTrack);
  }
});
