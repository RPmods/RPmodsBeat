/* Presentation helpers. Never alter gameplay timing or scoring. */
(function(root){
'use strict';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function median(values){const s=[...values].sort((a,b)=>a-b),m=Math.floor(s.length/2);return s.length%2?s[m]:(s[m-1]+s[m])/2;}
function calibration(values){
 const v=values.filter(Number.isFinite);if(v.length<8)return null;
 const center=median(v),spread=median(v.map(x=>Math.abs(x-center)));
 if(spread>55)return {stable:false,spread,offset:null,count:v.length};
 return {stable:true,spread,offset:clamp(Math.round(center/5)*5,-200,200),clipped:Math.abs(center)>200,count:v.length};
}
const beat={start:.8,interval:.65,warmup:3,count:16};
function tapAt(time,seen){const i=Math.round((time-beat.start)/beat.interval),delta=(time-beat.start-i*beat.interval)*1000;if(i<beat.warmup||i>=beat.warmup+beat.count||seen.has(i)||Math.abs(delta)>250)return null;return {i,delta};}
function wav(){
 const rate=22050,duration=beat.start+(beat.warmup+beat.count)*beat.interval+.35,count=Math.ceil(rate*duration),buf=new ArrayBuffer(44+count*2),v=new DataView(buf);
 const str=(at,s)=>{for(let i=0;i<s.length;i++)v.setUint8(at+i,s.charCodeAt(i));};
 str(0,'RIFF');v.setUint32(4,36+count*2,true);str(8,'WAVE');str(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,rate,true);v.setUint32(28,rate*2,true);v.setUint16(32,2,true);v.setUint16(34,16,true);str(36,'data');v.setUint32(40,count*2,true);
 for(let b=0;b<beat.warmup+beat.count;b++){const start=Math.round((beat.start+b*beat.interval)*rate),n=Math.floor(.065*rate);for(let i=0;i<n;i++){const amp=Math.sin(Math.PI*i/n)**2*.32;v.setInt16(44+2*(start+i),Math.round(Math.sin(2*Math.PI*(b<beat.warmup?520:880)*i/rate)*amp*32767),true);}}
 return buf;
}
function createAdaptive(){
 let last=null,samples=[],slow=0,good=0,tier=0,actors=new WeakMap();
 function reset(){last=null;samples=[];slow=good=tier=0;actors=new WeakMap();}
 function frame(now,enabled){
  if(!enabled){if(last!==null||tier)reset();return 0;}
  if(last!==null){const gap=now-last;if(gap<=0||gap>500){samples=[];slow=good=0;}else samples.push(gap);}
  last=now;
  if(samples.length>=45){
   const p95=[...samples].sort((a,b)=>a-b)[Math.ceil(samples.length*.95)-1];samples=[];
   if(p95>33){slow++;good=0;}else if(p95<29){good++;slow=0;}else slow=good=0;
   if(slow>=2){tier=Math.min(2,tier+1);slow=0;}
   if(good>=3){tier=Math.max(0,tier-1);good=0;}
  }
  return tier;
 }
 function allow(actor,time){if(!tier)return true;const prev=actors.get(actor),step=tier===1?1/30:1/20;if(prev===undefined||time<prev||time-prev>=step-.001){actors.set(actor,time);return true;}return false;}
 return {frame,allow,reset,tier:()=>tier};
}
// The AI♡SCREAM interlude crosses 2:40 on every difficulty. Resolve it
// once per exclusion list, without editing the shared chart or its hash.
const interludes=new WeakMap();
function aiInterlude(excluded){
 if(!interludes.has(excluded)){
  const span=excluded.find(([a,b])=>a<=160&&b>=160&&b-a>=10);
  interludes.set(excluded,span?[span]:[]);
 }
 return interludes.get(excluded);
}
// Audio-clock presentation only. A rest must leave room for the fade and the full note runway.
function hudPresentation({raw,songId,excluded,start,rests,first,next,ahead,offset=0,enabled,hold=false}){
 const lead=ahead+.60, firstRaw=Number.isFinite(first)?first+offset:Infinity;
 const nextRaw=Number.isFinite(next)?next+offset:Infinity;
 const returnAt=(end,note)=>Math.min(end-1.10,note-lead);
 const opening=enabled&&rests.find(([a,b])=>a-start<=2.2&&a>=start&&b-a>=3.5&&firstRaw>=b-.20&&returnAt(b,firstRaw)>start);
 const showAt=songId==='unity'?4:opening?Math.max(start,returnAt(opening[1],Math.min(firstRaw,nextRaw))):Math.max(0,Math.min(start,firstRaw-lead));
 const showHud=raw>=showAt;
 if(!showHud||hold)return {showHud,cinematic:false,returning:false};
 // This rest also runs in audio-only play. Other songs keep their video policy.
 const ai=songId==='aiscream'&&excluded?aiInterlude(excluded):null;
 const inBreak=ai?.length&&raw>=ai[0][0]&&raw<ai[0][1]+.10;
 if(!enabled&&!inBreak)return {showHud,cinematic:false,returning:false};
 for(const span of inBreak?ai:rests){
  const [a,b]=span;if(span===opening||b-a<3.5||raw<a||raw>=b+.10)continue;
  const end=returnAt(b,nextRaw);
  // Do not begin a hide if there is insufficient time to make it useful.
  if(end-a<1.25)return {showHud,cinematic:false,returning:false};
  return {showHud,cinematic:raw<end,returning:raw>=end};
 }
 return {showHud,cinematic:false,returning:false};
}
// Practice uses a private route; no chart, rank, or wallet mutation.
function practiceSegment(notes,start,end,rate,duration){
 if(![.75,.85,1].includes(rate)||![start,end,duration].every(Number.isFinite)||start<0||end>duration||end-start<3)return null;
 const route=notes.filter(n=>n.t>=start&&n.t+(n.hold||0)<=end);
 if(!route.length)return null;
 return {start,end,rate,route,playFrom:Math.max(0,Math.min(start,route[0].t-2.4)),playUntil:Math.min(duration,end+.45)};
}
function performanceSummary(events,noteCount,duration){
 const weights={perfect:1,great:.8,good:.5,miss:0},bins=Array.from({length:16},()=>({count:0,value:0}));
 let early=0,late=0,center=0,miss=0,perfect=0,assisted=0,judged=0,total=0;
 const deltas=[];
 for(const e of events){
  if(!Object.hasOwn(weights,e.g))continue;judged++;total+=weights[e.g];if(e.g==='miss')miss++;if(e.g==='perfect')perfect++;if(e.assisted)assisted++;
  if(Number.isFinite(e.t)&&duration>0){const b=bins[clamp(Math.floor(e.t/duration*bins.length),0,bins.length-1)];b.count++;b.value+=weights[e.g];}
  if(!e.assisted&&e.g!=='miss'&&Number.isFinite(e.delta)){const ms=e.delta*1000;deltas.push(ms);if(ms< -15)early++;else if(ms>15)late++;else center++;}
 }
 const complete=noteCount>0&&judged===noteCount,accuracy=judged?total/judged*100:0;
 return {early,late,center,miss,perfect,assisted,judged,accuracy,median:deltas.length?Math.round(median(deltas)):null,award:complete&&!assisted&&!miss?(perfect===noteCount?'ALL PERFECT':'FULL COMBO'):'',rank:!complete?'—':accuracy>=99?'S+':accuracy>=95?'S':accuracy>=90?'A':accuracy>=80?'B':accuracy>=70?'C':'D',bins:bins.map(b=>b.count?Math.round(b.value/b.count*100):null)};
}
// Change lane assignment only at safe boundaries. Preserve times, holds and simultaneous chords.
function randomRoute(notes,random=Math.random){
 const lanes=['left','up','down','right'];let map=lanes,until=-Infinity;
 return notes.map((n,i)=>{
  if((i===0||n.t!==notes[i-1].t)&&n.t>until+.001){
   const next=[...lanes];for(let j=next.length-1;j>0;j--){const k=Math.min(j,Math.floor(random()*(j+1)));[next[j],next[k]]=[next[k],next[j]];}
   if(next.every((d,j)=>d===map[j]))next.push(next.shift());
   map=next;
  }
  if(n.hold>0)until=Math.max(until,n.t+n.hold);
  return {...n,d:map[lanes.indexOf(n.d)]||n.d};
 });
}
// Piecewise-linear speed curve with a continuous integrated visual clock.
// Positive velocity keeps every note moving forward and crossing its original timestamp.
function scrollCurve(mode,duration,random=Math.random,expert=false){
 if(!['wave','random'].includes(mode)||!(duration>0))return null;
 const points=[{t:0,v:1,a:0}];
 if(expert&&duration>=20){
  // The last playable third alternates slow, baseline and fast; changes are continuous.
  const profile=[[.18,1],[.34,1.12],[.48,1.25],[.58,1.08],[.66,.86],[.71,1.02],[.77,1.42],[.81,.88],[.85,1.12],[.90,1.56],[.94,1.72],[.97,1.82],[1,1.90]];
  for(const [p,v] of profile){const jitter=mode==='random'&&p>.18?(random()-.5)*.12:0;points.push({t:duration*p,v:clamp(v+jitter,.84,1.96)});}
 }else if(mode==='wave'){
  for(const [p,v] of [[.25,1],[.48,.90],[.66,1.08],[.82,1.24],[1,1.18]])points.push({t:duration*p,v});
 }else{
  for(let t=12;t<duration;t+=12+random()*9)points.push({t,v:.88+random()*.36});
  points.push({t:duration,v:.88+random()*.36});
 }
 for(let i=1;i<points.length;i++){const p=points[i-1],q=points[i];q.a=p.a+(q.t-p.t)*(p.v+q.v)/2;}
 function sample(t){
  if(t<=0)return {a:t,v:1};
  let i=1;while(i<points.length&&t>points[i].t)i++;
  if(i===points.length){const p=points.at(-1);return {a:p.a+(t-p.t)*p.v,v:p.v};}
  const p=points[i-1],q=points[i],d=t-p.t,slope=(q.v-p.v)/(q.t-p.t);
  return {a:p.a+p.v*d+slope*d*d/2,v:p.v+slope*d};
 }
 return {position:t=>sample(t).a,rate:t=>sample(t).v,min:expert&&duration>=20?.84:.88,max:expert&&duration>=20?1.96:1.24};
}
// Choose the playable span, not the trailing music video or song duration.
function expertFlow(notes,mode='wave',random=Math.random){
 if(!notes.length)return {curve:null,origin:0};
 const origin=notes[0].t,finish=notes.reduce((end,n)=>Math.max(end,n.t+(n.hold||0)),origin);
 return {curve:scrollCurve(mode,finish-origin,random,true),origin};
}
// Fixed accents selected from the original chart, never randomized by the current run.
function markRush(notes,diff,original,competitive=false){
 if(diff==='easy'||!['normal','hard'].includes(diff))return notes;
 const targets=new Map(),groups=[],expert=diff==='hard';
 for(const n of original){const g=groups.at(-1);if(g&&g.t===n.t)g.notes.push(n);else groups.push({t:n.t,notes:[n]});}
 let last=-Infinity;
 const first=groups[0]?.t||0,span=Math.max(1,(groups.at(-1)?.t||first)-first);
 for(let i=3;i<groups.length-2;i++){
  const g=groups[i],prev=groups[i-1],next=groups[i+1],gap=g.t-Math.max(...prev.notes.map(n=>n.t+(n.hold||0)));
  const section=Math.min(3,Math.floor(4*(g.t-first)/span));
  const stride=expert?(competitive?[10,7,4,3]:[13,9,6,4])[section]:17;
  const spacing=expert?(competitive?[3.8,2.6,1.75,1.25]:[4.5,3.2,2.4,1.65])[section]:8;
  if(i%stride!==0||g.t-last<spacing||gap<(expert?.16:.30)||next.t-g.t<(expert?.15:.20)||g.notes.some(n=>n.hold)||g.notes.length>1)continue;
  const following=[];
  for(let j=i+1;j<groups.length&&groups[j].t-g.t<.45;j++)following.push(groups[j]);
  if(following.some(q=>q.notes.some(n=>n.d===g.notes[0].d)))continue;
  targets.set(g.t,expert?(competitive?[1.48,1.57,1.67,1.77][section]:1.65):1.4);last=g.t;
 }
 for(const n of notes)if(!n.hold&&targets.has(n.t))n.rush=targets.get(n.t);
 return notes;
}
function titleLetters(text,random=Math.random){
 const words=text.split(/(\s+)/u),count=words.reduce((n,w)=>n+(/^\s+$/u.test(w)?0:Array.from(w).length),0),order=Array.from({length:count},(_,i)=>i);
 for(let i=order.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[order[i],order[j]]=[order[j],order[i]];}
 let cursor=0;return words.map(word=>/^\s+$/u.test(word)?{space:word}:{chars:Array.from(word,ch=>({ch,delay:order[cursor++]*Math.min(28,420/Math.max(1,count-1))}))});
}
function songPaths(id){const prefix=id==='aiscream'||id==='nakano'?'assets/'+id+'/':'assets/levels/'+id+'/';return {audio:prefix+'song.mp3',lite:prefix+'background-lite.mp4',hd:prefix+'background.mp4'};}
function cacheLabel(id,files){const p=songPaths(id),paths=new Set(files.map(f=>f.path));return !paths.has(p.audio)?'Sin audio guardado':paths.has(p.lite)&&paths.has(p.hd)?'Audio · Lite · HD':paths.has(p.hd)?'Audio · HD':paths.has(p.lite)?'Audio · Lite':'Solo audio';}
const api={median,calibration,beat,tapAt,wav,createAdaptive,songPaths,cacheLabel,hudPresentation,practiceSegment,performanceSummary,randomRoute,scrollCurve,expertFlow,markRush,titleLetters};
if(typeof module==='object'&&module.exports){module.exports=api;return;}
root.RPBRhythmTools=api;

// Personal result report, independent of economy and official leaderboards.
const boardKey='rpb.board.preferences.v1';let boardPrefs={};
try{const stored=JSON.parse(localStorage.getItem(boardKey)||'{}');if(stored&&typeof stored==='object'&&!Array.isArray(stored))boardPrefs=stored;}catch{}
const boardDevice=()=>document.documentElement.dataset.device==='mobile'?'mobile':'pc';
const boardValue=()=>{const p=boardPrefs[boardDevice()]||{};return {size:clamp(Number(p.size)||100,70,100),opacity:clamp(Number(p.opacity)||100,55,100)};};
function syncBoard(){const v=boardValue(),game=document.getElementById('game'),size=document.getElementById('rpbBoardSize'),opacity=document.getElementById('rpbBoardOpacity');if(!game||!size||!opacity)return;size.value=v.size;opacity.value=v.opacity;game.style.setProperty('--rpb-board-opacity',v.opacity+'%');game.dataset.rpbBoardCustom=String(v.opacity!==100);}
for(const [id,key] of [['rpbBoardSize','size'],['rpbBoardOpacity','opacity']])document.getElementById(id)?.addEventListener('input',e=>{boardPrefs[boardDevice()]={...boardValue(),[key]:Number(e.target.value)};try{localStorage.setItem(boardKey,JSON.stringify(boardPrefs));}catch{}syncBoard();});
new MutationObserver(syncBoard).observe(document.documentElement,{attributes:true,attributeFilter:['data-device']});syncBoard();
root.RPBEvolution={boardScale:()=>boardValue().size/100,prepareTitle(intro){
 const h=intro.querySelector('h1'),name=h.textContent;h.replaceChildren();h.setAttribute('aria-label',name);
 if(matchMedia('(prefers-reduced-motion: reduce)').matches){h.textContent=name;return;}
 for(const part of titleLetters(name)){
  if(part.space){h.append(document.createTextNode(part.space));continue;}
  const word=document.createElement('span');word.className='rpb-title-word';word.setAttribute('aria-hidden','true');
  for(const {ch,delay} of part.chars){const letter=document.createElement('span');letter.className='rpb-title-letter';letter.textContent=ch;letter.style.setProperty('--letter-delay',delay+'ms');word.append(letter);}
  h.append(word);
 }
},renderResult(events,noteCount,duration){
 const box=document.getElementById('rpbResultAnalysis');if(!box)return;
 const stats=performanceSummary(events,noteCount,duration);
 box.replaceChildren();box.open=false;
 const make=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
 box.append(make('summary','Análisis personal'+(stats.award?' · '+stats.award:'')));
 const row=make('div',undefined,'rpb-result-stats');
 const data=[['Rango',stats.rank],['Temprano',stats.early],['A tiempo',stats.center],['Tarde',stats.late],['Desvío típico',stats.median===null?'Sin datos':(stats.median>0?'+':'')+stats.median+' ms']];
 for(const [label,value] of data){const item=make('div');item.append(make('small',label),make('strong',String(value)));row.append(item);}
 box.append(row);
 const graph=make('div',undefined,'rpb-result-bars');graph.setAttribute('role','img');graph.setAttribute('aria-label','Precisión por tramo de canción');
 for(const [i,value] of stats.bins.entries()){const b=make('span');b.style.setProperty('--accuracy',String(value??0)+'%');b.dataset.empty=String(value===null);b.title='Tramo '+(i+1)+': '+(value===null?'sin notas':value+'%');graph.append(b);}
 box.append(graph,make('small',stats.median===null?'No hay tiempos de pulsación disponibles para este resultado.':'Desvíos menores o iguales a 15 ms cuentan como a tiempo. Las notas asistidas no otorgan distintivos.'));
}};

const controller=createAdaptive(),key='rpb.adaptive.secondary.v1',box=document.getElementById('rpbAdaptiveMotion');
let prefs={};try{prefs=JSON.parse(localStorage.getItem(key)||'{}')||{};}catch{}
const device=()=>document.documentElement.dataset.device==='mobile'?'mobile':'pc';
function enabled(){const d=device();return typeof prefs[d]==='boolean'?prefs[d]:true;}
function sync(){if(box)box.checked=enabled();controller.reset();}
box?.addEventListener('change',()=>{prefs[device()]=box.checked;try{localStorage.setItem(key,JSON.stringify(prefs));}catch{}controller.reset();});
new MutationObserver(sync).observe(document.documentElement,{attributes:true,attributeFilter:['data-device']});
document.addEventListener('visibilitychange',()=>controller.reset());sync();
root.RPBAdaptiveMotion={frame:()=>controller.frame(performance.now(),enabled()),allow:(actor,time)=>controller.allow(actor,time),reset:controller.reset,tier:controller.tier};
})(globalThis);
