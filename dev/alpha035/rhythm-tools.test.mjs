import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
const require=createRequire(import.meta.url),T=require('./rhythm-tools.js'),manifest=require('./media-manifest.js');
assert.equal(T.calibration([30,35,40,35,35,40,35,240]).offset,35);
assert.equal(T.calibration([-32,-35,-40,-35,-35,-30,-35,-240]).offset,-35);
assert.equal(T.calibration([1,2]),null);
assert.equal(T.calibration([-200,-150,-100,-50,50,100,150,200]).stable,false);
assert.equal(T.calibration(Array(8).fill(230)).clipped,true);
let seen=new Map();assert.equal(T.tapAt(T.beat.start,seen),null);
const when=T.beat.start+3*T.beat.interval+.035,hit=T.tapAt(when,seen);
assert.equal(hit.i,3);assert.ok(Math.abs(hit.delta-35)<.01);seen.set(hit.i,hit.delta);assert.equal(T.tapAt(when,seen),null);
assert.equal(new TextDecoder().decode(T.wav().slice(0,4)),'RIFF');
const c=T.createAdaptive();let now=0;for(let i=0;i<92;i++){now+=50;c.frame(now,true)}assert.equal(c.tier(),1);
const actor={};assert.ok(c.allow(actor,1));assert.equal(c.allow(actor,1.01),false);assert.ok(c.allow(actor,1.04));assert.ok(c.allow(actor,.5));
for(let i=0;i<92;i++){now+=50;c.frame(now,true)}assert.equal(c.tier(),2);
for(let i=0;i<190;i++){now+=16;c.frame(now,true)}assert.equal(c.tier(),1);
c.frame(now,false);assert.equal(c.tier(),0);assert.ok(c.allow(actor,1));
for(const id of ['aiscream','nakano','asphyxia-co-shu-nie','yokai-watch-ed-1','unity','dreamers','hana-ni-natte']){const p=T.songPaths(id);for(const file of Object.values(p))assert.ok(manifest[file],file);assert.equal(T.cacheLabel(id,[{path:p.audio},{path:p.lite}]),'Audio · Lite');}
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8'),html=read('../../index.html');
assert.equal(html,read('../../alpha035.html'));assert.match(html,/data-release="0.35.1"/);assert.match(html,/data-release="0.35-cache"/);assert.match(html,/data-release="0.35-chords"/);assert.equal((html.match(/<span>Actual<\/span>/g)||[]).length,1);
for(const id of ['rpbSongSearch','rpbSongFilter','rpbSongFavorite','rpbDownloads','rpbCalibration','rpbAdaptiveMotion'])assert.equal(html.split('id="'+id+'"').length,2,id);
console.log('PASS calibration, generated WAV, adaptive hysteresis, media paths and release history');

// Real opening data plus synthetic short/long rest and calibration cases.
const levels=JSON.parse(read('../../levels.js').trim().replace(/^window\.CHERRY_LEVELS=/,'').replace(/;$/,''));
levels.push(...require('./trio.js'));
const nakano=levels.find(x=>x.id==='nakano').chart;
for(const d of ['easy','normal','hard']){
 const timing=nakano.timing[d],first=nakano.charts[d][0].t;
 for(const ahead of [1.25/.85,1.25/1.5])for(const offset of [-.2,0,.2]){
  const params={start:timing.introEnd,rests:timing.cinematicRests,first,next:first,ahead,offset,enabled:true};
  assert.equal(T.hudPresentation({...params,raw:0.5}).showHud,false,d);
  assert.equal(T.hudPresentation({...params,raw:timing.cinematicRests[0][0]-.01}).showHud,false,d);
  const restored=T.hudPresentation({...params,raw:first+offset-ahead-.55});
  assert.equal(restored.showHud,true,d);assert.equal(restored.cinematic,false,d);
 }
}
const hud={start:0,rests:[[5,7],[10,14],[20,25]],first:1,next:15,ahead:1.47,enabled:true};
assert.equal(T.hudPresentation({...hud,raw:5.5}).cinematic,false);
assert.equal(T.hudPresentation({...hud,raw:10.2}).cinematic,true);
assert.equal(T.hudPresentation({...hud,raw:12.95}).cinematic,false);
assert.equal(T.hudPresentation({...hud,raw:12.95}).returning,true);
assert.equal(T.hudPresentation({...hud,raw:10.2,hold:true}).cinematic,false);
assert.equal(T.hudPresentation({...hud,raw:10.2,enabled:false}).cinematic,false);
assert.equal(T.hudPresentation({...hud,raw:20,next:20.3}).cinematic,false);
assert.equal(T.hudPresentation({...hud,raw:22.8,next:25,offset:-.2}).cinematic,false);
console.log('PASS cinematic HUD opening, short rests and safe return lead');

