const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const read=file=>fs.readFileSync(path.resolve(__dirname,'..',file),'utf8');
let cases=0;

for(const file of ['index.html','alpha035.html','alpha0343.html']){
 const html=read(file);
 assert.doesNotMatch(html,/id="(?:pcLane|mobileLane|target|targetArrow)"/);
 assert.match(html,/id="verticalTargets"/);
}

for(const file of ['game.js','alpha035-game.js']){
 const source=read(file);
 const start=source.indexOf('function applyDevice(){');
 const apply=source.slice(start,source.indexOf('// Space is reserved',start));
 const run=new Function('settings','document','$','RPBRenderPreferences','let noteGeometry={};'+apply+';applyDevice();return noteGeometry');
 const renderPreferences={keys:[],normalize:()=>({}),apply(){}};
 for(const deviceProfile of ['pc','mobile'])for(const pcLane of [undefined,'vertical','horizontal','bad']){
  const settings={deviceProfile,pcLane,mobileLane:'horizontal',videoQuality:deviceProfile==='pc'?'hd':'lite'};
  const nodes=new Map();
  const $=id=>{
   if(!nodes.has(id))nodes.set(id,{dataset:{}});
   return nodes.get(id);
  };
  assert.equal(run(settings,{documentElement:{dataset:{}}},$,renderPreferences),null);
  assert.equal($('game').dataset.lane,'vertical');
  assert.equal($('game').dataset.mobileLayout,deviceProfile==='mobile'?'yes':'no');
  assert.equal($('pcOptions').hidden,deviceProfile==='mobile');
  assert.equal($('videoQuality').value,settings.videoQuality);
  assert.ok(!('pcLane' in settings)&&!('mobileLane' in settings));
  assert.ok(settings.pcMotion&&settings.pcParticles);
  cases++;
 }
 const geometry=source.slice(source.indexOf(' if(!noteGeometry){'),source.indexOf(' let {hit,space,noteSize}'));
 const measure=new Function('settings','runway','noteGeometry',geometry+';return noteGeometry');
 for(const deviceProfile of ['pc','mobile'])for(const width of [130,200,260,340,440])for(const height of [120,250,400,800]){
  const r=measure({deviceProfile},{clientWidth:width,clientHeight:height,style:{setProperty(){}}},null);
  assert.ok(r.noteSize<=(deviceProfile==='pc'?64:96)&&r.noteSize<=width/4);
  assert.equal(r.hit,height-r.noteSize/2-8);
  cases++;
 }
}
console.log(cases+' preference migration and vertical geometry checks PASS');
