// Build-time conversion only. The player contains data, never a browser or a script engine.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const out=process.argv[2],test=process.argv[3];
const schema=require('../chart-schema.js'),engine=require('../alpha035-team33.js');
const expert=require('../dev/alpha035/expert-routes.js'),spark=require('../dev/alpha035/spark-core.js');
global.window=global;require('../levels.js');require('../firebase-config.js');
const studio=require('../dev/alpha035/studio-routes.js');
const trio=require('../dev/alpha035/trio.js');
const levels=[...CHERRY_LEVELS,require('../dev/alpha035/gera-po-level.js').level,...trio];
const lanes=['left','up','down','right'], note=n=>[Math.round(n.t*1000),lanes.indexOf(n.d),Math.round((n.hold||0)*1000)];
function copy(src,name){
 const dest=path.join(out,name);fs.mkdirSync(path.dirname(dest),{recursive:true});
 fs.copyFileSync(path.resolve(__dirname,'..',src),dest);
}
for(const artist of ['ruby','guizz','meli','neko','zomby'])copy('assets/rig/'+artist+'/base.png',artist+'.png');
copy('assets/ui/live/afterlight.webp','aurora.webp');
for(const state of ['latched','unsealed'])copy('assets/ui/encore/coffer-'+state+'.webp','coffer-'+state+'.webp');
for(const kind of ['coin','crystal'])copy('dev/alpha035/assets/beat-'+kind+'.png','beat-'+kind+'.png');
const cases=[];
const songs=levels.map(level=>{
 const id=level.id,meta=expert.onlineTracks[id],base=schema.withAlphaChords(level),arranged=expert.expand(id,base);
 assert.equal(expert.hash(meta.hash,arranged),meta.expertHash);
 assert.equal(Math.round(base.duration*1000),meta.durationMs);
 copy(meta.path+'song.mp3',id+'.mp3');copy(meta.path+'cover.jpg',id+'.jpg');
 const maps={};
 for(const key of ['easy','normal','hard','expert']){
  const chart=key==='expert'?arranged:base,diff=key==='expert'?'hard':key;
  const notes=chart.charts[diff],sections=chart.teamSections?.[diff]||[];
  assert(notes.length>0&&notes.length<=spark.MAX_NOTES);
  const indices=new Map(notes.map((n,i)=>[n,i]));
  const pairs=engine.splitRoutes(notes,2).map(r=>r.map(n=>indices.get(n)));
  maps[key]={notes:notes.map(note),pairs,sections:sections.map(s=>[Math.round(s.start*1000),Math.round(s.end*1000),s.mode,s.slot||0])};
  if(test)for(const size of [1,2,3,4,5])for(const code of ['EF98DC123456','126CAB28F789']){
   const room=spark.buildRoom(chart,{size,difficulty:diff},code,engine),routes=room.routes;
   const traces=Array.from({length:2*size},(_,slot)=>spark.botTrace(routes[slot%size],code,slot,meta.durationMs));
   const totals=spark.calculate(room,traces,0).teamScores;
   cases.push([id,key,size,code,routes.map(r=>r.map(note)),totals.cherry.total,totals.nova.total]);
  }
 }
 const local=studio.build(id,base);
 if(local){
  assert.deepEqual(schema.validate(local,true,{soloExpert:true}).errors,[]);
  // Only solo practice reads this arrangement. Room metadata continues to use expert036.
  const notes=local.charts.hard.map(note);
  assert(notes.every(([t,l,h])=>l>=0&&l<4&&t+h<=meta.durationMs));
  maps.studio={notes,pairs:[],sections:[]};
 }
 return {id,...meta,artist:base.artist,maps};
});
// Synth Wars is a sixth, local-only song; do not mix it into the signed online catalogue.
const synth=require('../assets/levels/synth-wars/data.js');
const variants=Object.fromEntries(Object.entries(synth.variants).map(([name,chart])=>{
 assert.deepEqual(schema.validate(chart,true,{soloExpert:true}).errors,[]);
 return [name,{title:chart.title,maps:{expert:{notes:chart.charts.hard.map(note),pairs:[],sections:[]}}}];
}));
copy(synth.path+'song.mp3','synth-wars.mp3');
copy(synth.cover,'synth-wars.webp');
const soloEvent={id:synth.id,title:synth.title,artist:synth.chart.artist,durationMs:Math.round(synth.chart.duration*1000),soloOnly:true,variants};
fs.writeFileSync(path.join(out,'catalog.json'),JSON.stringify({songs,soloEvent,revision:engine.revision,probe:expert.catalogProbe,apiKey:CB_FIREBASE.apiKey,database:CB_FIREBASE.databaseURL}));
if(test)fs.writeFileSync(test,JSON.stringify(cases));