const ai=levels.find(x=>x.id==='aiscream').chart;
for(const d of ['easy','normal','hard']){
 const first=ai.charts[d][0].t,ahead=1.25/.85,offset=-.2;
 assert.equal(T.hudPresentation({raw:first+offset-ahead-.55,start:ai.timing[d].introEnd,rests:[],first,next:first,ahead,offset,enabled:true}).showHud,true,d);
}

// Use the actual normal and expanded Expert routes, including the early
// post-break note at 166.860. Exercise video disabled and calibration extremes.
const expert=require('./expert-routes.js').expand('aiscream',ai);
for(const [chart,d] of [[ai,'easy'],[ai,'normal'],[ai,'hard'],[expert,'hard']]){
 const timing=chart.timing[d],route=chart.charts[d],next=route.find(n=>n.t>160).t;
 const [begin,end]=timing.excluded.find(([a,b])=>a<160&&b>160);
 assert.ok(!route.some(n=>n.t<end&&n.t+(n.hold||0)>begin));
 for(const enabled of [true,false])for(const offset of [-.2,0,.2])for(const ahead of [.85,1.48,2.8]){
  const view=(raw,extra={})=>T.hudPresentation({songId:'aiscream',excluded:timing.excluded,raw,start:timing.introEnd,
   rests:timing.cinematicRests,first:route[0].t,next,ahead,offset,enabled,...extra});
  assert.equal(view(begin-.01).cinematic,false);
  assert.equal(view(160).cinematic,true);
  assert.equal(view(160,{hold:true}).cinematic,false);
  assert.equal(view(160,{songId:'nakano'}).cinematic,false);
  assert.equal(view(160,{next:160.1}).cinematic,false);
  assert.equal(view(next+offset-ahead-.50).cinematic,false);
  assert.equal(view(end-.2).returning,true);
  assert.equal(view(end+.2).returning,false);
  assert.equal(view(90).cinematic,false);
 }
}
console.log('PASS AI♡SCREAM interlude and runway return on all arrangements');

const testNotes=[{t:2,d:'left'},{t:4,d:'up',hold:2},{t:5,d:'right'},{t:8,d:'down'}];
assert.equal(T.practiceSegment(testNotes,3,5,.75,10),null); // segment too short
const segment=T.practiceSegment(testNotes,3,7,.75,10);
assert.deepEqual(segment.route.map(n=>n.t),[4,5]);assert.equal(segment.playFrom,1.6);assert.equal(segment.playUntil,7.45);
assert.equal(T.practiceSegment(testNotes,0,10,2,10),null);
assert.equal(T.practiceSegment(testNotes,0,11,1,10),null);
assert.equal(T.practiceSegment(testNotes,4.5,7.5,1,10).route.length,1);
const stats=T.performanceSummary([{t:1,g:'perfect',delta:-.02},{t:2,g:'great',delta:.03},{t:3,g:'perfect',delta:0}],3,16);
assert.equal(stats.award,'FULL COMBO');assert.equal(stats.early,1);assert.equal(stats.late,1);assert.equal(stats.center,1);assert.equal(stats.median,0);
assert.equal(T.performanceSummary([{t:1,g:'perfect',delta:0}],1,2).award,'ALL PERFECT');
assert.equal(T.performanceSummary([{t:1,g:'perfect',assisted:true,delta:0}],1,2).award,'');
assert.equal(T.performanceSummary([{t:1,g:'perfect'}],2,2).award,'');
console.log('PASS practice range isolation and performance analysis');

