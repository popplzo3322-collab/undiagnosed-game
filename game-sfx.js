/* Original synthesized game sounds; no external audio assets. */
(function(){
"use strict";
let ctx=null,master=null,on=true,volume=.6,active=false,lastTurn=null,lastBpm=null,priorityUntil=0;
const voices=new Set();
try{on=localStorage.getItem("ug-sfx")!=="off"}catch(e){}
function stop(){for(const o of voices){try{o.stop()}catch(e){}}voices.clear();priorityUntil=0}
function unlock(){if(!on||!active)return;try{const C=window.AudioContext||window.webkitAudioContext;if(!C)return;if(!ctx||ctx.state==="closed"){ctx=new C();master=ctx.createGain();master.gain.value=volume;master.connect(ctx.destination)}if(ctx.state==="suspended")ctx.resume().catch(()=>{})}catch(e){}}
function play(seq){if(!on||!active||document.hidden)return;unlock();if(!ctx||!master)return;try{const base=ctx.currentTime+.025;for(const [offset,hz,duration,level,type] of seq){const at=base+offset,o=ctx.createOscillator(),v=ctx.createGain();o.type=type;o.frequency.setValueAtTime(hz,at);v.gain.setValueAtTime(0,at);v.gain.linearRampToValueAtTime(level,at+.008);v.gain.setValueAtTime(level,at+Math.max(.008,duration-.035));v.gain.linearRampToValueAtTime(0,at+duration);o.connect(v);v.connect(master);voices.add(o);o.onended=()=>{voices.delete(o);try{o.disconnect();v.disconnect()}catch(e){}};o.start(at);o.stop(at+duration+.01)}}catch(e){}}
const tracks={alert:[[0,740,.12,.14,"triangle"],[.17,988,.12,.14,"triangle"],[.43,740,.12,.14,"triangle"],[.60,988,.12,.14,"triangle"]],result:[[0,660,.085,.13,"sine"],[.105,990,.13,.11,"sine"]],achievement:[[0,523.25,.14,.13,"sine"],[.13,659.25,.14,.13,"sine"],[.26,783.99,.16,.13,"sine"],[.41,1046.5,.34,.13,"sine"]]};
function monitor(bpm){const n=Number(bpm);if(!on||!active||!Number.isFinite(n)||n<=0||Date.now()<priorityUntil)return;stop();const gap=60/Math.max(30,Math.min(200,n));play([0,1,2].map(i=>[i*gap,880,.075,.12,"sine"]))}
function cue(k){if(!active||!on||!tracks[k]||k==="result"&&Date.now()<priorityUntil)return;stop();if(k==="alert"||k==="achievement")priorityUntil=Date.now()+900;else priorityUntil=Date.now()+300;play(tracks[k])}
function observe(turn,bpm,ended){const changed=lastTurn!==turn;lastTurn=turn;lastBpm=bpm;if(ended){return}if(changed&&active)monitor(bpm)}
function begin(){active=true;unlock();monitor(lastBpm)}
function reset(){active=false;lastTurn=null;lastBpm=null;stop()}
function ending(grade){if(!active)return;stop();if(grade==="A")cue("achievement")}
function log(title,body,tone){if(tone==="alert"){cue("alert");return}const t=String(title),b=String(body);if(/검체가 접수되었습니다|검사 결과를 기다|결과 보고를 기다|의뢰되었습니다/.test(b)&&!/결과.*도착/.test(b))return;if(/^(LAB-|X-|검사[ ·]|전문검사|외부 전문검사|동물병원 전문검사 결과|검사실 추가 보고|영상검사 연계 회신)|배양 중간 보고|동정 결과 도착|감수성 결과 도착/.test(t))cue("result")}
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
window.UGSFX={begin,reset,observe,log,ending,attach,settings,cue};
attach();
})();