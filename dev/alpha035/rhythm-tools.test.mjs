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
for(const id of ['aiscream','nakano','asphyxia-co-shu-nie','yokai-watch-ed-1']){const p=T.songPaths(id);for(const file of Object.values(p))assert.ok(manifest[file],file);assert.equal(T.cacheLabel(id,[{path:p.audio},{path:p.lite}]),'Audio · Lite');}
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8'),html=read('../../index.html');
assert.equal(html,read('../../alpha035.html'));assert.match(html,/data-release="0.35.1"/);assert.match(html,/data-release="0.35-cache"/);assert.match(html,/data-release="0.35-chords"/);assert.equal((html.match(/<span>Actual<\/span>/g)||[]).length,1);
for(const id of ['rpbSongSearch','rpbSongFilter','rpbSongFavorite','rpbDownloads','rpbCalibration','rpbAdaptiveMotion'])assert.equal(html.split('id="'+id+'"').length,2,id);
console.log('PASS calibration, generated WAV, adaptive hysteresis, media paths and release history');

// Real opening data plus synthetic short/long rest and calibration cases.
const levels=JSON.parse(read('../../levels.js').trim().replace(/^window\.CHERRY_LEVELS=/,'').replace(/;$/,''));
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