assert.match(html,/data-release="0.36"/);
for(const id of ['rpbRandomLanes','rpbScrollMode','rpbChallengeGo','rpbScrollRate'])assert.equal(html.split('id="'+id+'"').length,2,id);
const rng=seed=>()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
const schema=require('../../chart-schema.js');
for(const level of levels)for(const d of ['easy','normal','hard']){
 const {id}=level,chart=schema.withAlphaChords(level);
 const original=chart.charts[d],before=JSON.stringify(original);
 for(const seed of [1,42,7331]){
  const changed=T.randomRoute(original,rng(seed));
  assert.equal(changed.length,original.length,id);
  assert.deepEqual(changed.map(({d,...rest})=>rest),original.map(({d,...rest})=>rest),id);
  assert.ok(changed.some((n,i)=>n.d!==original[i].d),id);
  const byTime=new Map(),active=[];
  for(let i=0;i<changed.length;i++){
   const n=changed[i],o=original[i];
   assert.ok(['left','up','down','right'].includes(n.d));
   if(!byTime.has(n.t))byTime.set(n.t,new Set());
   assert.ok(!byTime.get(n.t).has(n.d),id+' chord collision');
   byTime.get(n.t).add(n.d);
   for(const h of active)if(h.end>=n.t-.001&&h.original!==o.d)assert.notEqual(n.d,h.lane,id+' hold lane collision');
   if(n.hold>0)active.push({end:n.t+n.hold,lane:n.d,original:o.d});
  }
 }
 assert.equal(JSON.stringify(original),before);
}
for(const mode of ['wave','random'])for(const duration of [3,30,250]){
 const curve=T.scrollCurve(mode,duration,rng(42));assert.equal(curve.rate(0),1);
 assert.equal(curve.position(0),0);
 for(let t=0;t<duration;t+=.07){
  assert.ok(curve.rate(t)>=.88-1e-8&&curve.rate(t)<=1.24+1e-8);
  assert.ok(curve.position(t+.001)>curve.position(t));
  assert.ok(Math.abs((curve.position(t+.0001)-curve.position(t))/.0001-curve.rate(t))<.001);
 }
}
assert.equal(T.scrollCurve('fixed',100),null);
const title='Because It Was You',letters=T.titleLetters(title,rng(7));
assert.equal(letters.map(p=>p.space||p.chars.map(x=>x.ch).join('')).join(''),title);
assert.ok(new Set(letters.flatMap(p=>p.chars?.map(c=>c.delay)||[])).size>1);
assert.ok(letters.flatMap(p=>p.chars?.map(c=>c.delay)||[]).every(x=>x>=0&&x<=420));
console.log('PASS all songs, original timestamps, chord/hold safety, continuous speed and title letters');

for(const level of levels){
 const notes=schema.withAlphaChords(level).charts.hard,before=JSON.stringify(notes);
 const end=notes.reduce((v,n)=>Math.max(v,n.t+(n.hold||0)),0);
 for(const mode of ['wave','random']){
  const {curve,origin}=T.expertFlow(notes,mode,rng(42)),span=end-origin;
  assert.equal(origin,notes[0].t);assert.equal(curve.rate(0),1);
  assert.ok(curve.rate(span*.66)<.94);
  assert.ok(curve.rate(span*.77)>1.35);
  assert.ok(curve.rate(span*.81)<.95);
  assert.ok(curve.rate(span*.90)>1.49);
  assert.ok(curve.rate(span)>1.84);
  assert.ok(curve.rate(span*.94)>1.65);
  assert.ok(curve.rate(span*.97)>1.75);
  for(const n of notes){
   const hit=n.t-origin,position=curve.position(hit);
   assert.ok(curve.position(hit-.001)<position);
   assert.ok(curve.position(hit+.001)>position);
   if(n.hold)assert.ok(curve.position(hit+n.hold)>position);
  }
  for(let t=0;t<span;t+=.13){
   assert.ok(curve.rate(t)>=.84-1e-8&&curve.rate(t)<=1.96+1e-8);
   assert.ok(Math.abs((curve.position(t+.0001)-curve.position(t))/.0001-curve.rate(t))<.001);
  }
 }
 assert.equal(JSON.stringify(notes),before);
 assert.equal(T.expertFlow(notes,'fixed').curve,null);
}
console.log('PASS Expert final playable third, original note/hold times and smooth positive motion');

// Rush marks are repeatable, never affect chart timing or sustained notes.
for(const level of [...levels,require('./gera-po-level.js').level])for(const d of ['easy','normal','hard']){
 const original=schema.withAlphaChords(level).charts[d],snapshot=JSON.stringify(original);
 const run=original.map(n=>({...n}));T.markRush(run,d,original);
 const again=original.map(n=>({...n}));T.markRush(again,d,original);
 assert.deepEqual(run,again);assert.equal(JSON.stringify(original),snapshot);
 assert.deepEqual(run.map(({rush,...n})=>n),original);
 assert.ok(run.every(n=>!n.rush||(!n.hold&&n.rush>1)));
 if(d==='easy')assert.ok(run.every(n=>!n.rush));else assert.ok(run.some(n=>n.rush));
}
console.log('PASS fixed rush accents and immutable chart timing');
