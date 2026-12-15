/* UNDIAGNOSED SFX V2 — resynthesized from approved original preview WAVs.
 * Original synthesized tones; no external audio assets. 44.1 kHz.
 * Peak approximately 0.56 FS, preserving preview loudness.
 */
(function(){
"use strict";
let ctx=null,master=null,on=true,volume=1,active=false,lastTurn=null,lastBpm=null,priorityUntil=0, quiet=false;
let musicMonitor=false,alertVoice;
const voices=new Set(),monitors=new Set(),buffers=new Map(),RATE=44100;
try{on=localStorage.getItem("ug-sfx")!=="off"}catch(e){}
function stop(keepAlert=false){
 for(const voice of voices){
  if(keepAlert&&voice===alertVoice)continue;
  try{voice.stop()}catch(e){}
  voices.delete(voice);
 }
 monitors.clear();
 if(!keepAlert||!alertVoice){alertVoice=undefined;priorityUntil=0;}
}
function unlock(){if(!on||!active)return;try{const C=window.AudioContext||window.webkitAudioContext;if(!C)return;if(!ctx||ctx.state==="closed"){ctx=new C();master=ctx.createGain();master.gain.value=volume;master.connect(ctx.destination);buffers.clear()}if(ctx.state==="suspended")ctx.resume().catch(()=>{})}catch(e){}}
// Each note: offset seconds, fundamental Hz, duration, amplitude, release, exponential decay, harmonics.
const beep=[ [2,.162796] ],warning=[[3,.175],[5,.075]],chime=[[2,.21797],[3,.06408]];
const note=(at,f,d,a,r,dec,h)=>[at,f,d,a,r,dec,h];
const tracks={
alert:{duration:1.87,notes:[0,.7,1.4].flatMap(at=>[note(at,740,.16,.622184,.064,0,warning),note(at+.19,988,.16,.622184,.064,0,warning)])},
result:{duration:.68,notes:[note(0,740,.16,.4277,.064,9.616,chime),note(.14,1109,.42,.427702,.075,3.6633,chime),note(.14,1479,.32,.132203,.075,4.8079,chime)]},
assignment:{duration:.46,notes:[note(0,660,.12,.23,.035,5,beep),note(.14,880,.26,.25,.064,5,chime)]},
achievement:{duration:1.44,notes:[note(0,523.25,.20,.302666,.075,7.6931,chime),note(.18,659.25,.20,.302664,.075,7.6930,chime),note(.36,783.99,.23,.302665,.075,6.6897,chime),note(.57,1046.5,.75,.295943,.075,2.0515,chime),note(.57,659.25,.65,.134521,.075,2.3670,chime),note(.57,783.99,.65,.134521,.075,2.3670,chime)]}
};
function makeTrack(key,spec){if(buffers.has(key))return buffers.get(key);const buf=ctx.createBuffer(1,Math.round(spec.duration*RATE),RATE),out=buf.getChannelData(0);for(const [at,f,d,a,r,dec,h] of spec.notes){const start=Math.floor(at*RATE),length=Math.floor(d*RATE),omega=2*Math.PI*f;for(let i=0;i<length&&start+i<out.length;i++){const t=i/RATE,env=Math.max(0,Math.min(1,t/.009,(d-t)/r))*Math.exp(-dec*t);let wave=Math.sin(omega*t);for(const [k,v] of h)wave+=v*Math.sin(k*omega*t);out[start+i]+=a*env*wave}}// preview is normalized near .56; keep safe headroom on polyphonic cues.
let peak=0;for(const x of out)peak=Math.max(peak,Math.abs(x));if(peak>.565){const scale=.56/peak;for(let i=0;i<out.length;i++)out[i]*=scale}
if(buffers.size>=32)buffers.delete(buffers.keys().next().value);buffers.set(key,buf);return buf}
function play(key,spec,interfaceCue=false){if((quiet&&!interfaceCue&&key!=="alert")||!on||!active||document.hidden)return;unlock();if(!ctx||!master)return;try{const o=ctx.createBufferSource();o.buffer=makeTrack(key,spec);o.connect(master);voices.add(o);if(key==="alert")alertVoice=o;if(key.startsWith("monitor:"))monitors.add(o);o.onended=()=>{voices.delete(o);monitors.delete(o);if(o===alertVoice)alertVoice=undefined;try{o.disconnect()}catch(e){}};o.start(ctx.currentTime+.025)}catch(e){}}
function monitor(bpm){const n=Number(bpm);if(musicMonitor||quiet||!on||!active||!Number.isFinite(n)||n<=0||Date.now()<priorityUntil)return;stop();const rate=Math.max(30,Math.min(200,n)),gap=60/rate,fast=rate>=100,count=fast?6:4,f=fast?1000:880,d=fast?.12:.15;play("monitor:"+rate,{duration:(count-1)*gap+d+.12,notes:Array.from({length:count},(_,i)=>note(i*gap,f,d,.53456,d*.4,0,beep))})}
function cue(k){if((quiet&&k!=="alert")||!active||!on||!tracks[k]||k==="result"&&Date.now()<priorityUntil)return;if(k==="assignment"){play(k,tracks[k]);return;}stop();priorityUntil=Date.now()+Math.ceil(tracks[k].duration*1000);play(k,tracks[k])}
function setMusicMonitor(covered){
 if(covered&&!musicMonitor){for(const voice of monitors){try{voice.stop()}catch(e){}}monitors.clear();}
 musicMonitor=covered;
}
function observe(turn,bpm,ended){const changed=lastTurn!==turn;lastTurn=turn;lastBpm=bpm;if(ended)return;if(changed&&active)monitor(bpm)}
function begin(){active=true;unlock();monitor(lastBpm)}
function reset(){active=false;lastTurn=null;lastBpm=null;stop()}
function ending(grade){if(!active)return;stop();if(grade==="A")cue("achievement")}
function log(title,body,tone){if(tone==="alert"){cue("alert");return}const t=String(title),b=String(body);if(/검체가 접수되었습니다|검사 결과를 기다|결과 보고를 기다|의뢰되었습니다|회신 대기|결과 대기/.test(b)&&!/결과.*도착/.test(b))return;if(/^(LAB-|X-|검사[ ·]|전문검사|외부 전문검사|동물병원 전문검사 결과|검사실 추가 보고|영상검사 연계 회신|결과 회신)|배양 중간 보고|동정 결과 도착|감수성 결과 도착/.test(t))cue("result")}
function sync(){const b=document.getElementById("ugSoundToggle");if(b){b.textContent=on?(b.dataset.onLabel||"효과음 ON"):(b.dataset.offLabel||"효과음 OFF");b.setAttribute("aria-pressed",String(on))}}
function settings({sfxEnabled=on,sfxVolume=volume}={}){
 on=sfxEnabled;volume=sfxVolume;if(master)master.gain.value=volume;if(!on)stop();sync();
}
function toggle(){
 const next=!on;
 if(window.UGProgress&&!window.UGProgress.settings({sfxEnabled:next}))return;
 try{localStorage.setItem("ug-sfx",next?"on":"off")}catch(e){}
 settings({sfxEnabled:next});
 if(on&&active){unlock();cue("result")}
}
function attach(){const b=document.getElementById("ugSoundToggle");if(b){b.onclick=toggle;sync()}}
document.addEventListener("visibilitychange",()=>{if(document.hidden)stop()});window.addEventListener("pagehide",reset);
function setScene(next,ended){quiet=next==="reasoning";if(quiet)stop(true);else if(!ended)monitor(lastBpm)}
const uiFrequencies={
  "room-enter":340,"room-exit":290,"room-card-inspect":475,"room-paper":365,"room-note-pin":470,
  "room-card-move":315,"room-link-create":520,"room-link-delete":265,
  "book-open":355,"book-close":275,"page":400,"page-back":325,
  "diagnostic-write":395,"signature":310,"diagnostic-submit":540
};
let pageVariant=0;
function interfaceSound(event){
 const base=uiFrequencies[event];if(!base)return;
 const f=base+(/^page/.test(event)?(pageVariant++ % 4)*22:0);
 const key="ui:"+f;
 play(key,{duration:.13,notes:[note(0,f,.12,.10,.08,11,[[2,.08]])]},true);
}
window.UGSFX={setScene,setMusicMonitor,begin,reset,observe,log,ending,attach,settings,cue,interface:interfaceSound};
attach();
})();
