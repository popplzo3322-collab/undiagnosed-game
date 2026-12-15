const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");
const soundtrack = require("../engine/season1-bgm.js");
const source = fs.readFileSync(path.join(__dirname,"../engine/audio.js"),"utf8");
const sfxSource = fs.readFileSync(path.join(__dirname,"../game-sfx.js"),"utf8");

function transport() {
  const callbacks = new Map(), timers = new Map(), listeners = [], visits = [];
  let now = 0, id = 0, player;
  const loads = [];
  const settings = { bgmVolume: .6 };
  const sandbox = {
    UGSeasonMusic:soundtrack,
    UGProgress:{read: () => ({settings})},
    URL,
    location:{href:"https://qa.test/index.html",assign: href => visits.push(href)},
    document:{hidden:false,addEventListener() {}},
    addEventListener(name,fn) { if (name === "click") listeners.push(fn); },
    performance:{now: () => now},
    requestAnimationFrame(fn) { callbacks.set(++id,fn); return id; },
    cancelAnimationFrame(key) { callbacks.delete(key); },
    setTimeout(fn, duration) { timers.set(++id,{fn,at:now + duration}); return id; },
    clearTimeout(key) { timers.delete(key); },
    Audio:class {
      paused = true;
      ended = false;
      currentTime = 0;
      readyState = 4;
      HAVE_FUTURE_DATA = 3;
      handlers = new Map();
      constructor() { assert.equal(player,undefined); player = this; }
      set src(value) { loads.push(value); this.path = value; this.currentTime = 0; this.ended = false; }
      getAttribute() { return this.path; }
      addEventListener(name,fn) { this.handlers.set(name,fn); }
      play() { this.paused = false; this.handlers.get("playing")?.(); return Promise.resolve(); }
      pause() { this.paused = true; }
      end() { this.paused = this.ended = true; this.handlers.get("ended")?.(); }
    }
  };
  vm.runInNewContext(source,sandbox);
  function tick(ms) {
    now += ms;
    for (const [key,value] of timers) {
      if (value.at <= now) { timers.delete(key); value.fn(); }
    }
    const pending = [...callbacks];
    callbacks.clear();
    for (const [,fn] of pending) fn(now);
  }
  function follow(href, keys = {}) {
    const event = {button:0, ...keys, target:{closest: () => ({href})},
      preventDefault() { this.defaultPrevented = true; }};
    for (const handler of listeners) handler(event);
    return event.defaultPrevented;
  }
  return {audio:sandbox.UGAudio, settings, tick, loads, player:() => player, follow, visits};
}

test("Transitions dip to silence before changing the only media source", () => {
  const {audio,tick,player,loads} = transport();
  audio.setSeasonTrack("menu");
  assert.equal(player().volume,0);
  tick(250);
  assert.equal(player().volume,.3);
  tick(250);
  audio.setSeasonTrack("prologue");
  tick(200);
  assert.equal(player().volume,.3);
  assert.equal(loads.length,1);
  tick(200);
  assert.equal(player().volume,0);
  assert.match(player().path,/track-02\.mp3$/);
  tick(450);
  assert.equal(player().volume,.6);
});

test("Nested overlays restore offsets and rapid reversals do not reload the track", () => {
  const {audio,tick,player,loads} = transport();
  audio.setSeasonTrack("clinical");
  tick(350);
  player().currentTime = 12;
  audio.setScene("reasoning");
  tick(120);
  audio.setScene("clinical");
  tick(350);
  assert.equal(loads.length,1);
  assert.equal(player().currentTime,12);
  audio.setScene("reasoning");
  tick(300); tick(480);
  player().currentTime = 4;
  audio.setReference(true);
  tick(380);
  assert.equal(player().paused,true);
  audio.setReference(false);
  tick(480);
  assert.equal(player().currentTime,4);
  audio.setScene("clinical");
  tick(380); tick(350);
  assert.equal(player().currentTime,12);
});

test("Emergency report fallback, mute and completed one-shots preserve playback", () => {
  const {audio,tick,player,loads,settings} = transport();
  audio.setSeasonTrack("emergency-2");
  tick(200);
  player().currentTime = 6;
  audio.setFinalReport("diagnosis-emergency");
  assert.equal(loads.length,1);
  assert.equal(player().currentTime,6);
  audio.finishSeason("DECEASED");
  tick(400);
  settings.bgmVolume = 0;
  audio.apply();
  assert.equal(player().paused,true);
  assert.equal(player().muted,true);
  assert.match(player().path,/track-08\.mp3$/);
  settings.bgmVolume = .2;
  audio.apply();
  tick(850);
  assert.equal(player().volume,.2);
  assert.equal(player().paused,false);
  player().end();
  audio.setScene("reasoning",true);
  tick(480);
  audio.setScene("clinical",true);
  tick(380); tick(1000);
  assert.equal(player().paused,true);
  assert.equal(loads.filter(url => url.endsWith("track-08.mp3")).length,1);
});

test("Reset cancels an outstanding death transition and its silence timer", () => {
  const {audio,tick,player,loads} = transport();
  audio.setSeasonTrack("clinical");
  tick(350);
  audio.finishSeason("DECEASED");
  tick(400);
  audio.setSeasonTrack("prologue");
  tick(300); tick(450); tick(1000);
  assert.match(player().path,/track-02\.mp3$/);
  assert.equal(loads.some(url => url.endsWith("track-08.mp3")),false);
});

test("In-game links finish the fade before navigating, while modified and external clicks keep browser behavior", () => {
  const {audio,tick,follow,visits} = transport();
  audio.setSeasonTrack("menu");
  tick(500);
  assert.equal(follow("https://elsewhere.test/case002.html"),undefined);
  assert.equal(follow("https://qa.test/case002.html",{ctrlKey:true}),undefined);
  assert.equal(follow("https://qa.test/case002.html"),true);
  tick(200);
  assert.deepEqual(visits,[]);
  tick(200);
  assert.deepEqual(visits,["https://qa.test/case002.html"]);
});

test("A BGM transition and reasoning entry leave the alert voice on its separate effects channel", () => {
  const voices = [];
  const sandbox = {
    document:{getElementById() {},addEventListener() {}},
    addEventListener() {},
    AudioContext:class {
      createGain() { return {gain:{},connect() {}}; }
      createBuffer(...args) { return {getChannelData: () => new Float32Array(args[1])}; }
      createBufferSource() {
        const voice = {connect() {},start() {},stop() { this.stopped = true; }};
        voices.push(voice);
        return voice;
      }
    }
  };
  sandbox.window = sandbox;
  vm.runInNewContext(sfxSource,sandbox);
  const effects = sandbox.UGSFX;
  effects.begin();
  effects.cue("alert");
  const [alert] = voices;
  effects.setMusicMonitor(true);
  effects.setScene("reasoning");
  assert.equal(alert.stopped,undefined);
  effects.settings({sfxEnabled:false});
  assert.equal(alert.stopped,true);
});
